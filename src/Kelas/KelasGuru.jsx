import { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './KelasGuru.css';

const generateToken = (namaKelas) => {
  const prefix = namaKelas.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 3);
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${random}`;
};

const KelasGuru = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen]     = useState(false);
  const [kelasList, setKelasList]         = useState([]);
  const [loading, setLoading]             = useState(true);
  const [showModal, setShowModal]         = useState(false);
  const [editData, setEditData]           = useState(null);
  const [formData, setFormData]           = useState({ namaKelas: '', mapel: '' });
  const [saving, setSaving]               = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [modalTugas, setModalTugas]       = useState(null);
  const [tugasKelas, setTugasKelas]       = useState([]);
  const [loadingTugas, setLoadingTugas]   = useState(false);
  const [profileData, setProfileData]     = useState({ Nama: '', nip: '' });
  const [tugasStats, setTugasStats]       = useState({}); // { kelasToken: { aktif, totalPengumpulan, kapasitas } }

  const fetchKelas = async () => {
    if (!user?.email) return;
    setLoading(true);
    try {
      const q    = query(collection(db, 'kelas'), where('guruId', '==', user.email));
      const snap = await getDocs(q);
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setKelasList(list);

      // ── Hitung stats tugas per token kelas ──────────────
      const tokens = list.map(k => k.token).filter(Boolean);
      if (tokens.length > 0) {
        const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
        // Firestore 'in' max 30 items, ambil per batch jika perlu
        const batches = [];
        for (let i = 0; i < tokens.length; i += 10) batches.push(tokens.slice(i, i + 10));
        const allTugas = [];
        for (const batch of batches) {
          const tq   = query(collection(db, 'Tugas'), where('token_kelas', 'in', batch));
          const tsnap = await getDocs(tq);
          tsnap.docs.forEach(d => allTugas.push({ id: d.id, ...d.data() }));
        }
        // Hitung per token
        const stats = {};
        for (const token of tokens) {
          const milik = allTugas.filter(t => t.token_kelas === token);
          const aktif = milik.filter(t => {
            const dl = t.deadline?.toDate ? t.deadline.toDate() : new Date(t.deadline || 0);
            return dl >= todayStart;
          }).length;
          const totalKumpul = milik.reduce((s, t) => s + (t.pengumpulan_count || 0), 0);
          const totalKap    = milik.reduce((s, t) => s + (t.kapasitas || 0), 0);
          stats[token] = { aktif, totalKumpul, totalKap };
        }
        setTugasStats(stats);
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchKelas();
    (async () => {
      if (!user?.email) return;
      const snap = await getDoc(doc(db, 'users', user.email));
      if (snap.exists()) {
        const d = snap.data();
        setProfileData({ Nama: d.Nama || '', nip: d.nip || '' });
      }
    })();
  }, [user]);

  const handleTambah = async () => {
    if (!formData.namaKelas.trim()) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'kelas'), {
        namaKelas:  formData.namaKelas.trim().toUpperCase(),
        mapel:      formData.mapel.trim(),
        guruId:     user.email,
        guruNama:   user.displayName || '',
        token:      generateToken(formData.namaKelas),
        tugasAktif: 0,
        createdAt:  serverTimestamp(),
      });
      setShowModal(false);
      setFormData({ namaKelas: '', mapel: '' });
      fetchKelas();
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleEdit = async () => {
    if (!formData.namaKelas.trim() || !editData) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'kelas', editData.id), {
        namaKelas: formData.namaKelas.trim().toUpperCase(),
        mapel:     formData.mapel.trim(),
      });
      setShowModal(false);
      setEditData(null);
      setFormData({ namaKelas: '', mapel: '' });
      fetchKelas();
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, 'kelas', id));
      setDeleteConfirm(null);
      fetchKelas();
    } catch (err) { console.error(err); }
  };

  const fetchTugasKelas = async (kelas) => {
    setLoadingTugas(true);
    setModalTugas(kelas);
    setTugasKelas([]);
    try {
      const q    = query(collection(db, 'Tugas'), where('token_kelas', '==', kelas.token));
      const snap = await getDocs(q);
      const now  = new Date();
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => {
        const da = a.deadline?.toDate ? a.deadline.toDate() : new Date(a.deadline || 0);
        const db_ = b.deadline?.toDate ? b.deadline.toDate() : new Date(b.deadline || 0);
        const aExp = da < now, bExp = db_ < now;
        if (aExp !== bExp) return aExp ? 1 : -1;
        return da - db_;
      });
      setTugasKelas(list);
    } catch (err) { console.error(err); }
    setLoadingTugas(false);
  };

  const handleLogout = async () => { setSidebarOpen(false); await logout(); navigate('/', { replace: true }); };
  const handleNav    = (path) => { navigate(path); setSidebarOpen(false); };
  const openTambah   = () => { setEditData(null); setFormData({ namaKelas: '', mapel: '' }); setShowModal(true); };
  const openEdit     = (kelas) => { setEditData(kelas); setFormData({ namaKelas: kelas.namaKelas, mapel: kelas.mapel || '' }); setShowModal(true); };

  const cardColors = ['#1B5E20', '#0D47A1', '#4A148C', '#BF360C', '#006064', '#F57F17'];

  return (
    <div className="kg-container">

      {/* TOPBAR */}
      <div className="kg-topbar">
        <div className="kg-topbar-brand">
          <button
            className={`kg-burger${sidebarOpen ? ' is-open' : ''}`}
            onClick={() => setSidebarOpen(o => !o)}
            aria-label="Toggle menu"
          >
            <span /><span /><span />
          </button>
          <h2>EduClass</h2>
        </div>
        <div className="kg-topbar-center">
          <span className="kg-topbar-title">Kelas</span>
        </div>
        <div className="kg-topbar-right">
          {user?.photoURL ? (
            <img src={user.photoURL} alt={profileData.Nama || 'Guru'} referrerPolicy="no-referrer" />
          ) : (
            <div className="kg-topbar-avatar">
              {(profileData.Nama || user?.displayName || 'G').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="kg-topbar-info">
            <span className="kg-topbar-name">{profileData.Nama || user?.displayName || 'Guru'}</span>
            <span className="kg-topbar-nip">{profileData.nip || user?.email}</span>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="kg-body">

        {/* SIDEBAR OVERLAY */}
        <div
          className={`kg-sidebar-overlay${sidebarOpen ? ' is-open' : ''}`}
          onClick={() => setSidebarOpen(false)}
        />

        {/* SIDEBAR */}
        <aside className={`kg-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <nav className="kg-nav">
            <ul>
              <li onClick={() => handleNav('/dashboard-guru')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>
                Beranda
              </li>
              <li onClick={() => handleNav('/profile')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Profile
              </li>
              <li onClick={() => handleNav('/tugas')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
                Daftar Tugas
              </li>
              <li onClick={() => handleNav('/jadwal')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="1"/></svg>
                Jadwal
              </li>
              <li className="active">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><rect x="6" y="3" width="12" height="18" rx="1"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/></svg>
                Kelas
              </li>
            </ul>
          </nav>
          <div className="kg-sidebar-footer">
            <button className="kg-btn-logout" onClick={handleLogout}>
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
        <main className="kg-main">
          <div className="kg-subheader">
            <div>
              <h2>Kelas Saya</h2>
              <p>Semua kelas yang kamu ajar</p>
            </div>
            <button className="kg-btn-tambah" onClick={openTambah}>+ Tambah Kelas</button>
          </div>

          <div className="kg-stats">
            <div className="kg-stat-card kg-stat-blue">
              <p className="kg-stat-val">{kelasList.length}</p>
              <p className="kg-stat-label">Total kelas</p>
            </div>
            <div className="kg-stat-card kg-stat-orange">
              <p className="kg-stat-val">{kelasList.reduce((a, k) => a + (k.jumlahSiswa || 0), 0)}</p>
              <p className="kg-stat-label">Total siswa</p>
            </div>
            <div className="kg-stat-card kg-stat-purple">
              <p className="kg-stat-val">
                {Object.values(tugasStats).reduce((a, s) => a + s.aktif, 0)}
              </p>
              <p className="kg-stat-label">Tugas aktif</p>
            </div>
            <div className="kg-stat-card kg-stat-green">
              <p className="kg-stat-val">
                {(() => {
                  const tot = Object.values(tugasStats).reduce((a, s) => a + s.totalKap, 0);
                  const kum = Object.values(tugasStats).reduce((a, s) => a + s.totalKumpul, 0);
                  return tot > 0 ? Math.round((kum / tot) * 100) + '%' : '0%';
                })()}
              </p>
              <p className="kg-stat-label">Avg. Pengumpulan</p>
            </div>
          </div>

          {loading ? (
            <div className="kg-loading">Memuat data kelas...</div>
          ) : kelasList.length === 0 ? (
            <div className="kg-empty"><p>Belum ada kelas. Klik <strong>+ Tambah Kelas</strong> untuk mulai.</p></div>
          ) : (
            <div className="kg-grid">
              {kelasList.map((kelas, i) => (
                <div className="kg-card" key={kelas.id}>
                  <div className="kg-card-top">
                    <div className="kg-card-icon" style={{ background: cardColors[i % cardColors.length] }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                    </div>
                    <div className="kg-card-info">
                      <h3>{kelas.namaKelas}</h3>
                      <p>{kelas.guruNama}</p>
                    </div>
                    <span className="kg-badge-aktif">Aktif</span>
                  </div>
                  <div className="kg-card-stats">
                    <div className="kg-cs">
                      <span className="kg-cs-val">{kelas.jumlahSiswa || 0}</span>
                      <span className="kg-cs-label">Siswa</span>
                    </div>
                    <div className="kg-cs">
                      <span className="kg-cs-val">{tugasStats[kelas.token]?.aktif ?? 0}</span>
                      <span className="kg-cs-label">Tugas Aktif</span>
                    </div>
                    <div className="kg-cs kg-cs-token">
                      <span className="kg-cs-val">{kelas.token}</span>
                      <span className="kg-cs-label">Token Kelas</span>
                    </div>
                  </div>
                  <div className="kg-card-actions">
                    <button className="kg-btn-detail" onClick={() => fetchTugasKelas(kelas)}>
                      Daftar Tugas
                    </button>
                    <button className="kg-btn-edit" onClick={() => openEdit(kelas)}>Edit</button>
                    <button className="kg-btn-delete" onClick={() => setDeleteConfirm(kelas)}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* MODAL TAMBAH / EDIT */}
      {showModal && (
        <div className="kg-overlay" onClick={() => setShowModal(false)}>
          <div className="kg-modal" onClick={e => e.stopPropagation()}>
            <h3>{editData ? 'Edit Kelas' : 'Tambah Kelas Baru'}</h3>
            <div className="kg-modal-field">
              <label>Nama Kelas</label>
              <input type="text" value={formData.namaKelas} onChange={e => setFormData(p => ({ ...p, namaKelas: e.target.value }))} placeholder="Contoh: MATEMATIKA 9A" />
            </div>
            <div className="kg-modal-field">
              <label>Mata Pelajaran</label>
              <input type="text" value={formData.mapel} onChange={e => setFormData(p => ({ ...p, mapel: e.target.value }))} placeholder="Contoh: Matematika" />
            </div>
            {!editData && <div className="kg-modal-info">🔑 Token kelas akan di-generate otomatis</div>}
            {editData  && <div className="kg-modal-token">Token: <strong>{editData.token}</strong></div>}
            <div className="kg-modal-actions">
              <button className="kg-btn-cancel" onClick={() => setShowModal(false)}>Batal</button>
              <button className="kg-btn-simpan" onClick={editData ? handleEdit : handleTambah} disabled={saving || !formData.namaKelas.trim()}>
                {saving ? 'Menyimpan...' : editData ? 'Simpan' : 'Buat Kelas'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {deleteConfirm && (
        <div className="kg-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="kg-modal" onClick={e => e.stopPropagation()}>
            <h3>Hapus Kelas</h3>
            <p className="kg-delete-msg">Yakin ingin menghapus kelas <strong>{deleteConfirm.namaKelas}</strong>? Tindakan ini tidak bisa dibatalkan.</p>
            <div className="kg-modal-actions">
              <button className="kg-btn-cancel" onClick={() => setDeleteConfirm(null)}>Batal</button>
              <button className="kg-btn-hapus" onClick={() => handleDelete(deleteConfirm.id)}>Hapus</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DAFTAR TUGAS */}
      {modalTugas && (
        <div className="kg-overlay" onClick={() => setModalTugas(null)}>
          <div className="kg-modal kg-modal-tugas" onClick={e => e.stopPropagation()}>
            <div className="kg-modal-tugas-header">
              <div>
                <h3>Daftar Tugas</h3>
                <p className="kg-modal-tugas-sub">{modalTugas.namaKelas} · Token: <strong>{modalTugas.token}</strong></p>
              </div>
              <button className="kg-modal-tugas-close" onClick={() => setModalTugas(null)}>✕</button>
            </div>
            {loadingTugas ? (
              <div className="kg-modal-tugas-empty">Memuat tugas...</div>
            ) : tugasKelas.length === 0 ? (
              <div className="kg-modal-tugas-empty">Belum ada tugas untuk kelas ini.</div>
            ) : (
              <div className="kg-modal-tugas-list">
                {tugasKelas.map(t => {
                  const dl      = t.deadline?.toDate ? t.deadline.toDate() : new Date(t.deadline || 0);
                  const isAktif = dl >= new Date();
                  const dlLabel = t.deadline?.toDate
                    ? t.deadline.toDate().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) +
                      ', ' + t.deadline.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                    : '—';
                  return (
                    <div key={t.id} className={`kg-tugas-item${isAktif ? '' : ' expired'}`}>
                      <div className="kg-tugas-item-top">
                        <span className="kg-tugas-judul">{t.judul_tugas}</span>
                        <span className={`kg-tugas-status ${isAktif ? 'aktif' : 'expired'}`}>
                          {isAktif ? 'Aktif' : 'Selesai'}
                        </span>
                      </div>
                      <div className="kg-tugas-meta">
                        <span>📚 {t.mata_pelajaran}</span>
                        <span>🏫 {t.target_kelas}</span>
                        <span className={isAktif ? 'kg-tugas-dl-aktif' : 'kg-tugas-dl-expired'}>⏰ {dlLabel}</span>
                      </div>
                      {t.deskripsi && <p className="kg-tugas-desc">{t.deskripsi}</p>}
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

export default KelasGuru;