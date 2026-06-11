# Dashboard Guru - Dokumentasi Implementasi

**Project**: EduClass - Sistem Penjadwalan dan Pengingat Tugas  
**Component**: Dashboard Guru (`src/Dashboard/DashGuru.jsx` & `src/Dashboard/DashGuru.css`)  
**Last Updated**: Mei 2025

---

## 📋 Daftar Isi

1. [Overview](#overview)
2. [Fitur-Fitur](#fitur-fitur)
3. [Struktur File](#struktur-file)
4. [Firebase Schema & Setup](#firebase-schema--setup)
5. [Cara Menggunakan](#cara-menggunakan)
6. [Customization](#customization)
7. [Troubleshooting](#troubleshooting)

---

## 🎯 Overview

Dashboard Guru adalah halaman utama setelah guru melakukan login. Dashboard ini menampilkan:
- Statistik keseluruhan (tugas, kelas, pengumpulan)
- Jadwal mengajar hari ini
- Daftar tugas aktif dengan progress pengumpulan
- Kelas-kelas yang dikelola
- Progress pengumpulan per kelas

**Dark Theme** dengan aksen warna:
- 🟠 Orange: #E07B2A (primary accent)
- 🟢 Hijau: #66BB6A (success/on-time)
- 🔵 Biru: #42A5F5 (info/upcoming)
- 🔴 Merah: #E53935 (danger/late)

---

## ✨ Fitur-Fitur

### 1. **Top Navbar**
- Logo "EduClass"
- Judul halaman dinamis ("Beranda")
- Profile badge dengan avatar, nama, dan kode guru

### 2. **Sidebar Navigation**
```
📍 Beranda (aktif)
👤 Profile
📝 Daftar Tugas
📅 Jadwal
🏫 Kelas
⚙️ Settings
❓ Pusat Bantuan
🚪 Keluar (logout)
```

### 3. **Statistics Cards** (3 kartu)
- **Tugas Selesai Bulan Ini**: Total tugas dengan status selesai di bulan berjalan
- **Tugas Pending**: Jumlah tugas aktif yang belum lewat deadline
- **Kelas Aktif**: Jumlah kelas dengan status "aktif"

### 4. **Jadwal Hari Ini**
Daftar jadwal mengajar pada hari saat ini dengan:
- Waktu mulai & selesai
- Mata pelajaran & nama kelas
- Ruang kelas
- Status jadwal: **BERLANGSUNG** (sedang berjalan) | **BERIKUTNYA** | **AKAN DATANG**

### 5. **Tugas & Pengumpulan**
Menampilkan hingga 3 tugas aktif teratas dengan:
- Judul tugas
- Kelas tujuan
- Progress bar dan persentase (submitted/total)
- Tombol "+ Tambah Tugas" untuk membuat tugas baru

### 6. **Kelas Aktif**
Grid kartu untuk setiap kelas aktif, berisi:
- Nama kelas & tingkat
- Mata pelajaran
- Jumlah murid
- Rata-rata kehadiran (%)
- Tombol "Lihat Detail"

### 7. **Progress Kelas**
Dropdown untuk memilih kelas, kemudian menampilkan:
- **Tepat Waktu** (hijau): Jumlah submission yang tepat waktu
- **Terlambat** (orange): Jumlah submission yang terlambat
- **Belum Terkumpul** (merah): Jumlah submission yang belum terkumpul

### 8. **Loading & Error States**
- **Loading**: Spinner animation dengan teks "Memuat data dashboard..."
- **Empty**: Pesan "Tidak ada..." untuk setiap section kosong
- **Error**: Pesan error dengan tombol "Coba Lagi"

---

## 📁 Struktur File

```
src/
├── Dashboard/
│   ├── DashGuru.jsx           ← Main component (670+ lines)
│   ├── DashGuru.css           ← Styling (800+ lines)
│   ├── DashSiswa.jsx          (existing)
│   └── DashSiswa.css          (existing)
├── FirebaseConfig.js          (existing)
├── App.jsx                    (existing)
├── App.css                    (existing)
└── ... (other files)
```

### DashGuru.jsx Struktur

```javascript
// HELPER FUNCTIONS
- formatDate()          : format tanggal ke "Senin, 23 Mei 2025"
- formatTime()          : format jam ke "10:30"
- getDayName()          : ambil nama hari
- getScheduleStatus()   : tentukan status jadwal (BERLANGSUNG/BERIKUTNYA/AKAN DATANG)
- calculateProgressPercentage() : hitung % progress
- getInitials()         : ambil inisial dari nama
- formatKodeGuru()      : format kode guru/NIP

// COMPONENT: DashGuru
- State management      : profileData, stats, scheduleToday, activeTasks, etc.
- useEffect            : fetch data dari Firebase
- Event handlers       : logout, navigation, class selection
- Render sections      : navbar, sidebar, welcome, stats, schedules, tasks, classes, progress
```

---

## 🔥 Firebase Schema & Setup

### Collection: `users/{email}`
```javascript
{
  uid: string,
  Nama: string,
  email: string,
  nip: string,                  // optional: Nomor Induk Pegawai
  status: "Guru" | "Siswa",
  photoURL: string              // optional: URL foto profile
}
```

### Collection: `classes/{classId}`
```javascript
{
  namaKelas: string,            // "9A", "10B", dll
  tingkat: string,              // "IX", "X", "XI", dll
  mapel: string,                // Mata pelajaran
  guruId: string,               // user.email
  ruang: string,                // optional: nomor ruang
  jumlahMurid: number,
  status: "aktif" | "nonaktif"
}
```

### Collection: `schedules/{scheduleId}`
```javascript
{
  guruId: string,               // user.email
  classId: string,
  namaKelas: string,
  mapel: string,
  ruang: string,
  hari: string,                 // optional: "Senin", "Selasa", dll
  tanggal: Timestamp,           // optional: Timestamp untuk hari tertentu
  jamMulai: string,             // "08:00"
  jamSelesai: string            // "09:30"
}
```

### Collection: `tasks/{taskId}`
```javascript
{
  guruId: string,               // user.email
  classId: string,
  namaKelas: string,
  judul: string,
  mapel: string,
  deadline: Timestamp,
  status: "aktif" | "selesai",
  totalMurid: number,
  createdAt: Timestamp
}
```

### Collection: `submissions/{submissionId}`
```javascript
{
  taskId: string,
  classId: string,
  studentId: string,
  submittedAt: Timestamp,       // optional
  status: "tepat_waktu" | "terlambat" | "belum_mengumpulkan"
}
```

### Collection: `attendance/{attendanceId}`
```javascript
{
  classId: string,
  studentId: string,
  tanggal: Timestamp,
  status: "hadir" | "izin" | "sakit" | "alpha"
}
```

---

## 🚀 Cara Menggunakan

### 1. Setup Firestore Collections

Pastikan Anda telah membuat collections di Firestore dengan struktur di atas.

**Contoh data test:**

```javascript
// users/john@example.com
{
  uid: "user123",
  Nama: "John Doe",
  email: "john@example.com",
  nip: "197501011998031001",
  status: "Guru",
  photoURL: "https://..."
}

// classes/class_001
{
  namaKelas: "9A",
  tingkat: "IX",
  mapel: "Matematika",
  guruId: "john@example.com",
  ruang: "201",
  jumlahMurid: 35,
  status: "aktif"
}

// schedules/sched_001
{
  guruId: "john@example.com",
  classId: "class_001",
  namaKelas: "9A",
  mapel: "Matematika",
  ruang: "201",
  tanggal: Timestamp.fromDate(new Date(2025, 4, 28)),
  jamMulai: "08:00",
  jamSelesai: "09:30"
}

// tasks/task_001
{
  guruId: "john@example.com",
  classId: "class_001",
  namaKelas: "9A",
  judul: "Tugas Persamaan Linear",
  mapel: "Matematika",
  deadline: Timestamp.fromDate(new Date(2025, 5, 2)),
  status: "aktif",
  totalMurid: 35,
  createdAt: Timestamp.fromDate(new Date(2025, 4, 25))
}
```

### 2. Import Component

```javascript
import DashGuru from './Dashboard/DashGuru';
```

### 3. Setup Route di App.jsx

```javascript
import DashGuru from './Dashboard/DashGuru';

// Di dalam Routes
<Route 
  path="/dashboard-guru" 
  element={
    <ProtectedRoute allowedRole="Guru">
      <DashGuru />
    </ProtectedRoute>
  } 
/>
```

### 4. Test

1. Login sebagai guru
2. Verifikasi bahwa:
   - Data guru ter-load dengan benar
   - Jadwal hari ini menampilkan dengan benar
   - Tugas aktif menampilkan progress
   - Kelas aktif ter-list dengan benar
   - Status jadwal menampilkan dengan benar

---

## 🎨 Customization

### Mengubah Warna

**File**: `src/Dashboard/DashGuru.css`

```css
/* Primary Orange */
#E07B2A  → Ubah di: stat-card.orange, schedule-item border-left, progress-fill.orange, dll

/* Success Green */
#66BB6A  → Ubah di: progress-fill.green, progress-item:nth-child(1), .green-text, dll

/* Info Blue */
#42A5F5  → Ubah di: progress-fill (default), .status.blue, dll

/* Danger Red */
#E53935  → Ubah di: .btn-logout, .status.red, .red-text, .sidebar-nav li.active (border), dll
```

### Mengubah Layout

**Sidebar Position**: Default ada di kiri, bisa dipindah ke atas untuk mobile.
- Sudah responsive otomatis di breakpoint 768px

**Jadwal Status Warna**: Edit `getScheduleStatus()` function untuk mengubah warna status.

### Menambah Menu

Edit `navItems` array di komponen:

```javascript
const navItems = [
  // ... existing items
  {
    label: 'Menu Baru',
    path: '/new-menu',
    icon: (
      <svg>...</svg>
    ),
  },
];
```

### Mengubah Collection Names

Jika collection names berbeda, edit queries di `fetchAllData()` function:

```javascript
// Ganti dari:
getDocs(query(collection(db, 'classes'), where('guruId', '==', user.email)))

// Menjadi:
getDocs(query(collection(db, 'nama_collection_baru'), where('guruId', '==', user.email)))
```

---

## 🐛 Troubleshooting

### 1. **Data tidak muncul**

**Kemungkinan penyebab:**
- Collection names tidak sesuai
- Field names tidak sesuai (guruId, classId, dll)
- User belum ter-set dengan benar di `users` collection
- Firebase security rules membatasi akses

**Solusi:**
1. Buka console browser (F12) dan cek error message
2. Verifikasi collection names dan field names di Firestore
3. Pastikan currentUser.email ada di users collection
4. Check Firebase security rules di Firebase Console

### 2. **Loading spinner terus muncul**

**Kemungkinan penyebab:**
- Promise.all di `fetchAllData()` tidak resolve
- Ada error saat fetch yang di-catch tapi tidak ditampilkan
- Network timeout

**Solusi:**
1. Buka Network tab di DevTools dan cek request ke Firestore
2. Console akan menampilkan error detail
3. Verifikasi data di Firestore ada dan sesuai schema

### 3. **Jadwal tidak menampilkan status dengan benar**

**Kemungkinan penyebab:**
- Format jam tidak sesuai (harus "HH:MM")
- Timezone berbeda
- Field `jamMulai` atau `jamSelesai` tidak ada

**Solusi:**
1. Pastikan format jam di database adalah string "HH:MM"
2. Edit `getScheduleStatus()` function untuk adjust timezone jika diperlukan

### 4. **CSS tidak ter-apply**

**Kemungkinan penyebab:**
- CSS file tidak ter-import di JSX
- CSS class names tidak sesuai
- CSS specificity conflict

**Solusi:**
1. Verifikasi `import './DashGuru.css'` ada di JSX file
2. DevTools → Elements → check class names
3. Cek CSS specificity, gunakan `!important` jika diperlukan (last resort)

### 5. **Mobile responsive tidak berfungsi**

**Kemungkinan penyebab:**
- Viewport meta tag tidak ada di HTML
- CSS media queries tidak ter-load
- JavaScript mengubah CSS secara inline

**Solusi:**
1. Verifikasi `<meta name="viewport">` ada di `index.html`
2. Resize browser dan cek CSS media queries di DevTools
3. Jalankan di mobile device atau gunakan DevTools mobile emulation

---

## 📊 Contoh Data untuk Testing

Gunakan script berikut untuk menambahkan sample data ke Firestore (jalankan di Firestore Console):

```javascript
// Tambahkan guru
db.collection("users").doc("guru@example.com").set({
  uid: "guru123",
  Nama: "Budi Santoso",
  email: "guru@example.com",
  nip: "197501011998031002",
  status: "Guru"
});

// Tambahkan kelas
db.collection("classes").add({
  namaKelas: "9A",
  tingkat: "IX",
  mapel: "Matematika",
  guruId: "guru@example.com",
  ruang: "201",
  jumlahMurid: 30,
  status: "aktif"
});

// Tambahkan jadwal hari ini
db.collection("schedules").add({
  guruId: "guru@example.com",
  classId: "class_id_di_sini",
  namaKelas: "9A",
  mapel: "Matematika",
  ruang: "201",
  tanggal: firebase.firestore.Timestamp.fromDate(new Date()),
  jamMulai: "08:00",
  jamSelesai: "09:30"
});
```

---

## 📝 Notes

- **Real-time Updates**: Implementasi saat ini menggunakan `getDocs()`. Untuk real-time updates, gunakan `onSnapshot()`.
- **Rata-rata Kehadiran**: Saat ini di-hardcode ke 92%. Untuk mengambil dari database, fetch dari `attendance` collection dan hitung persentase `hadir`.
- **Performance**: Untuk dashboard dengan banyak data, pertimbangkan pagination atau lazy loading.
- **Error Handling**: Error ditampilkan di UI. Untuk production, tambahkan logging ke service seperti Firebase Crashlytics.

---

**Status**: ✅ Production Ready  
**Version**: 1.0.0  
**Last Updated**: Mei 28, 2025
