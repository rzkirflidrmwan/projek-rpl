import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  collection, doc, getDoc, getDocs, query, where, updateDoc, arrayUnion, Timestamp
} from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './DashSiswa.css';

// ─── COLLECTIONS ─────────────────────────────────────────────
const COLLECTIONS = {
  USERS: 'users',
  KELAS: 'kelas',
  TUGAS: 'Tugas',
  JADWAL: 'jadwal',
};

// ─── ICONS ──────────────────────────────────────────────────────
const IconHome = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>;
const IconUser = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
const IconTask = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>;
const IconCalendar = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="1"/></svg>;
const IconClass = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>;
const IconLogout = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>;

// ─── HELPER FUNCTIONS ───────────────────────────────────────────
const getInitials = (name = 'S') => name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'S';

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

const sudahSelesai = (tugas, userEmail) => {
  if (!tugas || !userEmail) return false;
  const pengumpulan = tugas.pengumpulan || [];
  return pengumpulan.some(p => p.siswaEmail === userEmail && p.status === 'selesai');
};

const formatJam = (jamStr) => jamStr || '—';

const normalizeText = (value) => String(value || "").trim().toLowerCase();

// Progress Circle SVG
const ProgressCircle = ({ percentage = 0, size = 100 }) => {
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="progress-circle">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#2A2A2A" strokeWidth="6" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#E07B2A"
        strokeWidth="6"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="45%" dominantBaseline="middle" textAnchor="middle" fontSize="18" fontWeight="700" fill="#F5F5F5">
        {percentage}%
      </text>
    </svg>
  );
};

// ─── MAIN COMPONENT ─────────────────────────────────────────────
const DashSiswa = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [profileData, setProfileData] = useState({ Nama: '', nis: '', info_kelas: '' });
  const [tugasList, setTugasList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [jadwalList, setJadwalList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [marking, setMarking] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedClassRoom, setSelectedClassRoom] = useState("");
  const [roomLoading, setRoomLoading] = useState(false);

  // Tutup sidebar saat navigasi
  const handleNav = (path) => {
    setSidebarOpen(false);
    navigate(path);
  };

  // ── Modal Functions ──
  const fetchRoomFromSchedule = async (kelas) => {
    setRoomLoading(true);
    try {
      const jadwalSnap = await getDocs(collection(db, COLLECTIONS.JADWAL));
      const allJadwal = jadwalSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      
      if (allJadwal.length === 0) {
        setSelectedClassRoom("Belum ditentukan");
        return;
      }

      const normalizedKelasNama = normalizeText(kelas.namaKelas);
      const normalizedMapel = normalizeText(kelas.mapel);
      const normalizedGuruId = normalizeText(kelas.guruId);

      let matchedJadwal = allJadwal.find(j => normalizeText(j.kelas) === normalizedKelasNama);
      if (!matchedJadwal) matchedJadwal = allJadwal.find(j => normalizeText(j.mapel) === normalizedMapel);
      if (!matchedJadwal) matchedJadwal = allJadwal.find(j => normalizeText(j.mapel) === normalizedKelasNama);
      if (!matchedJadwal && normalizedGuruId) matchedJadwal = allJadwal.find(j => normalizeText(j.guruId) === normalizedGuruId);

      if (matchedJadwal && matchedJadwal.ruangan) {
        setSelectedClassRoom(matchedJadwal.ruangan);
      } else {
        const ruangan = kelas.ruangan || kelas.ruang || kelas.namaRuangan || "Belum ditentukan";
        setSelectedClassRoom(ruangan);
      }
    } catch (err) {
      console.error("Error fetching room from schedule:", err);
      const ruangan = kelas.ruangan || kelas.ruang || kelas.namaRuangan || "Belum ditentukan";
      setSelectedClassRoom(ruangan);
    } finally {
      setRoomLoading(false);
    }
  };

  const openClassDetail = (kelas) => {
    setSelectedClass(kelas);
    setSelectedClassRoom("");
    setShowDetailModal(true);
    fetchRoomFromSchedule(kelas);
  };

  const closeClassDetail = () => {
    setShowDetailModal(false);
    setTimeout(() => setSelectedClass(null), 300);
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

  const fetchDashboardData = async () => {
    if (!user?.email) return;
    setLoading(true);
    setError(null);

    try {
      const userSnap = await getDoc(doc(db, COLLECTIONS.USERS, user.email));
      if (!userSnap.exists()) {
        setProfileData({ Nama: user.displayName || '', nis: '', info_kelas: '' });
        setKelasList([]);
        setTugasList([]);
        setJadwalList([]);
        setLoading(false);
        return;
      }

      const userData = userSnap.data();
      setProfileData({
        Nama: userData.Nama || user.displayName || '',
        nis: userData.nis || '',
        info_kelas: userData.info_kelas || '',
      });

      const tokenList = userData.token_kelas || [];
      if (tokenList.length === 0) {
        setKelasList([]);
        setTugasList([]);
        setJadwalList([]);
        setLoading(false);
        return;
      }

      const kelasData = await batchQuery(COLLECTIONS.KELAS, 'token', tokenList);
      setKelasList(kelasData);

      const tugasData = await batchQuery(COLLECTIONS.TUGAS, 'token_kelas', tokenList);
      setTugasList(tugasData);

      const namaKelasList = kelasData.map(k => k.namaKelas).filter(Boolean);
      if (namaKelasList.length > 0) {
        const jadwalData = await batchQuery(COLLECTIONS.JADWAL, 'kelas', namaKelasList);
        setJadwalList(jadwalData);
      }
    } catch (err) {
      console.error('Error fetching dashboard:', err);
      setError(err.message || 'Gagal memuat dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const handleTandaiSelesai = async (tugas) => {
    if (sudahSelesai(tugas, user.email)) return;
    setMarking(tugas.id);
    try {
      const tugasRef = doc(db, COLLECTIONS.TUGAS, tugas.id);
      await updateDoc(tugasRef, {
        pengumpulan: arrayUnion({
          siswaEmail: user.email,
          siswaNama: profileData.Nama || user.displayName || '',
          submittedAt: Timestamp.now(),
          status: 'selesai',
        }),
        pengumpulan_count: (tugas.pengumpulan_count || 0) + 1,
      });
      await fetchDashboardData();
    } catch (err) {
      console.error('Error marking task complete:', err);
      setError('Gagal menandai tugas selesai');
    } finally {
      setMarking(null);
    }
  };

  const stats = {
    urgent: tugasList.filter(t => getDeadlineInfo(t.deadline).isUrgent && !sudahSelesai(t, user?.email)).length,
    belumSelesai: tugasList.filter(t => !sudahSelesai(t, user?.email)).length,
    selesai: tugasList.filter(t => sudahSelesai(t, user?.email)).length,
    kelasAktif: kelasList.length,
  };

  const progressPercentage = tugasList.length > 0 ? Math.round((stats.selesai / tugasList.length) * 100) : 0;

  const urgentTasks = tugasList
    .filter(t => !sudahSelesai(t, user?.email))
    .sort((a, b) => {
      const aDeadline = getDeadlineInfo(a.deadline).raw || new Date(0);
      const bDeadline = getDeadlineInfo(b.deadline).raw || new Date(0);
      return aDeadline - bDeadline;
    })
    .slice(0, 3);

  const getJamMulai = (jadwal) => jadwal?.jam_mulai || jadwal?.jamMulai || '';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const jadwalHariIni = jadwalList.filter(j => {
    const h = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][today.getDay()];
    return j.hari === h;
  }).sort((a, b) => getJamMulai(a).localeCompare(getJamMulai(b)));

  const jadwalBesok = jadwalList.filter(j => {
    const h = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][tomorrow.getDay()];
    return j.hari === h;
  }).sort((a, b) => getJamMulai(a).localeCompare(getJamMulai(b)));

  const navItems = [
    { label: 'Beranda', path: '/dashboard-siswa', icon: <IconHome /> },
    { label: 'Profile', path: '/profile-siswa', icon: <IconUser /> },
    { label: 'Daftar Tugas', path: '/tugas-siswa', icon: <IconTask /> },
    { label: 'Jadwal', path: '/jadwal-siswa', icon: <IconCalendar /> },
    { label: 'Kelas', path: '/kelas-siswa', icon: <IconClass /> },
  ];

  const handleLogout = async () => {
    setSidebarOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  const cardColors = ['#1565C0', '#6A1B9A', '#BF360C', '#1B5E20', '#006064'];
  const getCardColor = (idx) => cardColors[idx % cardColors.length];

  // ── RENDER ──
  if (loading) {
    return (
      <div className="siswa-container">
        <div className="siswa-topbar">
          <div className="siswa-topbar-brand"><h2>EduClass</h2></div>
        </div>
        <div className="siswa-loading">
          <div className="spinner"></div>
          <p>Memuat dashboard...</p>
        </div>
      </div>
    );
  }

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
            <button className="btn-retry" onClick={() => fetchDashboardData()}>Coba Lagi</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="siswa-container">

      {/* ── TOP NAVBAR ──────────────────────────── */}
      <div className="siswa-topbar">
        <div className="siswa-topbar-brand">
          {/* Burger button — hanya tampil di mobile lewat CSS */}
          <button
            className={`siswa-burger-btn${sidebarOpen ? ' is-open' : ''}`}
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
        <div className="siswa-topbar-center">
          <span className="siswa-topbar-title">Beranda</span>
        </div>
        <div className="siswa-topbar-right">
          {user?.photoURL ? (
            <img src={user.photoURL} alt={profileData.Nama || 'Siswa'} referrerPolicy="no-referrer" />
          ) : (
            <div className="siswa-topbar-avatar">{getInitials(profileData.Nama)}</div>
          )}
          <div className="siswa-topbar-info">
            <span className="siswa-topbar-name">{profileData.Nama || 'Siswa'}</span>
            <span className="siswa-topbar-nis">{profileData.nis || profileData.info_kelas || 'NIS —'}</span>
          </div>
        </div>
      </div>

      {/* ── BODY ────────────────────────────────── */}
      <div className="siswa-body">

        {/* Overlay gelap saat drawer terbuka */}
        {sidebarOpen && (
          <div
            className="siswa-sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* SIDEBAR / DRAWER */}
        <aside className={`siswa-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <nav className="nav-menu">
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

          <div className="nav-footer">
            <button className="btn-logout" onClick={handleLogout}>
              <IconLogout />
              <span>Keluar</span>
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="siswa-main">
          {/* GREETING */}
          <div className="siswa-greeting">
            <h1>Hi, {profileData.Nama?.split(' ')[0] || 'Siswa'}! 👋</h1>
            <p>Tetap fokus dan kerjakan tugas tepat waktu.</p>
          </div>

          {/* STATS GRID */}
          <section className="siswa-stats">
            <div className="stat-card red">
              <div className="stat-icon">⚡</div>
              <div className="stat-content">
                <p className="stat-label">Tugas Urgent</p>
                <p className="stat-value">{stats.urgent}</p>
              </div>
            </div>
            <div className="stat-card blue">
              <div className="stat-icon">📋</div>
              <div className="stat-content">
                <p className="stat-label">Belum Selesai</p>
                <p className="stat-value">{stats.belumSelesai}</p>
              </div>
            </div>
            <div className="stat-card green">
              <div className="stat-icon">✅</div>
              <div className="stat-content">
                <p className="stat-label">Selesai</p>
                <p className="stat-value">{stats.selesai}</p>
              </div>
            </div>
            <div className="stat-card purple">
              <div className="stat-icon">📚</div>
              <div className="stat-content">
                <p className="stat-label">Kelas Aktif</p>
                <p className="stat-value">{stats.kelasAktif}</p>
              </div>
            </div>
          </section>

          {/* MAIN CONTENT ROW */}
          <div className="siswa-content-row">
            {/* LEFT: Tugas Mendesak + Progress */}
            <div className="siswa-left">
              {/* TUGAS MENDESAK */}
              <section className="section-card tugas-mendesak">
                <h2>📌 Tugas Mendesak</h2>
                {urgentTasks.length === 0 ? (
                  <div className="empty-state">
                    <p>Tidak ada tugas mendesak saat ini. Bagus!</p>
                  </div>
                ) : (
                  <div className="tugas-list">
                    {urgentTasks.map((tugas) => {
                      const completed = sudahSelesai(tugas, user?.email);
                      const deadline = getDeadlineInfo(tugas.deadline);
                      return (
                        <div key={tugas.id} className={`tugas-card ${completed ? 'completed' : ''} ${deadline.isUrgent ? 'urgent' : ''}`}>
                          <div className="tugas-header">
                            <div className="tugas-title">
                              <h4>{tugas.judul_tugas || 'Tugas'}</h4>
                              <p className="tugas-class">{tugas.kelas_id || tugas.target_kelas || 'N/A'}</p>
                            </div>
                            <span className={`tugas-status ${completed ? 'done' : deadline.isUrgent ? 'urgent' : ''}`}>
                              {completed ? '✓ Selesai' : 'Mendesak'}
                            </span>
                          </div>
                          <div className="tugas-meta">
                            <span>👨‍🏫 {tugas.guru_nama || 'Guru'}</span>
                            <span>📚 {tugas.mata_pelajaran || 'N/A'}</span>
                          </div>
                          <div className="tugas-deadline">
                            <span className={deadline.isExpired ? 'expired' : 'pending'}>⏰ {deadline.label}</span>
                          </div>
                          {tugas.deskripsi && <p className="tugas-desc">{tugas.deskripsi}</p>}
                          <div className="tugas-actions">
                            <button className="btn-detail" onClick={() => navigate('/tugas-siswa')}>
                              Detail
                            </button>
                            {!completed && (
                              <button className="btn-complete" onClick={() => handleTandaiSelesai(tugas)} disabled={marking === tugas.id}>
                                {marking === tugas.id ? 'Menandai...' : 'Tandai Selesai'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* PROGRESS */}
              <section className="section-card progress-card">
                <h2>📈 Progress Tugas</h2>
                <div className="progress-content">
                  <div className="progress-circle-wrapper">
                    <ProgressCircle percentage={progressPercentage} size={100} />
                  </div>
                  <div className="progress-info">
                    <p className="progress-text">
                      <strong>{stats.selesai}</strong> dari <strong>{tugasList.length}</strong> tugas selesai
                    </p>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${progressPercentage}%` }}></div>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT: Jadwal + Kelas */}
            <div className="siswa-right">
              {/* JADWAL */}
              <section className="section-card jadwal-card">
                <h2>📅 Daftar Jadwal</h2>
                {jadwalHariIni.length === 0 && jadwalBesok.length === 0 ? (
                  <div className="empty-state">
                    <p>Tidak ada jadwal tersedia.</p>
                  </div>
                ) : (
                  <div className="jadwal-list">
                    {jadwalHariIni.length > 0 && (
                      <div className="jadwal-section">
                        <h4 className="jadwal-section-title">📍 Hari Ini</h4>
                        {jadwalHariIni.map((j) => (
                          <div key={j.id} className="jadwal-item">
                            <div className="jadwal-time">
                              <span className="jam">{formatJam(getJamMulai(j))}</span>
                            </div>
                            <div className="jadwal-info">
                              <p className="mapel">{j.mata_pelajaran || j.mapel || 'N/A'}</p>
                              <p className="guru">{j.guru_nama || j.guruNama || 'Guru'}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {jadwalBesok.length > 0 && (
                      <div className="jadwal-section">
                        <h4 className="jadwal-section-title">🔜 Besok</h4>
                        {jadwalBesok.map((j) => (
                          <div key={j.id} className="jadwal-item">
                            <div className="jadwal-time">
                              <span className="jam">{formatJam(getJamMulai(j))}</span>
                            </div>
                            <div className="jadwal-info">
                              <p className="mapel">{j.mata_pelajaran || j.mapel || 'N/A'}</p>
                              <p className="guru">{j.guru_nama || j.guruNama || 'Guru'}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* KELAS */}
              <section className="section-card kelas-card">
                <h2>🏫 Daftar Kelas</h2>
                {kelasList.length === 0 ? (
                  <div className="empty-state">
                    <p>Tidak ada kelas tersedia.</p>
                  </div>
                ) : (
                  <div className="kelas-grid">
                    {kelasList.map((kelas, idx) => (
                      <div key={kelas.id} className="kelas-item" style={{ borderTop: `4px solid ${getCardColor(idx)}` }}>
                        <p className="kelas-name">{kelas.namaKelas || 'Kelas'}</p>
                        <p className="kelas-mapel">{kelas.mapel || 'N/A'}</p>
                        <p className="kelas-guru">{kelas.guruNama || kelas.guru_nama || 'Guru'}</p>
                        <button className="btn-kelas-detail" onClick={() => openClassDetail(kelas)}>
                          Detail
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </main>

        {/* ─── CLASS DETAIL MODAL ─── */}
        {showDetailModal && selectedClass && (
          <>
            <div className="modal-overlay" onClick={closeClassDetail} />
            <div className="class-detail-modal">
              <div className="modal-header">
                <h2>Detail Kelas</h2>
                <button className="modal-close" onClick={closeClassDetail}>✕</button>
              </div>
              <div className="modal-content">
                <div className="detail-row">
                  <span className="detail-label">Nama Kelas:</span>
                  <span className="detail-value">{selectedClass.namaKelas || '—'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Nama Mata Pelajaran:</span>
                  <span className="detail-value">{selectedClass.mapel || selectedClass.mata_pelajaran || '—'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Guru:</span>
                  <span className="detail-value">{selectedClass.guruNama || selectedClass.guru_nama || selectedClass.guruId || '—'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Ruangan:</span>
                  <span className="detail-value">
                    {roomLoading ? "Memuat..." : (selectedClassRoom || "Belum ditentukan")}
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Token Kelas:</span>
                  <span className="detail-value">{selectedClass.token || '—'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Jumlah Siswa:</span>
                  <span className="detail-value">{selectedClass.jumlahSiswa || 0} siswa</span>
                </div>
              </div>
              <div className="modal-actions">
                <button className="btn-modal-close" onClick={closeClassDetail}>Tutup</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default DashSiswa;