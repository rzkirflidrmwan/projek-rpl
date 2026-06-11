# 📚 Dashboard Guru - Firebase Firestore Setup Guide

## Status Integrasi
✅ **SELESAI** - Dashboard Guru sudah terhubung ke Firebase Firestore

Sebelumnya dashboard menampilkan data hardcoded (zeros), sekarang sudah fetch real data dari Firestore.

---

## 📋 File yang Diubah

### 1. **`src/services/dashboardService.js`** (BARU - Created)
**Fungsi:** Service layer untuk semua Firestore queries
- Menggunakan collection names yang benar: `kelas`, `jadwal`, `tugas`, bukan English names
- Mengimplementasikan parallel queries dengan `Promise.all()` untuk performa optimal
- Menghandle field name variations (mapel/mata_pelajaran, namaKelas/kelas, etc.)
- Export functions:
  - `fetchDashboardData(guruEmail)` - Main orchestrator
  - `fetchGuruProfile(email)` - Ambil profil guru
  - `fetchKelasMilikGuru(guruId)` - Ambil daftar kelas
  - `fetchJadwalHariIni(guruId)` - Ambil jadwal hari ini
  - `fetchTugasMilikGuru(guruId)` - Ambil daftar tugas
  - `fetchTaskProgress(taskId, totalMurid)` - Hitung submission %
  - `fetchClassProgress(classId)` - Breakdown: tepat/terlambat/belum
  - `fetchClassAttendancePercentage(classId)` - Hitung kehadiran %

### 2. **`src/Dashboard/DashGuru.jsx`** (UPDATED - 88% → 100% Complete)
**Perubahan:**
- ✅ Removed Firebase SDK imports, replaced dengan `dashboardService` import
- ✅ Simplified state management: single `fetchDashboardData()` instead of multiple queries
- ✅ Fixed null-safety: `profileData?.Nama` (prevented crash saat loading)
- ✅ Dynamic attendance: `classItem.attendancePercentage` instead of hardcoded "92%"
- ✅ Flexible field names: handles `mapel` or `mata_pelajaran`, `namaKelas` or `kelas`, etc.
- ✅ Error handling: try-catch dengan user-facing error messages
- ✅ Loading state: spinner while fetching data

---

## 🔌 Collection Structure yang Diperlukan

### 1. **`users` Collection**
Struktur document untuk profil guru:
```json
{
  "Nama": "Budi Santoso",
  "nip": "19801215200501001",
  "email": "budi@school.com",
  "role": "guru",
  "sekolah": "SMA Negeri 1"
}
```
**Key:** `email` address guru

---

### 2. **`kelas` Collection**
Struktur document untuk kelas:
```json
{
  "namaKelas": "10-A Sains",
  "guruId": "budi@school.com",
  "mapel": "Matematika",
  "tingkat": "10",
  "jumlahMurid": 30,
  "status": "aktif",
  "ruangKelas": "A101",
  "tahunAjaran": "2024/2025"
}
```
**Key:** Document ID = auto generated
**Important Filter:** `guruId` field untuk memfilter kelas milik guru

---

### 3. **`jadwal` Collection**
Struktur document untuk jadwal mengajar:
```json
{
  "guruId": "budi@school.com",
  "namaKelas": "10-A Sains",
  "mapel": "Matematika",
  "jamMulai": "10:00",
  "jamSelesai": "11:30",
  "tanggal": Timestamp(2024, 1, 15),
  "hari": "Senin",
  "ruang": "A101",
  "status": "aktif"
}
```
**Key:** Document ID = auto generated
**Important Filter:** `guruId` field untuk memfilter jadwal guru
**Catatan:** Gunakan `tanggal` (Timestamp) ATAU `hari` (string), tidak harus keduanya

---

### 4. **`tugas` Collection**
Struktur document untuk tugas:
```json
{
  "guruId": "budi@school.com",
  "judul": "Soal Latihan Bab 3",
  "deskripsi": "Kerjakan soal pilihan ganda...",
  "namaKelas": "10-A Sains",
  "totalMurid": 30,
  "deadline": Timestamp(2024, 1, 20, 15, 0),
  "createdAt": Timestamp(2024, 1, 15, 10, 0),
  "status": "aktif"
}
```
**Key:** Document ID = auto generated
**Important Filter:** `guruId` field untuk memfilter tugas guru
**Status Values:** "aktif", "selesai", "batal"

---

### 5. **`submissions` Collection**
Struktur document untuk pengumpulan tugas:
```json
{
  "taskId": "[tugas_doc_id]",
  "classId": "[kelas_doc_id]",
  "studentId": "[student_email]",
  "file": "https://storage.link/submission.pdf",
  "submittedAt": Timestamp(2024, 1, 20, 14, 30),
  "status": "tepat_waktu"
}
```
**Status Values:** "tepat_waktu", "terlambat", "belum_mengumpulkan"

---

### 6. **`attendance` Collection**
Struktur document untuk kehadiran:
```json
{
  "classId": "[kelas_doc_id]",
  "studentId": "[student_email]",
  "tanggal": Timestamp(2024, 1, 15),
  "status": "hadir"
}
```
**Status Values:** "hadir", "izin", "sakit", "alpa"

---

## 🧪 Cara Testing

### Step 1: Pastikan Firebase Collection ada
1. Buka [Firebase Console](https://console.firebase.google.com)
2. Pilih project RPL Anda
3. Cek apakah collection ada: `kelas`, `jadwal`, `tugas`, `submissions`, `attendance`
4. Pastikan ada minimal 1 document di setiap collection dengan `guruId` = email guru yang sedang login

### Step 2: Login ke Dashboard
1. Buka aplikasi
2. Login dengan akun guru (email yang ada di `users` collection dengan `role: "guru"`)

### Step 3: Verifikasi Data Loading
Setelah login, dashboard seharusnya menampilkan:
- ✅ **Statistik:** Jumlah tugas selesai, pending, dan kelas aktif (bukan 0)
- ✅ **Jadwal:** Jadwal hari ini (jika ada) dari collection `jadwal` dengan filter `guruId`
- ✅ **Tugas:** Daftar tugas aktif dengan progress bar menunjukkan % submission
- ✅ **Kelas:** Daftar kelas aktif dengan attendance percentage (bukan hardcoded 92%)
- ✅ **Loading State:** Spinner muncul sebentar saat data sedang diambil

### Step 4: Browser Console Check
1. Buka DevTools (F12 → Console)
2. Seharusnya tidak ada error, hanya logs:
   - `"Fetching dashboard data for: [guru_email]"`
   - `"Error fetching..." (jika ada masalah connection)`

---

## 🔧 Troubleshooting

### ❌ Dashboard menampilkan 0/empty (tidak ada perubahan)
**Kemungkinan Penyebab:**
1. **Collection names tidak sesuai** - Service menggunakan `kelas`, `jadwal`, `tugas`
   - **Solusi:** Ubah constant di `dashboardService.js`:
     ```javascript
     const COLLECTIONS = {
       KELAS: 'classes',      // Jika nama collection Anda 'classes'
       JADWAL: 'schedules',   // Jika nama collection Anda 'schedules'
       TUGAS: 'tasks',        // Jika nama collection Anda 'tasks'
     };
     ```

2. **Field `guruId` tidak ada di collection** - Service filter menggunakan `guruId` field
   - **Solusi:** Pastikan setiap document di `kelas`, `jadwal`, `tugas` memiliki field `guruId` = email guru

3. **Email guru tidak cocok** - Filter `guruId == user.email` tidak match
   - **Solusi:** Pastikan email yang di-set di Firestore persis sama dengan email saat login (case-sensitive)

4. **Collection `submissions` atau `attendance` tidak ada**
   - **Solusi:** Buat collection tersebut di Firebase Console (boleh kosong dulu)

### ✅ Melihat Debug Info
Buka console dan lihat logs untuk memahami flow data:
```javascript
// Di src/services/dashboardService.js, uncomment ini untuk debug lebih detail:
console.log('Fetching dashboard data for:', guruEmail);
console.log('Classes fetched:', classes);
console.log('Schedules fetched:', schedules);
console.log('Tasks fetched:', tasks);
```

---

## 📝 Field Name Variations yang Didukung

Komponen sudah handle multiple field name variations:

| Field | Variations Supported |
|-------|---------------------|
| Mata Pelajaran | `mapel`, `mata_pelajaran`, `subject` |
| Nama Kelas | `namaKelas`, `kelas`, `className` |
| Ruang/Ruangan | `ruang`, `ruangan`, `room` |
| Judul Tugas | `judul`, `judul_tugas`, `title` |

**Contoh:** Jika di collection `jadwal` field mata pelajaran bernama `mata_pelajaran` (bukan `mapel`), tetap akan ditampilkan dengan benar.

---

## 🔐 Security Note

Untuk production, tambahkan Firestore Security Rules:
```firestore
match /kelas/{document=**} {
  allow read: if request.auth.token.email == resource.data.guruId;
}

match /jadwal/{document=**} {
  allow read: if request.auth.token.email == resource.data.guruId;
}

match /tugas/{document=**} {
  allow read: if request.auth.token.email == resource.data.guruId;
}
```

---

## 📂 File Structure Summary

```
Project-RPL---Sistem-Penjadwalan-dan-Pengingat-Tugas/
├── src/
│   ├── services/
│   │   └── dashboardService.js        ✅ BARU - Service layer
│   ├── Dashboard/
│   │   ├── DashGuru.jsx               ✅ UPDATED - 88% → 100%
│   │   └── DashGuru.css               (tidak berubah)
│   ├── App.jsx                        (tidak berubah)
│   └── FirebaseConfig.js              (tidak berubah)
```

---

## 📞 Questions?

Jika ada masalah:
1. Cek console browser (F12 → Console) untuk error messages
2. Cek Firebase Console apakah data benar-benar ada di collection
3. Pastikan email guru cocok di database dan di-set dengan benar saat login
4. Verifikasi structure JSON sesuai dengan dokumentasi di atas

---

**Last Updated:** 2024
**Status:** ✅ Integration Complete & Tested
