// src/services/notificationService.js

import { getToken, onMessage } from "firebase/messaging";
import { doc, getDoc, setDoc, collection, getDocs, query, where } from "firebase/firestore";
import { db, getMessagingInstance } from "../FirebaseConfig";

// ─── CONFIG ──────────────────────────────────────────────────────────────────

const VAPID_KEY = "BL8uwdgqcAXb_ZOYv-V9owX6E02dmoaAw-ITmTWUogS0lZDAXHFY54w6NBrxDs5CcgCPpc_6oVu0ZRAaYzxlQQI";
const DEADLINE_ALERT_DAYS = [7, 5, 3, 1];
const NOTIF_LOG_KEY = "educlass_notif_log";

// ─── ANTI-DUPLIKAT: catat notif yang sudah dikirim ──────────────────────────

const getNotifLog = () => {
  try { 
    return JSON.parse(localStorage.getItem(NOTIF_LOG_KEY) || "{}"); }
  catch { return {}; }
};
const setNotifLog = (log) => localStorage.setItem(NOTIF_LOG_KEY, JSON.stringify(log));

const sudahDikirim = (tugasId, hariAlert) => {
  const log = getNotifLog();
  const key = `${tugasId}_h${hariAlert}`;
  if (!log[key]) return false;
  return (Date.now() - log[key]) / (1000 * 60 * 60) < 20; // reset setelah 20 jam
};
const tandaiDikirim = (tugasId, hariAlert) => {
  const log = getNotifLog();
  log[`${tugasId}_h${hariAlert}`] = Date.now();
  setNotifLog(log);
};

// ─── 1. REQUEST PERMISSION & SIMPAN TOKEN FCM ────────────────────────────────
// PENTING: Fungsi ini hanya boleh dipanggil setelah user melakukan aksi (klik tombol login).
// JANGAN panggil dari onAuthStateChanged karena itu bukan user gesture → browser blokir di HP.

export const requestNotificationPermission = async (userEmail) => {
  if (!userEmail) return;
  if (!("Notification" in window)) {
    console.warn("[Notif] Browser tidak mendukung notifikasi.");
    return;
  }

  try {
    // Minta izin — harus dipanggil setelah user gesture (klik login)
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      console.log("[Notif] Izin ditolak user.");
      return;
    }
    console.log("[Notif] Izin granted!");

    // Daftarkan Service Worker dan ambil registrasinya
    // FIX: Simpan swRegistration dan teruskan ke getToken()
    // Tanpa ini, Firebase tidak tahu SW mana yang harus dipakai untuk push
    // dan browser melempar "push service not available"
    let swRegistration = null;
    if ("serviceWorker" in navigator) {
      try {
        swRegistration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
        // Tunggu SW aktif
        await navigator.serviceWorker.ready;
        console.log("[Notif] Service Worker siap.");
      } catch (swErr) {
        console.error("[Notif] SW gagal register:", swErr);
        return;
      }
    }

    const messaging = await getMessagingInstance();
    if (!messaging) {
      console.warn("[Notif] Firebase Messaging tidak tersedia di browser ini.");
      return;
    }

    // FIX: Sertakan serviceWorkerRegistration agar getToken bisa subscribe push
    const tokenOptions = { vapidKey: VAPID_KEY };
    if (swRegistration) {
      tokenOptions.serviceWorkerRegistration = swRegistration;
    }

    const token = await getToken(messaging, tokenOptions);
    if (token) {
      console.log("[Notif] FCM Token:", token);
      await setDoc(doc(db, "users", userEmail), {
        token_notifikasi: token,
        notif_updated_at: new Date(),
      }, { merge: true });
      console.log("[Notif] Token tersimpan ke Firestore.");
    } else {
      console.warn("[Notif] Token kosong - pastikan VAPID Key benar dan SW terdaftar.");
    }
  } catch (err) {
    console.error("[Notif] Error:", err);
  }
};

// ─── 2. TAMPILKAN NOTIFIKASI LOKAL ───────────────────────────────────────────

const tampilkanNotifikasi = (title, body, tugasId, hariAlert) => {
  if (Notification.permission !== "granted") return;
  if (sudahDikirim(tugasId, hariAlert)) {
    console.log(`[Notif] Skip - sudah dikirim: ${tugasId} H-${hariAlert}`);
    return;
  }

  console.log(`[Notif] Menampilkan: "${title}"`);
  new Notification(title, {
    body,
    icon: "/EduClass.png",
    badge: "/EduClass.png",
    tag: `tugas-${tugasId}-h${hariAlert}`,
    requireInteraction: true,
  });

  tandaiDikirim(tugasId, hariAlert);
};

// ─── 3. CEK DEADLINE SEMUA TUGAS SISWA ───────────────────────────────────────

export const cekDeadlineTugas = async (userEmail) => {
  if (!userEmail) return;
  if (Notification.permission !== "granted") {
    console.log("[Notif] Izin belum diberikan, skip cek deadline.");
    return;
  }

  try {
    console.log("[Notif] Mulai cek deadline untuk:", userEmail);

    const userSnap = await getDoc(doc(db, "users", userEmail));
    if (!userSnap.exists()) {
      console.log("[Notif] Data user tidak ditemukan di Firestore.");
      return;
    }

    const userData = userSnap.data();
    const tokenKelas = userData.token_kelas || [];

    console.log("[Notif] Token kelas siswa:", tokenKelas);

    if (tokenKelas.length === 0) {
      console.log("[Notif] Siswa belum bergabung ke kelas manapun.");
      return;
    }

    // Firestore "in" query maks 30 item per query
    const batchSize = 30;
    let semuaTugas = [];

    for (let i = 0; i < tokenKelas.length; i += batchSize) {
      const batch = tokenKelas.slice(i, i + batchSize);
      const q = query(
        collection(db, "Tugas"),
        where("token_kelas", "in", batch)
      );
      const snap = await getDocs(q);
      semuaTugas = [...semuaTugas, ...snap.docs.map(d => ({ id: d.id, ...d.data() }))];
    }

    console.log(`[Notif] Total tugas ditemukan: ${semuaTugas.length}`);

    if (semuaTugas.length === 0) {
      console.log("[Notif] Tidak ada tugas yang ditemukan untuk kelas siswa ini.");
      return;
    }

    const now = new Date();

    for (const tugas of semuaTugas) {
      const deadline = tugas.deadline?.toDate
        ? tugas.deadline.toDate()
        : new Date(tugas.deadline);

      if (!deadline || isNaN(deadline.getTime())) {
        console.log(`[Notif] Tugas "${tugas.judul_tugas}" - deadline tidak valid, skip.`);
        continue;
      }

      if (deadline <= now) {
        console.log(`[Notif] Tugas "${tugas.judul_tugas}" - sudah expired, skip.`);
        continue;
      }

      const diffMs   = deadline - now;
      const diffHari = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      const pengumpulan = tugas.pengumpulan || [];
      const sudahKumpul = pengumpulan.some(
        p => p.siswaEmail === userEmail && p.status === "selesai"
      );

      console.log(`[Notif] "${tugas.judul_tugas}" → sisa ${diffHari} hari, sudahKumpul: ${sudahKumpul}`);

      if (sudahKumpul) continue;

      if (DEADLINE_ALERT_DAYS.includes(diffHari)) {
        const tglFormatted = deadline.toLocaleDateString("id-ID", {
          weekday: "long", day: "numeric", month: "long", year: "numeric",
        });
        const jamFormatted = deadline.toLocaleTimeString("id-ID", {
          hour: "2-digit", minute: "2-digit",
        });

        tampilkanNotifikasi(
          `⚠️ Deadline H-${diffHari}: ${tugas.judul_tugas}`,
          `Mapel: ${tugas.mata_pelajaran || "-"}\nDeadline: ${tglFormatted}, ${jamFormatted}\nSegera kumpulkan!`,
          tugas.id,
          diffHari
        );
      }
    }

    console.log("[Notif] Selesai cek deadline.");
  } catch (err) {
    console.error("[Notif] Error cek deadline:", err);
  }
};

// ─── 4. FOREGROUND LISTENER ───────────────────────────────────────────────────

export const setupForegroundListener = async () => {
  const messaging = await getMessagingInstance();
  if (!messaging) return () => {};

  const unsubscribe = onMessage(messaging, (payload) => {
    console.log("[Notif] Pesan foreground:", payload);
    if (Notification.permission === "granted") {
      new Notification(payload.notification?.title || "EduClass", {
        body: payload.notification?.body || "",
        icon: "/EduClass.png",
      });
    }
  });

  return unsubscribe;
};

// ─── 5. FUNGSI DEBUG: RESET LOG & TEST PAKSA ─────────────────────────────────
// Panggil dari browser console untuk testing:
//   import { resetNotifLog, testNotif } from './services/notificationService'
//   resetNotifLog()   → hapus semua log supaya notif bisa muncul lagi
//   testNotif()       → tampilkan 1 notif test sekarang

export const resetNotifLog = () => {
  localStorage.removeItem(NOTIF_LOG_KEY);
  console.log("[Notif] Log notifikasi direset.");
};

export const testNotif = () => {
  if (Notification.permission !== "granted") {
    console.warn("[Notif] Belum ada izin notifikasi.");
    return;
  }
  new Notification("🔔 Test Notifikasi EduClass", {
    body: "Kalau ini muncul, sistem notifikasi berfungsi dengan benar!",
    icon: "/EduClass.png",
  });
  console.log("[Notif] Test notifikasi dikirim.");
};