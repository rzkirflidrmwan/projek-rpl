import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';
import {
  collection, doc, getDoc, getDocs,
  updateDoc, query, where, arrayUnion
} from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './KelasSiswa.css';

const KelasSiswa = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [kelasList, setKelasList]     = useState([]);
  const [tokenInput, setTokenInput]   = useState('');
  const [loading, setLoading]         = useState(true);
  const [joining, setJoining]         = useState(false);
  const [joinError, setJoinError]     = useState('');
  const [joinSuccess, setJoinSuccess] = useState('');
  const [profileData, setProfileData] = useState({ Nama: '', nis: '' });

  // ── Modal Tugas ──
  const [modalTugas, setModalTugas]     = useState(null);
  const [tugasKelas, setTugasKelas]     = useState([]);
  const [loadingTugas, setLoadingTugas] = useState(false);

  const cardColors = ['#BF360C', '#1B5E20', '#0D47A1', '#4A148C', '#006064', '#F57F17'];

  const fetchKelas = async () => {
    if (!user?.email) return;
    setLoading(true);
    try {
      const userRef  = doc(db, 'users', user.email);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) { setLoading(false); return; }
      const d = userSnap.data();
      setProfileData({ Nama: d.Nama || '', nis: d.nis || '' });
      const tokenList = d.token_kelas || [];
      if (tokenList.length === 0) { setKelasList([]); setLoading(false); return; }
      const q    = query(collection(db, 'kelas'), where('token', 'in', tokenList));
      const snap = await getDocs(q);
      setKelasList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchKelas(); }, [user]);

  // ── Ambil tugas berdasarkan token kelas ──
  const fetchTugasKelas = async (kelas) => {
    setLoadingTugas(true);
    setModalTugas(kelas);
    setTugasKelas([]);
    try {
      const q    = query(collection(db, 'Tugas'), where('token_kelas', '==', kelas.token));
      const snap = await getDocs(q);
      const now  = new Date();
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // Aktif dulu, expired di bawah
      list.sort((a, b) => {
        const da   = a.deadline?.toDate ? a.deadline.toDate() : new Date(a.deadline || 0);
        const db_  = b.deadline?.toDate ? b.deadline.toDate() : new Date(b.deadline || 0);
        const aExp = da < now, bExp = db_ < now;
        if (aExp !== bExp) return aExp ? 1 : -1;
        return da - db_;
      });
      setTugasKelas(list);
    } catch (err) { console.error(err); }
    setLoadingTugas(false);
  };

  const handleJoin = async () => {
    const token = tokenInput.trim().toUpperCase();
    if (!token) return;
    setJoining(true); setJoinError(''); setJoinSuccess('');
    try {
      const q    = query(collection(db, 'kelas'), where('token', '==', token));
      const snap = await getDocs(q);
      if (snap.empty) { setJoinError('Token tidak ditemukan. Periksa kembali token kelas.'); setJoining(false); return; }
      const userRef  = doc(db, 'users', user.email);
      const userSnap = await getDoc(userRef);
      const existing = userSnap.data()?.token_kelas || [];
      if (existing.includes(token)) { setJoinError('Kamu sudah bergabung di kelas ini.'); setJoining(false); return; }
      await updateDoc(userRef, { token_kelas: arrayUnion(token) });
      const kelasDoc = snap.docs[0];
      await updateDoc(doc(db, 'kelas', kelasDoc.id), { jumlahSiswa: (kelasDoc.data().jumlahSiswa || 0) + 1 });
      setJoinSuccess(`Berhasil bergabung ke kelas ${kelasDoc.data().namaKelas}!`);
      setTokenInput('');
      setTimeout(() => setJoinSuccess(''), 3000);
      fetchKelas();
    } catch (err) { console.error(err); setJoinError('Terjadi kesalahan. Coba lagi.'); }
    finally { setJoining(false); }
  };

  const handleLogout = async () => { setSidebarOpen(false); await logout(); navigate('/', { replace: true }); };
  const handleNav    = (path) => { navigate(path); setSidebarOpen(false); };

  return (
    <div className="ks-container">

      {/* TOPBAR */}
      <div className="ks-topbar">
        <div className="ks-topbar-brand">
          <button
            className={`ks-burger${sidebarOpen ? ' is-open' : ''}`}
            onClick={() => setSidebarOpen(o => !o)}
            aria-label="Toggle menu"
          >
            <span /><span /><span />
          </button>
          <h2>EduClass</h2>
        </div>
        <div className="ks-topbar-center"><span className="ks-topbar-title">Kelas</span></div>
        <div className="ks-topbar-right">
          {user?.photoURL ? (
            <img src={user.photoURL} alt={profileData.Nama || 'Siswa'} referrerPolicy="no-referrer" />
          ) : (
            <div className="ks-topbar-avatar">
              {(profileData.Nama || user?.displayName || 'S').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="ks-topbar-info">
            <span className="ks-topbar-name">{profileData.Nama || user?.displayName || 'Siswa'}</span>
            <span className="ks-topbar-nis">{profileData.nis || user?.email}</span>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="ks-body">

        {/* SIDEBAR OVERLAY */}
        <div
          className={`ks-sidebar-overlay${sidebarOpen ? ' is-open' : ''}`}
          onClick={() => setSidebarOpen(false)}
        />

        {/* SIDEBAR */}
        <aside className={`ks-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <nav className="ks-nav">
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
              <li onClick={() => handleNav('/jadwal-siswa')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="1"/></svg>
                Jadwal
              </li>
              <li className="active">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><rect x="6" y="3" width="12" height="18" rx="1"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/></svg>
                Kelas
              </li>
            </ul>
          </nav>
          <div className="ks-sidebar-footer">
            <button className="ks-btn-logout" onClick={handleLogout}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              Keluar
            </button>
          </div>
        </aside>

        {/* MAIN */}
        <main className="ks-main">
          <div className="ks-subheader">
            <h2>Kelas Saya</h2>
            <p>Semua kelas yang sedang kamu ikuti</p>
          </div>

          <div className="ks-join-card">
            <div className="ks-join-icon">🔑</div>
            <div className="ks-join-info">
              <h3>Gabung Kelas Baru</h3>
              <p>Masukkan token kelas yang diberikan guru untuk bergabung</p>
            </div>
            <div className="ks-join-input-wrap">
              <input
                type="text"
                value={tokenInput}
                onChange={e => { setTokenInput(e.target.value); setJoinError(''); setJoinSuccess(''); }}
                placeholder="Contoh: KIM-9C-03"
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
              />
              <button className="ks-btn-join" onClick={handleJoin} disabled={joining || !tokenInput.trim()}>
                {joining ? '...' : '+ Join Kelas'}
              </button>
            </div>
          </div>

          {joinError   && <div className="ks-msg ks-msg-error">⚠ {joinError}</div>}
          {joinSuccess && <div className="ks-msg ks-msg-success">✓ {joinSuccess}</div>}

          {loading ? (
            <div className="ks-loading">Memuat data kelas...</div>
          ) : kelasList.length === 0 ? (
            <div className="ks-empty"><p>Belum ada kelas. Masukkan token dari guru untuk bergabung.</p></div>
          ) : (
            <div className="ks-grid">
              {kelasList.map((kelas, i) => (
                <div className="ks-card" key={kelas.id}>
                  <div className="ks-card-top">
                    <div className="ks-card-icon" style={{ background: cardColors[i % cardColors.length] }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                    </div>
                    <div className="ks-card-info">
                      <h3>{kelas.namaKelas}</h3>
                      <p>{kelas.guruNama}</p>
                    </div>
                    <span className="ks-badge-aktif">Aktif</span>
                  </div>
                  <div className="ks-card-stats">
                    <div className="ks-cs">
                      <span className="ks-cs-val">{kelas.jumlahSiswa || 0}</span>
                      <span className="ks-cs-label">Siswa</span>
                    </div>
                    <div className="ks-cs">
                      <span className="ks-cs-val">{kelas.tugasAktif || 0}</span>
                      <span className="ks-cs-label">Tugas Aktif</span>
                    </div>
                    <div className="ks-cs ks-cs-token">
                      <span className="ks-cs-val">{kelas.token}</span>
                      <span className="ks-cs-label">Token Kelas</span>
                    </div>
                  </div>
                  <button className="ks-btn-detail" onClick={() => fetchTugasKelas(kelas)}>
                    Lihat Tugas
                  </button>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* MODAL DAFTAR TUGAS */}
      {modalTugas && (
        <div className="ks-overlay" onClick={() => setModalTugas(null)}>
          <div className="ks-modal-tugas" onClick={e => e.stopPropagation()}>
            <div className="ks-modal-tugas-header">
              <div>
                <h3>Daftar Tugas</h3>
                <p className="ks-modal-tugas-sub">{modalTugas.namaKelas} · {modalTugas.guruNama}</p>
              </div>
              <button className="ks-modal-tugas-close" onClick={() => setModalTugas(null)}>✕</button>
            </div>

            {loadingTugas ? (
              <div className="ks-modal-tugas-empty">Memuat tugas...</div>
            ) : tugasKelas.length === 0 ? (
              <div className="ks-modal-tugas-empty">Belum ada tugas untuk kelas ini.</div>
            ) : (
              <div className="ks-modal-tugas-list">
                {tugasKelas.map(t => {
                  const dl      = t.deadline?.toDate ? t.deadline.toDate() : new Date(t.deadline || 0);
                  const isAktif = dl >= new Date();
                  const dlLabel = t.deadline?.toDate
                    ? t.deadline.toDate().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) +
                      ', ' + t.deadline.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                    : '—';
                  return (
                    <div key={t.id} className={`ks-tugas-item${isAktif ? '' : ' expired'}`}>
                      <div className="ks-tugas-item-top">
                        <span className="ks-tugas-judul">{t.judul_tugas}</span>
                        <span className={`ks-tugas-status ${isAktif ? 'aktif' : 'expired'}`}>
                          {isAktif ? 'Aktif' : 'Selesai'}
                        </span>
                      </div>
                      <div className="ks-tugas-meta">
                        <span>📚 {t.mata_pelajaran}</span>
                        <span>🏫 {t.target_kelas}</span>
                        <span className={isAktif ? 'ks-tugas-dl-aktif' : 'ks-tugas-dl-expired'}>⏰ {dlLabel}</span>
                      </div>
                      {t.deskripsi && <p className="ks-tugas-desc">{t.deskripsi}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default KelasSiswa;