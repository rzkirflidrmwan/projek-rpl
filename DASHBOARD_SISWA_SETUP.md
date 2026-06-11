# Dashboard Siswa - Setup & Implementation Guide

## Overview
Dashboard Siswa adalah halaman utama untuk siswa dengan UI dark theme yang menampilkan:
- Profile siswa (Nama, NIS, Kelas)
- Statistik tugas (urgent, belum selesai, selesai, kelas aktif)
- Tugas mendesak (top 3, sorted by deadline)
- Progress tugas dalam persentase
- Jadwal hari ini dan besok
- Daftar kelas yang diikuti

## Files Implemented

### 1. `src/Dashboard/DashSiswa.jsx` (~450 lines)
**Purpose**: Main student dashboard component

**Key Functions**:
- `fetchDashboardData()` - Fetch all data from Firestore
- `handleTandaiSelesai(tugas)` - Mark task as complete
- `getDeadlineInfo(deadlineVal)` - Calculate deadline status (urgent/expired/normal)
- `isTaskCompleted(tugas, userEmail)` - Check if student completed task
- `ProgressCircle({ percentage })` - SVG progress circle component

**State Variables**:
- `profileData` - User profile (Nama, nis, info_kelas)
- `tugasList` - All tasks from Tugas collection
- `kelasList` - Student's classes from kelas collection
- `jadwalList` - All schedules from jadwal collection
- `loading` - Loading state
- `marking` - Track which task is being marked

**Data Flow**:
```
1. fetchDashboardData() starts
2. Fetch user profile from 'users' collection using user.email
3. Extract token_kelas from profile
4. If no token_kelas → stop (show empty state)
5. Fetch kelas collection where 'token' in tokenList
6. Fetch Tugas collection where 'token_kelas' in tokenList
7. Extract namaKelas from kelas results
8. Fetch jadwal collection where 'kelas' in namaKelasList
9. Set all state variables and calculate statistics
```

**Statistics Calculation**:
```javascript
stats = {
  urgent: tasks with deadline < 24hrs AND not completed by student
  belumSelesai: tasks without student's submission
  selesai: tasks with student's submission (pengumpulan array contains student email)
  kelasAktif: classes with status = 'aktif'
}
```

**Mark Complete Logic**:
```javascript
updateDoc(Tugas doc, {
  pengumpulan: arrayUnion({
    siswaEmail: user.email,
    siswaNama: profileData.Nama,
    submittedAt: Timestamp.now(),
    status: 'selesai'
  }),
  pengumpulan_count: increment by 1
})
```

### 2. `src/Dashboard/DashSiswa.css` (~600 lines)
**Purpose**: Dark theme styling for all components

**Layout Structure**:
- Topbar: 60px fixed height with brand, title, profile
- Sidebar: 250px fixed width with navigation menu
- Main content: Scrollable with padding 32px
- 2-column grid for main content (left: tugas+progress, right: jadwal+kelas)
- Responsive: 1024px for tablet, 768px for mobile

**Color Scheme**:
- Background: `#0F0F0F` (main), `#1A1A1A` (cards), `#111111` (sidebar)
- Accent: `#E07B2A` (orange primary)
- Urgent/Alert: `#FF7043` (red-orange)
- Complete: `#4CAF50` (green)
- Text: `#FFFFFF` (primary), `#9A9A9A` (secondary), `#888` (tertiary)

**Key Animations**:
- Spinner for loading state
- Smooth transitions (0.2s) on hover

## Firestore Collections Used

### 1. `users` Collection
```javascript
{
  email: string (doc ID),
  Nama: string,
  nis: string,
  info_kelas: string,
  token_kelas: [array of tokens], // Required for fetching student's data
  ...otherFields
}
```

### 2. `kelas` Collection
```javascript
{
  token: string, // Must match token in users.token_kelas
  namaKelas: string,
  mapel: string,
  guruNama: string,
  status: string // 'aktif' / 'tidak aktif'
}
```

### 3. `Tugas` Collection
```javascript
{
  token_kelas: [array of tokens], // Filter by student's token_kelas
  judul_tugas: string,
  deskripsi: string,
  deadline: Timestamp,
  guru_nama: string,
  mata_pelajaran: string,
  kelas_id: string,
  pengumpulan: [
    {
      siswaEmail: string,
      siswaNama: string,
      submittedAt: Timestamp,
      status: 'selesai'
    }
  ],
  pengumpulan_count: number
}
```

### 4. `jadwal` Collection
```javascript
{
  kelas: string, // Must match namaKelas from kelas collection
  hari: string, // 'Senin', 'Selasa', etc
  jam_mulai: string, // 'HH:MM'
  jam_selesai: string,
  mata_pelajaran: string,
  guru_nama: string
}
```

## Usage & Integration

### Prerequisites
- User must be authenticated (useAuth hook)
- User role should be 'siswa' (handled by role-based routing)
- Firebase Firestore must be initialized (from FirebaseConfig.js)

### Route
```javascript
// In App.jsx or Router
<Route path="/dashboard-siswa" element={<DashSiswa />} />
```

### Feature: Mark Task as Complete
- Button visible only if task not completed
- On click: Add entry to pengumpulan array with student email
- Updates pengumpulan_count
- Refreshes dashboard data
- Button disabled during request (shows "Menandai...")

### Feature: View Task Detail
- "Detail" button navigates to `/tugas-siswa` page
- Full task management on that page

## Error Handling

✅ **Loading State**: Shows spinner with "Memuat dashboard..." text
✅ **Empty States**: Shows friendly message when no data
✅ **Network Errors**: Caught in try-catch, logged to console
✅ **Missing Data**: Safe defaults for null fields (displays "N/A")
✅ **Role Protection**: Should be wrapped in role-based route guard

## Performance Optimizations

- Parallel queries: `Promise.all()` for kelas + tugas fetch
- Limited urgent tasks: Only show top 3 sorted by deadline
- Memoized calculations: Stats calculated once per render
- Lazy loading: Jadwal fetched in same batch as kelas+tugas

## Responsive Design

| Screen Size | Layout Changes |
|-------------|-----------------|
| Desktop (>1024px) | 2-column grid for content |
| Tablet (768-1024px) | 1-column layout |
| Mobile (<768px) | Horizontal sidebar, single column, 2-column stats grid |

## Testing Checklist

- [ ] Test with real student user in Firebase
- [ ] Verify all statistics show correct counts
- [ ] Test marking task as complete (check Firestore pengumpulan array)
- [ ] Verify deadline calculations (urgent = <24hrs)
- [ ] Check responsive design on mobile/tablet
- [ ] Test empty states (no classes, no tasks, no schedules)
- [ ] Verify navigation to other pages works
- [ ] Test logout button
- [ ] Check loading spinner displays during fetch
- [ ] Verify profile image or avatar displays correctly

## Known Limitations

1. **Field Name Variations**: Code handles mapel/mata_pelajaran, guruNama/guru_nama variations for compatibility
2. **Token Matching**: Critical - student must have token_kelas matching kelas.token values
3. **Deadline Calculation**: Uses Timestamp.toDate(), ensure consistent Timestamp usage in Firestore
4. **Timezone**: Uses browser's local timezone for deadline calculations

## Future Enhancements

1. Add modal for task detail view (instead of navigation)
2. Add filter/sort options for tasks
3. Add notification badge for urgent tasks
4. Add calendar view for schedules
5. Add notes/reminders section
6. Add submission history view
7. Add grade tracking if available
