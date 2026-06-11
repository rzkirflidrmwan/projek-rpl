import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  getDocs, query, collection, where, Timestamp, doc, getDoc
} from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './DashGuru.css';

// ═══════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════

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

const formatTime = (timeString) => {
  if (!timeString) return '—';
  return timeString;
};

const getInitials = (name) => {
  if (!name) return 'G';
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
};

const formatKodeGuru = (kode) => {
  return kode || 'GURU';
};

const getTaskTitle = (task) => task?.judul || task?.judul_tugas || task?.title || 'N/A';
const getTaskClassName = (task) => task?.namaKelas || task?.kelas || task?.target_kelas || 'N/A';
const getTaskSubject = (task) => task?.mapel || task?.mata_pelajaran || task?.subject || 'N/A';

const getTaskDeadlineDate = (task) => {
  if (!task?.deadline) return null;
  return safeToDate(task.deadline);
};

const isTaskActive = (task) => {
  const deadline = getTaskDeadlineDate(task);
  if (!deadline) return task?.status === 'aktif';
  return deadline > new Date();
};

const formatDeadline = (deadline) => {
  if (!deadline) return '—';
  try {
    return deadline.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }) +
      ', ' +
      deadline.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
  } catch {
    return '—';
  }
};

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

// ═══════════════════════════════════════════════════════════════
// KOMPONEN UTAMA
// ═══════════════════════════════════════════════════════════════

const DashGuru = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
  const [selectedClassForProgress, setSelectedClassForProgress] = useState(null);
  const [classProgress, setClassProgress] = useState(null);

  // Tutup sidebar saat navigasi (mobile)
  const handleNav = (path) => {
    setSidebarOpen(false);
    navigate(path);
  };

  useEffect(() => {
    if (!user?.email) return;
    fetchAllData();
  }, [user]);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      setError(null);

      const userSnap = await getDoc(doc(db, 'users', user.email));
      if (!userSnap.exists()) throw new Error('Profil guru tidak ditemukan');
      
      const userData = userSnap.data();
      setProfileData({
        Nama: userData.Nama || user.displayName || '',
        nip: userData.nip || '',
      });

      const kelasQuery = query(collection(db, 'kelas'), where('guruId', '==', user.email));
      const kelasSnap = await getDocs(kelasQuery);
      const kelasList = kelasSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const totalSiswa = kelasList.reduce((sum, k) => sum + (k.jumlahSiswa || 0), 0);

      const tugasQuery = query(collection(db, 'Tugas'), where('guru_email', '==', user.email));
      const tugasSnap = await getDocs(tugasQuery);
      const tugasList = tugasSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const jadwalQuery = query(collection(db, 'jadwal'), where('guruId', '==', user.email));
      const jadwalSnap = await getDocs(jadwalQuery);
      const jadwalList = jadwalSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const today = new Date();
      const hariIniName = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][today.getDay()];
      const jadwalHariIni = jadwalList.filter(j => j.hari === hariIniName);

      const aktiveTugas = tugasList.filter(t => isTaskActive(t)).slice(0, 5);

      setStats({
        totalKelas: kelasList.length,
        totalSiswa,
        tugasAktif: aktiveTugas.length,
        jadwalHariIni: jadwalHariIni.length,
      });
      setActiveClassesList(kelasList);
      setScheduleToday(jadwalHariIni);
      setActiveTasks(aktiveTugas);

      if (kelasList.length > 0) {
        setSelectedClassForProgress(kelasList[0].id);
      }

      setLoading(false);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(err.message || 'Gagal memuat data dashboard');
      setLoading(false);
    }
  };

  const handleClassProgressChange = async (classId) => {
    if (!classId) return;
    try {
      setSelectedClassForProgress(classId);
      const tugasQuery = query(collection(db, 'Tugas'), where('kelas_id', '==', classId));
      const tugasSnap = await getDocs(tugasQuery);
      const tugas = tugasSnap.docs.map(d => d.data());
      
      let totalPengumpulan = 0;
      let totalKapasitas = 0;
      tugas.forEach(t => {
        totalPengumpulan += t.pengumpulan_count || 0;
        totalKapasitas += t.kapasitas || 0;
      });
      
      setClassProgress({
        tepat: totalPengumpulan,
        terlambat: 0,
        belum: (totalKapasitas - totalPengumpulan),
        total: totalKapasitas,
        percentage: totalKapasitas > 0 ? Math.round((totalPengumpulan / totalKapasitas) * 100) : 0,
      });
    } catch (err) {
      console.error('Error fetching class progress:', err);
    }
  };

  const handleLogout = async () => {
    setSidebarOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  const handleNavigateToAddTask = () => {
    navigate('/tugas');
  };

  const handleRetry = () => {
    fetchAllData();
  };

  const navItems = [
    {
      label: 'Beranda',
      path: '/dashboard-guru',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
        </svg>
      ),
    },
    {
      label: 'Profile',
      path: '/profile',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
    {
      label: 'Daftar Tugas',
      path: '/tugas',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      ),
    },
    {
      label: 'Jadwal',
      path: '/jadwal',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
          <circle cx="12" cy="16" r="1" />
        </svg>
      ),
    },
    {
      label: 'Kelas',
      path: '/kelas',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 21h18" />
          <rect x="6" y="3" width="12" height="18" rx="1" />
          <circle cx="15" cy="12" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
  ];

  // ═══════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════

  if (loading) {
    return (
      <div className="dashboard-container">
        <div className="dash-topbar">
          <div className="dash-topbar-brand">
            <h2>EduClass</h2>
          </div>
        </div>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Memuat data dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-container">
        <div className="dash-topbar">
          <div className="dash-topbar-brand">
            <h2>EduClass</h2>
          </div>
        </div>
        <div className="error-state">
          <div className="error-icon">⚠</div>
          <p className="error-message">Terjadi kesalahan: {error}</p>
          <button className="btn-retry" onClick={handleRetry}>
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">

      {/* ── TOP NAVBAR ──────────────────────────── */}
      <div className="dash-topbar">
        <div className="dash-topbar-brand">
          {/* Burger button — hanya tampil di mobile lewat CSS */}
          <button
            className={`burger-btn${sidebarOpen ? ' is-open' : ''}`}
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-label="Toggle menu"
            aria-expanded={sidebarOpen}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
          <h2>EduClass</h2>
        </div>
        <div className="dash-topbar-center">
          <span className="dash-topbar-title">Beranda</span>
        </div>
        <div className="dash-topbar-right">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={profileData?.Nama || 'Guru'}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="dash-topbar-avatar">
              {getInitials(profileData?.Nama)}
            </div>
          )}
          <div className="dash-topbar-info">
            <span className="dash-topbar-name">
              {profileData?.Nama || user?.displayName || 'Guru'}
            </span>
            <span className="dash-topbar-nip">{formatKodeGuru(profileData?.nip)}</span>
          </div>
        </div>
      </div>

      {/* ── BODY ────────────────────────────────── */}
      <div className="dash-body">

        {/* Overlay gelap saat drawer terbuka di mobile */}
        {sidebarOpen && (
          <div
            className="sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* SIDEBAR / DRAWER */}
        <aside className={`sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <nav className="sidebar-nav">
            <ul>
              {navItems.map((item) => (
                <li
                  key={item.path}
                  className={location.pathname === item.path ? 'active' : ''}
                  onClick={() => handleNav(item.path)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </nav>

          <div className="sidebar-footer">
            <button className="btn-logout" onClick={handleLogout}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Keluar
            </button>
          </div>
        </aside>

        {/* KONTEN UTAMA */}
        <main className="main-content">
          {/* Welcome Section */}
          <div className="content-header">
            <div className="welcome-text">
              <h1>
                Selamat Datang,{' '}
                {profileData?.Nama?.split(' ')[0] ||
                  user?.displayName?.split(' ')[0] ||
                  'Guru'}
                !
              </h1>
              <p>Semoga harimu menyenangkan di EduClass.</p>
            </div>
          </div>

          {/* Statistik Section */}
          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-header">
                <h3>Total Kelas</h3>
              </div>
              <p className="stat-value">{stats.totalKelas}</p>
            </div>
            <div className="stat-card">
              <div className="stat-header">
                <h3>Total Siswa</h3>
              </div>
              <p className="stat-value">{stats.totalSiswa}</p>
            </div>
            <div className="stat-card blue">
              <div className="stat-header">
                <h3>Tugas Aktif</h3>
              </div>
              <p className="stat-value">{stats.tugasAktif}</p>
            </div>
            <div className="stat-card orange">
              <div className="stat-header">
                <h3>Jadwal Hari Ini</h3>
              </div>
              <p className="stat-value">{stats.jadwalHariIni}</p>
            </div>
          </section>

          {/* Jadwal & Tugas Row */}
          <div className="content-row">
            {/* Jadwal Hari Ini */}
            <section className="card-schedule">
              <div className="card-header">
                <h2>Jadwal Hari Ini</h2>
              </div>
              <div className="card-body">
                {scheduleToday.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">📅</div>
                    <p>Tidak ada jadwal untuk hari ini</p>
                  </div>
                ) : (
                  <div className="schedule-list">
                    {scheduleToday.map((schedule) => (
                      <div key={schedule.id} className="schedule-item">
                        <div className="schedule-time">
                          <div className="time">
                            {formatTime(schedule.jam_mulai || schedule.jamMulai)} - {formatTime(schedule.jam_selesai || schedule.jamSelesai)}
                          </div>
                        </div>
                        <div className="schedule-details">
                          <div className="subject-class">
                            <strong>{schedule.mapel || schedule.mata_pelajaran || 'N/A'}</strong>
                            <span className="class-name">{schedule.kelas || schedule.namaKelas || 'N/A'}</span>
                          </div>
                          <div className="schedule-room">
                            <small>Ruang: {schedule.ruang || schedule.ruangan || 'N/A'}</small>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Tugas & Pengumpulan */}
            <section className="card-tasks">
              <div className="card-header">
                <h2>Tugas Aktif</h2>
              </div>
              <div className="card-body">
                {activeTasks.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">📝</div>
                    <p>Belum ada tugas aktif</p>
                  </div>
                ) : (
                  <div className="tasks-list">
                    {activeTasks.map((task) => {
                      const pengumpulan = task.pengumpulan_count || 0;
                      const kapasitas = task.kapasitas || 0;
                      const percentage = kapasitas > 0 ? Math.round((pengumpulan / kapasitas) * 100) : 0;
                      const deadline = getTaskDeadlineDate(task);
                      return (
                        <div key={task.id} className="task-item">
                          <div className="task-header-row">
                            <div className="task-title">
                              <strong>{getTaskTitle(task)}</strong>
                              <span className="task-class">{getTaskClassName(task)}</span>
                            </div>
                            <div className="task-progress-number">
                              {pengumpulan}/{kapasitas}
                            </div>
                          </div>
                          <div className="task-progress-bar">
                            <div className="progress-fill" style={{ width: `${percentage}%` }}></div>
                          </div>
                          <div className="task-deadline-row">
                            <small className="task-progress-text">{percentage}% Terkumpul</small>
                            <small className="task-deadline">{deadline ? formatDeadline(deadline) : '—'}</small>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button className="btn-add-task" onClick={handleNavigateToAddTask}>
                  + Tambah Tugas
                </button>
              </div>
            </section>
          </div>

          {/* Kelas Aktif Section */}
          <section className="active-classes-section">
            <div className="card-header">
              <h2>Daftar Kelas</h2>
            </div>
            <div className="classes-grid">
              {activeClassesList.length === 0 ? (
                <div className="empty-state full-width">
                  <div className="empty-icon">🏫</div>
                  <p>Belum ada kelas</p>
                </div>
              ) : (
                activeClassesList.map((classItem) => (
                  <div key={classItem.id} className="class-card">
                    <div className="class-card-header">
                      <h3>{classItem.namaKelas || 'Kelas'}</h3>
                      <small>{classItem.mapel || '-'}</small>
                    </div>
                    <div className="class-card-body">
                      <div className="class-info">
                        <div className="class-info-item">
                          <span className="class-info-label">Mata Pelajaran</span>
                          <span className="class-info-value">{classItem.mapel || '-'}</span>
                        </div>
                        <div className="class-info-item">
                          <span className="class-info-label">Siswa</span>
                          <span className="class-info-value">{classItem.jumlahSiswa ?? 0}</span>
                        </div>
                        <div className="class-info-item">
                          <span className="class-info-label">Token</span>
                          <span className="class-info-value">{classItem.token || '-'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

export default DashGuru;