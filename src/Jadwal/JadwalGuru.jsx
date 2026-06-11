import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';
import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  getDocs, getDoc, query, where, serverTimestamp
} from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './JadwalGuru.css';

const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_ORDER = { Senin:0, Selasa:1, Rabu:2, Kamis:3, Jumat:4, Sabtu:5 };

const JadwalGuru = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [jadwalList, setJadwalList]   = useState([]);
  const [kelasList, setKelasList]     = useState([]);
  const [activeHari, setActiveHari]   = useState('Senin');
  const [loading, setLoading]         = useState(true);
  const [showForm, setShowForm]       = useState(false);
  const [editId, setEditId]           = useState(null);
  const [saving, setSaving]           = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [profileData, setProfileData] = useState({ Nama: '', nip: '' });

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const emptyForm = { hari: 'Senin', mapel: '', jamMulai: '07:00', jamSelesai: '08:30', kelas: '', ruangan: '' };
  const [form, setForm] = useState(emptyForm);

  // Hari ini
  const hariIni = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][new Date().getDay()];

  // ── Ambil kelas milik guru ─────────────────────
  const fetchKelas = async () => {
    if (!user?.email) return;
    const q = query(collection(db, 'kelas'), where('guruId', '==', user.email));
    const snap = await getDocs(q);
    setKelasList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  // ── Ambil jadwal milik guru ────────────────────
  const fetchJadwal = async () => {
    if (!user?.email) return;
    setLoading(true);
    const q = query(collection(db, 'jadwal'), where('guruId', '==', user.email));
    const snap = await getDocs(q);
    setJadwalList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => {
    fetchKelas();
    fetchJadwal();
    // Set hari aktif ke hari ini jika weekday
    if (HARI_LIST.includes(hariIni)) setActiveHari(hariIni);
    const fetchProfile = async () => {
      if (!user?.email) return;
      const snap = await getDoc(doc(db, 'users', user.email));
      if (snap.exists()) { const d = snap.data(); setProfileData({ Nama: d.Nama || '', nip: d.nip || '' }); }
    };
    fetchProfile();
  }, [user]);

  // Mapel options dari kelas yang dipilih
  const mapelOptions = kelasList.map(k => ({
    value: k.namaKelas,
    label: k.namaKelas,
    kelas: k.namaKelas,
    token: k.token,
  }));

  const handleMapelChange = (val) => {
    const found = kelasList.find(k => k.namaKelas === val);
    setForm(f => ({ ...f, mapel: val, kelas: found ? found.namaKelas : '' }));
  };

  // ── Simpan jadwal ──────────────────────────────
  const handleSave = async () => {
    if (!form.hari || !form.mapel || !form.jamMulai || !form.jamSelesai || !form.kelas) return;
    setSaving(true);
    try {
      const data = {
        guruId:     user.email,
        guruNama:   user.displayName || '',
        hari:       form.hari,
        mapel:      form.mapel,
        jamMulai:   form.jamMulai,
        jamSelesai: form.jamSelesai,
        kelas:      form.kelas,
        ruangan:    form.ruangan,
        updatedAt:  serverTimestamp(),
      };
      if (editId) {
        await updateDoc(doc(db, 'jadwal', editId), data);
      } else {
        await addDoc(collection(db, 'jadwal'), { ...data, createdAt: serverTimestamp() });
      }
      setForm(emptyForm);
      setEditId(null);
      setShowForm(false);
      fetchJadwal();
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  // ── Hapus jadwal ───────────────────────────────
  const handleDelete = async (id) => {
    await deleteDoc(doc(db, 'jadwal', id));
    setDeleteConfirm(null);
    fetchJadwal();
  };

  const openEdit = (j) => {
    setForm({ hari: j.hari, mapel: j.mapel, jamMulai: j.jamMulai, jamSelesai: j.jamSelesai, kelas: j.kelas, ruangan: j.ruangan || '' });
    setEditId(j.id);
    setShowForm(true);
    setTimeout(() => document.getElementById('jg-form')?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const openTambah = () => {
    setForm({ ...emptyForm, hari: activeHari });
    setEditId(null);
    setShowForm(true);
    setTimeout(() => document.getElementById('jg-form')?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const handleLogout = async () => { setSidebarOpen(false); await logout(); navigate('/', { replace: true }); };

  // Jadwal per hari
  const jadwalHari = (hari) => jadwalList
    .filter(j => j.hari === hari)
    .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));

  // Stats
  const kelasAktif   = new Set(jadwalList.map(j => j.kelas)).size;
  const sesiMingguIni = jadwalList.length;
  const totalJam     = jadwalList.reduce((acc, j) => {
    const [h1, m1] = j.jamMulai.split(':').map(Number);
    const [h2, m2] = j.jamSelesai.split(':').map(Number);
    return acc + ((h2 * 60 + m2) - (h1 * 60 + m1)) / 60;
  }, 0);

  // Warna mapel
  const mapelColors = ['#1565C0','#6A1B9A','#BF360C','#1B5E20','#006064','#E65100'];
  const getColor = (mapel) => mapelColors[Math.abs([...mapel].reduce((a,c)=>a+c.charCodeAt(0),0)) % mapelColors.length];

  // Navigasi + tutup drawer
  const handleNav = (path) => { setSidebarOpen(false); navigate(path); };

  return (
    <div className="jg-container">

      {/* ── TOP NAVBAR ──────────────────────────── */}
      <div className="jg-topbar">
        <div className="jg-topbar-brand">
          <button
            className={`jg-burger-btn${sidebarOpen ? " is-open" : ""}`}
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
        <div className="jg-topbar-center">
          <span className="jg-topbar-title">Jadwal</span>
        </div>
        <div className="jg-topbar-right">
          {user?.photoURL ? (
            <img src={user.photoURL} alt={profileData.Nama || user?.displayName || 'Guru'} referrerPolicy="no-referrer" />
          ) : (
            <div className="jg-topbar-avatar">
              {(profileData.Nama || user?.displayName || 'G').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="jg-topbar-info">
            <span className="jg-topbar-name">{profileData.Nama || user?.displayName || 'Guru'}</span>
            <span className="jg-topbar-nip">{profileData.nip || user?.email}</span>
          </div>
        </div>
      </div>

      {/* ── BODY ────────────────────────────────── */}
      <div className="jg-body">

        {/* Overlay gelap saat drawer terbuka */}
        {sidebarOpen && (
          <div
            className="jg-sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

      {/* SIDEBAR */}
      <aside className={`jg-sidebar${sidebarOpen ? " is-open" : ""}`}>
        <nav className="jg-nav">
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
            <li className="active">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="1"/></svg>
              Jadwal
            </li>
            <li onClick={() => handleNav('/kelas')}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><rect x="6" y="3" width="12" height="18" rx="1"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/></svg>
              Kelas
            </li>
          </ul>
        </nav>
        <div className="jg-sidebar-footer">
          <button className="jg-btn-logout" onClick={handleLogout}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Keluar
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="jg-main">

        {/* Subheader */}
        <div className="jg-subheader">
          <div>
            <h2>Jadwal Mengajar</h2>
            <p>Minggu Ini · {new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</p>
          </div>
          <button className="jg-btn-tambah" onClick={openTambah}>+ Tambah Jadwal</button>
        </div>

        {/* Stats */}
        <div className="jg-stats">
          <div className="jg-stat jg-stat-blue">
            <p className="jg-stat-val">{kelasAktif}</p>
            <p className="jg-stat-label">Kelas Aktif</p>
          </div>
          <div className="jg-stat jg-stat-green">
            <p className="jg-stat-val">{sesiMingguIni}</p>
            <p className="jg-stat-label">Sesi Minggu Ini</p>
          </div>
          <div className="jg-stat jg-stat-orange">
            <p className="jg-stat-val">{Math.round(totalJam)}</p>
            <p className="jg-stat-label">Total Jam</p>
          </div>
        </div>

        {/* Tab hari */}
        <div className="jg-hari-tabs">
          {HARI_LIST.map(h => (
            <button
              key={h}
              className={`jg-tab${activeHari === h ? ' active' : ''}`}
              onClick={() => setActiveHari(h)}
            >
              {h}
              {h === hariIni && <span className="jg-today-badge">Hari Ini</span>}
            </button>
          ))}
        </div>

        {/* Grid jadwal */}
        {loading ? (
          <div className="jg-loading">Memuat jadwal...</div>
        ) : (
          <div className="jg-grid">
            {HARI_LIST.map(hari => (
              <div key={hari} className={`jg-col${activeHari === hari ? ' active' : ''}`}>
                <div className={`jg-col-header${hari === hariIni ? ' today' : ''}`}>
                  <span>{hari}</span>
                  {hari === hariIni && <span className="jg-today-tag">Hari Ini</span>}
                </div>
                <div className="jg-col-body">
                  {jadwalHari(hari).length === 0 ? (
                    <div className="jg-empty-day">–</div>
                  ) : (
                    jadwalHari(hari).map(j => (
                      <div key={j.id} className="jg-card" style={{ borderLeft: `3px solid ${getColor(j.mapel)}` }}>
                        <div className="jg-card-top">
                          <span className="jg-card-mapel">{j.mapel}</span>
                          <div className="jg-card-actions">
                            <button className="jg-icon-btn" onClick={() => openEdit(j)} title="Edit">✏️</button>
                            <button className="jg-icon-btn jg-icon-del" onClick={() => setDeleteConfirm(j)} title="Hapus">🗑</button>
                          </div>
                        </div>
                        <span className="jg-card-kelas" style={{ color: getColor(j.mapel) }}>{j.kelas}</span>
                        <span className="jg-card-jam">{j.jamMulai}–{j.jamSelesai}</span>
                        {j.ruangan && <span className="jg-card-ruangan">📍 {j.ruangan}</span>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Form tambah/edit */}
        {showForm && (
          <div className="jg-form-wrap" id="jg-form">
            <div className="jg-form-title">
              {editId ? '✏️ Edit Jadwal' : '➕ Form Tambah / Edit Jadwal'}
            </div>
            <div className="jg-form-grid">

              <div className="jg-field">
                <label>HARI</label>
                <select value={form.hari} onChange={e => setForm(f => ({ ...f, hari: e.target.value }))}>
                  {HARI_LIST.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>

              <div className="jg-field">
                <label>MATA PELAJARAN</label>
                <select value={form.mapel} onChange={e => handleMapelChange(e.target.value)}>
                  <option value="">-- Pilih Kelas --</option>
                  {kelasList.map(k => (
                    <option key={k.id} value={k.namaKelas}>{k.namaKelas}</option>
                  ))}
                </select>
              </div>

              <div className="jg-field">
                <label>JAM MULAI</label>
                <input type="time" value={form.jamMulai} onChange={e => setForm(f => ({ ...f, jamMulai: e.target.value }))} />
              </div>

              <div className="jg-field">
                <label>JAM SELESAI</label>
                <input type="time" value={form.jamSelesai} onChange={e => setForm(f => ({ ...f, jamSelesai: e.target.value }))} />
              </div>

              <div className="jg-field">
                <label>KELAS</label>
                <input type="text" value={form.kelas} readOnly placeholder="Otomatis dari pilihan mata pelajaran" className="jg-input-readonly" />
              </div>

              <div className="jg-field">
                <label>RUANGAN</label>
                <input type="text" value={form.ruangan} onChange={e => setForm(f => ({ ...f, ruangan: e.target.value }))} placeholder="Contoh: R. 201" />
              </div>

            </div>

            <div className="jg-form-actions">
              <button className="jg-btn-simpan" onClick={handleSave} disabled={saving || !form.mapel}>
                {saving ? 'Menyimpan...' : 'Simpan Jadwal'}
              </button>
              <button className="jg-btn-batal" onClick={() => { setShowForm(false); setEditId(null); setForm(emptyForm); }}>
                Batal
              </button>
            </div>
          </div>
        )}

      </main>
      </div>{/* end jg-body */}

      {/* Modal konfirmasi hapus */}
      {deleteConfirm && (
        <div className="jg-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="jg-modal" onClick={e => e.stopPropagation()}>
            <h3>Hapus Jadwal</h3>
            <p>Yakin ingin menghapus jadwal <strong>{deleteConfirm.mapel}</strong> — {deleteConfirm.hari} {deleteConfirm.jamMulai}–{deleteConfirm.jamSelesai}?</p>
            <div className="jg-modal-actions">
              <button className="jg-btn-batal" onClick={() => setDeleteConfirm(null)}>Batal</button>
              <button className="jg-btn-hapus" onClick={() => handleDelete(deleteConfirm.id)}>Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JadwalGuru;