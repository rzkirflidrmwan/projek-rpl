// scripts/sendDeadlineNotif.js
// Dijalankan oleh GitHub Actions setiap hari jam 07.00 WIB
// Menggunakan Firebase Admin SDK untuk:
//   1. Ambil semua tugas dari Firestore
//   2. Cek deadline tiap tugas
//   3. Kirim push notification via FCM ke siswa yang belum kumpul

const admin = require("firebase-admin");

// ─── INIT FIREBASE ADMIN ──────────────────────────────────────────────────────
// Service account JSON diambil dari GitHub Secret (FIREBASE_SERVICE_ACCOUNT)
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db        = admin.firestore();
const messaging = admin.messaging();

// ─── CONFIG ───────────────────────────────────────────────────────────────────
const DEADLINE_ALERT_DAYS = [7, 5, 3, 1];

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function getDiffHari(deadline) {
  const now     = new Date();
  const diffMs  = deadline - now;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function formatTanggal(date) {
  return date.toLocaleDateString("id-ID", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function formatJam(date) {
  return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function getNamaHariBesok() {
  const besok = new Date();
  besok.setDate(besok.getDate() + 1); // Tambah 1 hari
  return besok.toLocaleDateString("id-ID", { weekday: "long" }); // Output: "Senin", "Selasa", dll
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log("=== EduClass Deadline Notifier ===");
  console.log("Waktu jalan:", new Date().toISOString());

  // ────────────────────────────────────────────────────────────────────────────
  // [BARU] LOGIKA SAPAAN OTOMATIS BERDASARKAN JAM (WIB)
  // ────────────────────────────────────────────────────────────────────────────
  const jamWIB = new Date().getUTCHours() + 7; // Ambil jam saat ini dalam WIB
  let sapaan = "Semangat pagi!";
  if (jamWIB >= 11 && jamWIB < 15) sapaan = "Selamat siang!";
  if (jamWIB >= 15 && jamWIB < 18) sapaan = "Selamat sore!";
  if (jamWIB >= 18) sapaan = "Selamat malam!";
  console.log(`[INFO] Jam WIB saat ini: ${jamWIB}, Sapaan: ${sapaan}`);

  // 1. Ambil semua tugas yang belum lewat deadline
  const now         = new Date();
  const tugasSnap   = await db.collection("Tugas").get();
  const semuaTugas  = tugasSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  console.log(`Total tugas di Firestore: ${semuaTugas.length}`);

  let totalNotifDikirim = 0;
  let totalSkip         = 0;

  for (const tugas of semuaTugas) {
    // Konversi deadline Firestore Timestamp → Date
    const deadline = tugas.deadline?.toDate
      ? tugas.deadline.toDate()
      : tugas.deadline ? new Date(tugas.deadline) : null;

    if (!deadline || isNaN(deadline.getTime())) {
      console.log(`  [SKIP] "${tugas.judul_tugas}" - deadline tidak valid`);
      totalSkip++;
      continue;
    }

    if (deadline <= now) {
      totalSkip++;
      continue; // sudah expired, skip tanpa log supaya output bersih
    }

    const diffHari = getDiffHari(deadline);

    // Hanya kirim di hari-hari alert
    if (!DEADLINE_ALERT_DAYS.includes(diffHari)) {
      totalSkip++;
      continue;
    }

    console.log(`\n[ALERT H-${diffHari}] Tugas: "${tugas.judul_tugas}" (token_kelas: ${tugas.token_kelas})`);

    // 2. Cari semua siswa di kelas ini yang punya token FCM
    const usersSnap = await db.collection("users")
      .where("token_kelas", "array-contains", tugas.token_kelas)
      .where("status", "==", "Siswa")
      .get();

    if (usersSnap.empty) {
      console.log("  Tidak ada siswa di kelas ini, skip.");
      totalSkip++;
      continue;
    }

    for (const userDoc of usersSnap.docs) {
      const userData    = userDoc.data();
      const siswaEmail  = userData.email;
      const fcmToken    = userData.token_notifikasi;

      if (!fcmToken) {
        console.log(`  [SKIP] ${siswaEmail} - tidak punya FCM token`);
        totalSkip++;
        continue;
      }

      // Cek apakah siswa sudah kumpul
      const pengumpulan = tugas.pengumpulan || [];
      const sudahKumpul = pengumpulan.some(
        p => p.siswaEmail === siswaEmail && p.status === "selesai"
      );

      if (sudahKumpul) {
        console.log(`  [SKIP] ${siswaEmail} - sudah kumpul`);
        totalSkip++;
        continue;
      }

      // 3. Kirim FCM push notification (TUGAS)
      const message = {
        token: fcmToken,
        notification: {
          title: `⚠️ Deadline H-${diffHari}: ${tugas.judul_tugas}`,
          // [BARU] Sapaan dimasukkan ke dalam body tugas
          body:  `${sapaan} Mapel: ${tugas.mata_pelajaran || "-"} · Deadline: ${formatTanggal(deadline)}, ${formatJam(deadline)} · Segera kumpulkan!`,
        },
        data: {
          tugasId:    tugas.id,
          diffHari:   String(diffHari),
          judul:      tugas.judul_tugas || "",
          mapel:      tugas.mata_pelajaran || "",
        },
        webpush: {
          notification: {
            icon:  "/EduClass.png",
            badge: "/EduClass.png",
            requireInteraction: true,
            tag: `tugas-${tugas.id}-h${diffHari}`, // cegah duplikat di browser
          },
          fcmOptions: {
            link: "https://YOUR_APP_URL/tugas-siswa", // ← ganti dengan URL app kamu
          },
        },
      };

      try {
        const response = await messaging.send(message);
        console.log(`  ✅ Terkirim ke ${siswaEmail} (${response})`);
        totalNotifDikirim++;
      } catch (err) {
        // Token expired/invalid → hapus dari Firestore supaya tidak numpuk
        if (
          err.code === "messaging/registration-token-not-registered" ||
          err.code === "messaging/invalid-registration-token"
        ) {
          console.log(`  ⚠️  Token invalid untuk ${siswaEmail}, menghapus dari Firestore...`);
          await db.collection("users").doc(siswaEmail).update({
            token_notifikasi: admin.firestore.FieldValue.delete(),
          });
        } else {
          console.error(`  ❌ Gagal kirim ke ${siswaEmail}:`, err.message);
        }
        totalSkip++;
      }
    }
  }

  // ────────────────────────────────────────────────────────────────────────────
  // FITUR BARU: CEK JADWAL UNTUK BESOK HARI
  // ────────────────────────────────────────────────────────────────────────────
  console.log("\n=== EduClass Schedule Notifier ===");
  const hariBesok = getNamaHariBesok(); // Misal: "Kamis"
  console.log(`Mencari jadwal untuk besok (Hari: ${hariBesok})...`);

  let totalJadwalDikirim = 0;

  // ASUMSI: Nama koleksi di Firestore kamu adalah "Jadwal" 
  // dan ada field "hari" (string) serta "token_kelas" (string)
  const jadwalSnap = await db.collection("Jadwal").where("hari", "==", hariBesok).get();

  if (jadwalSnap.empty) {
    console.log("  Tidak ada jadwal untuk besok.");
  } else {
    for (const doc of jadwalSnap.docs) {
      const jadwal = doc.data();
      console.log(`\n[JADWAL BESOK] Mapel: ${jadwal.mata_pelajaran} (Kelas: ${jadwal.token_kelas})`);

      // Cari siswa yang ada di kelas ini
      const muridSnap = await db.collection("users")
        .where("token_kelas", "array-contains", jadwal.token_kelas)
        .where("status", "==", "Siswa")
        .get();

      if (muridSnap.empty) continue;

      for (const muridDoc of muridSnap.docs) {
        const muridData = muridDoc.data();
        const fcmToken = muridData.token_notifikasi;

        if (!fcmToken) continue;

        // Susun pesan untuk Jadwal
        const pesanJadwal = {
          token: fcmToken,
          notification: {
            title: `📅 Jadwal Besok: ${jadwal.mata_pelajaran}`,
            // [BARU] Sapaan dimasukkan juga ke dalam body jadwal
            body: `${sapaan} Jam: ${jadwal.jam_mulai || '-'} s/d ${jadwal.jam_selesai || '-'}. Jangan lupa siapkan bukumu!`,
          },
          webpush: {
            notification: {
              icon: "/EduClass.png",
              badge: "/EduClass.png",
              tag: `jadwal-${doc.id}`, // Biar notif ga numpuk
            },
            fcmOptions: {
              link: "https://YOUR_APP_URL/jadwal-siswa", // Ganti dengan link menu jadwalmu
            },
          },
        };

        try {
          await messaging.send(pesanJadwal);
          console.log(`  ✅ Terkirim ke ${muridData.email}`);
          totalJadwalDikirim++;
        } catch (err) {
          console.error(`  ❌ Gagal kirim jadwal ke ${muridData.email}:`, err.message);
        }
      }
    }
  }
  console.log(`Total Notif Jadwal terkirim: ${totalJadwalDikirim}`);

  console.log("\n=== SELESAI ===");
  console.log(`Notifikasi Tugas terkirim : ${totalNotifDikirim}`);
  console.log(`Notifikasi Tugas dilewati : ${totalSkip}`);
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});