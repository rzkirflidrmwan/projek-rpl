import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';
import {
  collection, doc, getDoc, getDocs,
  query, where
} from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './JadwalSiswa.css';

const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const JadwalSiswa = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [jadwalList, setJadwalList] = useState([]);
  const [activeHari, setActiveHari] = useState('Senin');
  const [loading, setLoading]       = useState(true);
  const [profileData, setProfileData] = useState({ Nama: '', nis: '' });

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const hariIni = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date().getDay()];

  // ── Ambil jadwal berdasarkan token siswa ──────
  const fetchJadwal = async () => {
    if (!user?.email) return;
    setLoading(true);
    try {
      // Ambil token_kelas milik siswa
      const userRef  = doc(db, 'users', user.email);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) { setLoading(false); return; }

      const d = userSnap.data();
      setProfileData({ Nama: d.Nama || '', nis: d.nis || '' });

      const tokenList = d.token_kelas || [];
      if (tokenList.length === 0) { setJadwalList([]); setLoading(false); return; }

      // Ambil semua jadwal yang tokennya ada di list siswa
      const q = query(
        collection(db, 'jadwal'),
        where('kelas', 'in', tokenList.length > 0 ? tokenList : ['__none__'])
      );

      // Alternatif: ambil jadwal dari collection kelas yang diikuti siswa
      // Cari kelas berdasarkan token
      const kelasQ = query(collection(db, 'kelas'), where('token', 'in', tokenList));
      const kelasSnap = await getDocs(kelasQ);
      const namaKelasList = kelasSnap.docs.map(d => d.data().namaKelas);

      if (namaKelasList.length === 0) { setJadwalList([]); setLoading(false); return; }

      // Ambil jadwal berdasarkan nama kelas
      const jadwalQ = query(
        collection(db, 'jadwal'),
        where('kelas', 'in', namaKelasList)
      );
      const jadwalSnap = await getDocs(jadwalQ);
      setJadwalList(jadwalSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJadwal();
    if (HARI_LIST.includes(hariIni)) setActiveHari(hariIni);
  }, [user]);

  const handleLogout = async () => {
    setSidebarOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  // Jadwal per hari, diurutkan jam
  const jadwalHari = (hari) => jadwalList
    .filter(j => j.hari === hari)
    .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));

  // Stats
  const mapelHariIni  = jadwalHari(hariIni).length;
  const sesiMingguIni = jadwalList.length;
  const totalJam      = jadwalList.reduce((acc, j) => {
    const [h1, m1] = j.jamMulai.split(':').map(Number);
    const [h2, m2] = j.jamSelesai.split(':').map(Number);
    return acc + ((h2 * 60 + m2) - (h1 * 60 + m1)) / 60;
  }, 0);

  // Warna per mapel
  const mapelColors = ['#1565C0','#6A1B9A','#BF360C','#1B5E20','#006064','#E65100','#880E4F','#4527A0'];
  const getColor = (mapel) => mapelColors[Math.abs([...mapel].reduce((a,c) => a + c.charCodeAt(0), 0)) % mapelColors.length];

  // Navigasi + tutup drawer
  const handleNav = (path) => { setSidebarOpen(false); navigate(path); };

  return (
    <div className="js-container">

      {/* ── TOP NAVBAR ──────────────────────────── */}
      <div className="js-topbar">
        <div className="js-topbar-brand">
          <button
            className={`js-burger-btn${sidebarOpen ? " is-open" : ""}`}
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
        <div className="js-topbar-center">
          <span className="js-topbar-title">Jadwal</span>
        </div>
        <div className="js-topbar-right">
          {user?.photoURL ? (
            <img src={user.photoURL} alt={profileData.Nama || user?.displayName || 'Siswa'} referrerPolicy="no-referrer" />
          ) : (
            <div className="js-topbar-avatar">
              {(profileData.Nama || user?.displayName || 'S').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="js-topbar-info">
            <span className="js-topbar-name">{profileData.Nama || user?.displayName || 'Siswa'}</span>
            <span className="js-topbar-nis">{profileData.nis || user?.email}</span>
          </div>
        </div>
      </div>

      {/* ── BODY ────────────────────────────────── */}
      <div className="js-body">

        {/* Overlay gelap saat drawer terbuka */}
        {sidebarOpen && (
          <div
            className="js-sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

      {/* SIDEBAR */}
      <aside className={`js-sidebar${sidebarOpen ? " is-open" : ""}`}>
        <nav className="js-nav">
          <ul>
            <li onClick={() => handleNav('/dashboard-siswa')}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
              Beranda
            </li>
            <li onClick={() => handleNav('/profile-siswa')}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              Profile
            </li>
            <li onClick={() => handleNav('/tugas-siswa')}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
              Daftar Tugas
            </li>
            <li className="active">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="1"/></svg>
              Jadwal
            </li>
            <li onClick={() => handleNav('/kelas-siswa')}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><rect x="6" y="3" width="12" height="18" rx="1"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/></svg>
              Kelas
            </li>
          </ul>
        </nav>
        <div className="js-sidebar-footer">
          <button className="js-btn-logout" onClick={handleLogout}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Keluar
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="js-main">

        {/* Subheader */}
        <div className="js-subheader">
          <h2>Jadwal Pelajaran</h2>
          <p>Minggu Ini · {new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</p>
        </div>

        {/* Stats */}
        <div className="js-stats">
          <div className="js-stat js-stat-blue">
            <p className="js-stat-val">{mapelHariIni}</p>
            <p className="js-stat-label">Mata Pelajaran Hari Ini</p>
          </div>
          <div className="js-stat js-stat-green">
            <p className="js-stat-val">{sesiMingguIni}</p>
            <p className="js-stat-label">Sesi Minggu Ini</p>
          </div>
          <div className="js-stat js-stat-orange">
            <p className="js-stat-val">{Math.round(totalJam)}</p>
            <p className="js-stat-label">Total Jam</p>
          </div>
        </div>

        {/* Tab hari */}
        <div className="js-hari-tabs">
          {HARI_LIST.map(h => (
            <button
              key={h}
              className={`js-tab${activeHari === h ? ' active' : ''}`}
              onClick={() => setActiveHari(h)}
            >
              {h}
              {h === hariIni && <span className="js-today-badge">Hari Ini</span>}
            </button>
          ))}
        </div>

        {/* Grid jadwal */}
        {loading ? (
          <div className="js-loading">Memuat jadwal...</div>
        ) : jadwalList.length === 0 ? (
          <div className="js-empty">
            <p>Belum ada jadwal. Bergabung ke kelas terlebih dahulu di menu <strong>Kelas</strong>.</p>
          </div>
        ) : (
          <div className="js-grid">
            {HARI_LIST.map(hari => (
              <div key={hari} className={`js-col${activeHari === hari ? " active" : ""}`}>
                <div className={`js-col-header${hari === hariIni ? ' today' : ''}`}>
                  <span>{hari}</span>
                  {hari === hariIni && <span className="js-today-tag">Hari Ini</span>}
                </div>
                <div className="js-col-body">
                  {jadwalHari(hari).length === 0 ? (
                    <div className="js-empty-day">–</div>
                  ) : (
                    jadwalHari(hari).map(j => (
                      <div
                        key={j.id}
                        className="js-card"
                        style={{ borderLeft: `3px solid ${getColor(j.mapel)}` }}
                      >
                        <span className="js-card-mapel">{j.mapel}</span>
                        <span
                          className="js-card-guru"
                          style={{ color: getColor(j.mapel) }}
                        >
                          {j.guruNama}
                        </span>
                        <span className="js-card-jam">{j.jamMulai}–{j.jamSelesai}</span>
                        {j.ruangan && (
                          <span className="js-card-ruangan">📍 {j.ruangan}</span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

      </main>
      </div>{/* end js-body */}
    </div>
  );
};

export default JadwalSiswa;