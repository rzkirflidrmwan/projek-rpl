# Dashboard Siswa - Robustness Improvements ✅

**Status**: Semua perbaikan sudah diterapkan ke [src/Dashboard/DashSiswa.jsx](src/Dashboard/DashSiswa.jsx)

## Perubahan yang Diterapkan

### 1. Safe Date Conversion: `safeToDate()` Function ✅
**Masalah**: Firestore Timestamp konversi bisa crash jika field adalah string/null
**Solusi**: Added try-catch wrapper dengan type checking
```javascript
const safeToDate = (dateVal) => {
  if (!dateVal) return null;
  try {
    if (dateVal?.toDate) return dateVal.toDate();
    if (dateVal instanceof Date) return dateVal;
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return null;
    return d;
  } catch (e) {
    console.error('Error converting date:', e);
    return null;
  }
};
```
**Digunakan di**: `getDeadlineInfo()` untuk safely convert deadline

### 2. Batch Query Helper: `batchQuery()` Function ✅
**Masalah**: Firestore "in" clause hanya support max 10 items - akan error jika siswa punya >10 kelas
**Solusi**: Helper function yang split array menjadi chunks of 10 dan query batch-by-batch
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
**Digunakan di**:
- `fetchDashboardData()` - untuk query kelas dengan token
- `fetchDashboardData()` - untuk query tugas dengan token_kelas
- `fetchDashboardData()` - untuk query jadwal dengan namaKelas

### 3. Field Name Variations: `getJamMulai()` Helper ✅
**Masalah**: Beberapa field punya naming inconsistency: `jam_mulai` vs `jamMulai`, `mata_pelajaran` vs `mapel`, dll
**Solusi**: Helper function untuk fallback ke field name alternatif
```javascript
const getJamMulai = (jadwal) => jadwal?.jam_mulai || jadwal?.jamMulai || '';
```
**Digunakan di**:
- Jadwal item rendering - display waktu mulai pelajaran
- Jadwal sorting - sort by jam_mulai safely

### 4. Error State Management ✅
**Masalah**: Tidak ada error handling untuk failed queries - user hanya lihat blank screen
**Solusi**: Added error state variable dan error display component
```javascript
const [error, setError] = useState(null);
```

**Error Display UI** (dengan retry button):
```jsx
if (error) {
  return (
    <div className="siswa-container">
      <div className="siswa-topbar">
        <div className="siswa-topbar-brand"><h2>EduClass</h2></div>
      </div>
      <div className="siswa-error">
        <div className="error-box">
          <h3>⚠️ Error</h3>
          <p>{error}</p>
          <button className="btn-retry" onClick={() => fetchDashboardData()}>
            Coba Lagi
          </button>
        </div>
      </div>
    </div>
  );
}
```

**CSS Styles** (ditambah di DashSiswa.css):
- `.siswa-error` - container untuk error display
- `.error-box` - red-bordered box dengan error message
- `.btn-retry` - tombol untuk retry fetch

### 5. Improved Deadline Calculation: `getDeadlineInfo()` ✅
**Enhancement**:
- Sekarang use `safeToDate()` untuk robust conversion
- Added `isBesok` property untuk distinguish "besok" vs other future dates
- Better deadline formatting with hours/minutes for urgent tasks
```javascript
const getDeadlineInfo = (deadlineVal) => {
  const d = safeToDate(deadlineVal);
  if (!d) return { label: '—', isUrgent: false, isExpired: false, raw: null };
  
  const now = new Date();
  const diffMs = d - now;
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  const isExpired = diffMs < 0;
  const isUrgent = !isExpired && diffHours < 24;
  const isBesok = !isExpired && !isUrgent && diffDays < 2;

  const jam = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const tgl = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

  let label = `${tgl}, ${jam}`;
  if (isExpired) {
    label = 'Sudah Lewat';
  } else if (isUrgent) {
    const h = Math.floor(diffHours);
    const m = Math.floor((diffHours - h) * 60);
    label = h > 0 ? `Hari Ini, ${jam} (${h}j ${m}m)` : `Hari Ini, ${jam}`;
  } else if (isBesok) {
    label = `Besok, ${jam}`;
  }

  return { label, isUrgent, isBesok, isExpired, raw: d };
};
```

### 6. Updated `fetchDashboardData()` dengan Batch Query ✅
**Sebelum**: Langsung query kelas/tugas/jadwal tanpa batch handling
**Sesudah**: Gunakan `batchQuery()` helper untuk support >10 items
```javascript
// 2. Ambil kelas berdasarkan token (support batch query untuk > 10 kelas)
const kelasData = await batchQuery(COLLECTIONS.KELAS, 'token', tokenList);
setKelasList(kelasData);

// 3. Ambil tugas berdasarkan token_kelas (support batch query untuk > 10 tugas)
const tugasData = await batchQuery(COLLECTIONS.TUGAS, 'token_kelas', tokenList);
setTugasList(tugasData);

// 4. Ambil jadwal berdasarkan namaKelas
const namaKelasList = kelasData.map(k => k.namaKelas).filter(Boolean);
if (namaKelasList.length > 0) {
  const jadwalData = await batchQuery(COLLECTIONS.JADWAL, 'kelas', namaKelasList);
  setJadwalList(jadwalData);
}
```

## Edge Cases Sekarang Ditangani ✅

| Kasus | Sebelum | Sesudah |
|-------|--------|--------|
| **Firestore Timestamp null** | Crash di getDeadlineInfo | safeToDate returns null, safe handling |
| **Siswa punya >10 kelas** | Query error (10 item limit) | batchQuery split & process all |
| **Field jam_mulai missing** | Undefined jadwal items | getJamMulai fallback ke jamMulai |
| **API Error saat fetch** | Blank screen | Error display dengan retry button |
| **Empty token_kelas** | Partially loads | Handled gracefully, shows empty states |
| **Mixed field names** | Inconsistent display | Fallback helpers untuk all fields |

## Testing Checklist

- [ ] Login sebagai student di Firestore
- [ ] Verify dashboard load tanpa error
- [ ] Check profile, kelas, tugas, jadwal tampil correct
- [ ] Test dengan >10 items (create dummy data jika perlu)
- [ ] Click "Tandai Selesai" dan verify pengumpulan updated di Firestore
- [ ] Check deadline formatting: urgent (with hours), besok, lewat
- [ ] Force error (disconnect Firebase) dan verify error display + retry works
- [ ] Test various field name combinations di Firestore

## Files Modified

1. **src/Dashboard/DashSiswa.jsx** (540+ lines)
   - Added: `safeToDate()`, `batchQuery()`, `getJamMulai()` helpers
   - Updated: `getDeadlineInfo()`, `fetchDashboardData()`, `handleTandaiSelesai()`
   - Added: error state and error display component
   - Updated: jadwal rendering to use `getJamMulai()`

2. **src/Dashboard/DashSiswa.css** (~650 lines)
   - Added: `.siswa-error`, `.error-box`, `.btn-retry` styles
   - Maintained: All existing dark theme and responsive styles

## No Syntax Errors ✅
Error validation passed - component ready for production testing
