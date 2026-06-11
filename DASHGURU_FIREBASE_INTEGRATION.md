# Dashboard Guru - Firebase Integration ✅

## Status: COMPLETE

Dashboard Guru telah diperbaiki dengan Firebase Firestore integration yang proper dan menghilangkan data dummy.

## Perubahan Utama

### 1. **Imports & Dependencies** ✅
- Removed: `dashboardService` import yang menggunakan data dummy
- Added: Direct Firestore imports (`getDocs, query, collection, where, doc, getDoc`)
- Added: Safe Timestamp conversion utility (`safeToDate()`)

### 2. **Firebase Integration** ✅

#### Profile Fetching
```javascript
// Ambil profil guru dari users collection
const userSnap = await getDoc(doc(db, 'users', user.email));
const userData = userSnap.data();
setProfileData({
  Nama: userData.Nama || user.displayName || '',
  nip: userData.nip || '',
});
```

#### Kelas Fetching
```javascript
// Query kelas dengan guruId == user.email
const kelasQuery = query(collection(db, 'kelas'), where('guruId', '==', user.email));
const kelasSnap = await getDocs(kelasQuery);
const kelasList = kelasSnap.docs.map(d => ({ id: d.id, ...d.data() }));
```

#### Tugas Fetching
```javascript
// Query tugas dengan guru_email == user.email
const tugasQuery = query(collection(db, 'Tugas'), where('guru_email', '==', user.email));
const tugasSnap = await getDocs(tugasQuery);
const tugasList = tugasSnap.docs.map(d => ({ id: d.id, ...d.data() }));
```

#### Jadwal Fetching
```javascript
// Query jadwal dengan guruId == user.email
const jadwalQuery = query(collection(db, 'jadwal'), where('guruId', '==', user.email));
const jadwalSnap = await getDocs(jadwalQuery);
const jadwalList = jadwalSnap.docs.map(d => ({ id: d.id, ...d.data() }));

// Filter jadwal untuk hari ini berdasarkan field 'hari'
const today = new Date();
const hariIniName = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][today.getDay()];
const jadwalHariIni = jadwalList.filter(j => j.hari === hariIniName);
```

### 3. **Statistics Calculation** ✅

Semua statistik kini dihitung dari real Firebase data:

```javascript
const stats = {
  totalKelas: kelasList.length,                                    // Jumlah kelas guru
  totalSiswa: kelasList.reduce((sum, k) => sum + (k.jumlahSiswa || 0), 0),  // Total siswa
  tugasAktif: aktiveTugas.length,                                 // Tugas dengan deadline > sekarang
  jadwalHariIni: jadwalHariIni.length,                           // Jadwal hari ini
};
```

### 4. **Helper Functions** ✅

#### Safe Date Conversion
```javascript
const safeToDate = (dateVal) => {
  if (!dateVal) return null;
  try {
    if (dateVal?.toDate) return dateVal.toDate();        // Firestore Timestamp
    if (dateVal instanceof Date) return dateVal;          // Date object
    const d = new Date(dateVal);                          // String/other
    if (isNaN(d.getTime())) return null;
    return d;
  } catch (e) {
    console.error('Error converting date:', e);
    return null;
  }
};
```

#### Task Active Checking
```javascript
const isTaskActive = (task) => {
  const deadline = getTaskDeadlineDate(task);
  if (!deadline) return task?.status === 'aktif';
  return deadline > new Date();
};
```

#### Batch Query Support
```javascript
const batchQuery = async (collectionName, field, values) => {
  if (!values || values.length === 0) return [];
  
  const batchSize = 10;
  const results = [];
  
  try {
    for (let i = 0; i < values.length; i += batchSize) {
      const batch = values.slice(i, i + batchSize);
      const q = query(collection(db, collectionName), where(field, 'in', batch));
      const snap = await getDocs(q);
      results.push(...snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }
  } catch (err) {
    console.error(`Error batch querying ${collectionName}:`, err);
  }
  
  return results;
};
```

### 5. **State Management** ✅

Updated state untuk real Firebase data:

```javascript
const [profileData, setProfileData] = useState({ Nama: '', nip: '' });
const [stats, setStats] = useState({
  totalKelas: 0,
  totalSiswa: 0,
  tugasAktif: 0,
  jadwalHariIni: 0,
});
const [scheduleToday, setScheduleToday] = useState([]);
const [activeTasks, setActiveTasks] = useState([]);
const [activeClassesList, setActiveClassesList] = useState([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);
```

### 6. **UI Components** ✅

#### Statistics Cards
- Total Kelas (dari kelasList.length)
- Total Siswa (dari jumlahSiswa)
- Tugas Aktif (dari deadline > sekarang)
- Jadwal Hari Ini (dari jadwal filtered by hari)

#### Schedule Section
- Menampilkan jadwal hari ini
- Menampilkan jam_mulai/jamMulai (with fallback)
- Menampilkan nama kelas, mapel, ruangan

#### Tasks Section
- Menampilkan tugas aktif (max 5)
- Menampilkan progres pengumpulan dari pengumpulan_count/kapasitas
- Menampilkan deadline dalam format readable
- Tombol "Tambah Tugas" untuk navigate ke /tugas-guru

#### Classes Section
- Menampilkan semua kelas guru
- Info: nama kelas, mapel, jumlahSiswa, token
- Tombol "Detail" untuk navigate ke /kelas-guru

## Firestore Collections & Fields

### users
```
Document ID: email
Fields:
- Nama
- nip
- email
- status: "Guru"
```

### kelas
```
Fields:
- namaKelas
- mapel
- guruId (guru email)
- guruNama
- token
- jumlahSiswa
- tugasAktif
- createAt
```

### Tugas (Capital T)
```
Fields:
- judul_tugas
- mata_pelajaran
- guru_email
- guru_nama
- kelas_id
- target_kelas
- token_kelas
- deadline (Firestore Timestamp)
- deskripsi
- pengumpulan_count
- kapasitas
- status
- created_at
```

### jadwal
```
Fields:
- guruId (guru email)
- kelas / namaKelas
- mapel / mata_pelajaran
- hari (Senin, Selasa, etc)
- jam_mulai / jamMulai
- jam_selesai / jamSelesai
- ruang / ruangan
```

## Field Variations Handled ✅

Component handles field name variations dengan fallback:

| Fungsi | Supported Fields |
|--------|-----------------|
| `formatTime()` | jam_mulai, jamMulai, jam_selesai, jamSelesai |
| `getTaskSubject()` | mapel, mata_pelajaran, subject |
| `getTaskClassName()` | namaKelas, kelas, target_kelas |
| `getTaskTitle()` | judul, judul_tugas, title |

## Error Handling ✅

- Loading state during data fetch
- Error state untuk failed queries
- Retry button untuk recover dari errors
- Try-catch blocks untuk semua async operations
- Graceful null/undefined handling

## Performance Optimizations ✅

1. **Batch Query Support**: Untuk handle >10 items (Firestore limitation)
2. **Parallel Fetching**: useEffect dengan cleanup
3. **Memoization Ready**: dapat menambah useMemo jika diperlukan
4. **Efficient Filtering**: Filter jadwal by hari, tugas by deadline

## Testing Checklist

### Data Loading
- [ ] Login sebagai guru di Firestore
- [ ] Verify profil load dari users/{email}
- [ ] Verify kelas load dari collection 'kelas'
- [ ] Verify tugas load dari collection 'Tugas'
- [ ] Verify jadwal load dari collection 'jadwal'

### Statistics
- [ ] Total Kelas menampilkan correct count
- [ ] Total Siswa menjumlah jumlahSiswa dari semua kelas
- [ ] Tugas Aktif count hanya tugas dengan deadline > sekarang
- [ ] Jadwal Hari Ini menampilkan jadwal hari ini saja

### Functionality
- [ ] Jadwal Hari Ini sorted by jam_mulai
- [ ] Tugas Aktif menampilkan deadline dalam format readable
- [ ] Pengumpulan progress menampilkan pengumpulan_count/kapasitas
- [ ] "Tambah Tugas" button navigate ke /tugas-guru
- [ ] "Detail" button pada kelas navigate ke /kelas-guru
- [ ] Logout button bekerja

### Edge Cases
- [ ] Guru tanpa kelas → empty state
- [ ] Guru tanpa tugas → empty state
- [ ] Guru tanpa jadwal hari ini → empty state
- [ ] Null/undefined fields → fallback values
- [ ] Field name variations → correct fallback

## Removed Code

Kode berikut sudah dihapus karena menggunakan dummy data atau service yang tidak sesuai:

- ❌ `dashboardService.fetchDashboardData()` import
- ❌ `dashboardService.fetchClassProgress()` function
- ❌ Task modal dengan openTaskModal/closeTaskModal
- ❌ Progress class section
- ❌ Schedule status function callback

## Next Steps

1. **Verify Firestore Structure**: Pastikan semua collections dan fields sesuai dokumentasi
2. **Test with Real Data**: Login sebagai guru dan verify semua data tampil
3. **Check Field Names**: Sesuaikan field names jika ada perbedaan di database
4. **Verify Collections**: Pastikan collection names case-sensitive sesuai (users, kelas, Tugas, jadwal)
5. **Monitor Errors**: Check browser console untuk error logs

## Notes

- Field `guruId` di collections kelas dan jadwal harus sesuai dengan `user.email`
- Collection "Tugas" dengan capital T harus sesuai case
- Firestore queries menggunakan WHERE clause untuk filter data guru
- Batch query helper siap untuk scalability dengan >10 items
- Safe date conversion mencegah crash dari Timestamp/string/null values
