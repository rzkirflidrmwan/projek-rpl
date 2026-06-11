import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './ProfilSiswa.css';

const ProfilSiswa = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [formData, setFormData] = useState({
    Nama:         '',
    nis:          '',
    info_kelas:   '',
    sekolah:      '',
    email:        '',
    tahun_ajaran: '',
  });

  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // ── Ambil data dari Firestore ──────────────────────
  useEffect(() => {
    const fetchData = async () => {
      if (!user?.email) return;
      const userRef  = doc(db, 'users', user.email);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        setFormData({
          Nama:         data.Nama         || '',
          nis:          data.nis          || '',
          info_kelas:   data.info_kelas   || '',
          sekolah:      data.sekolah      || '',
          email:        data.email        || user.email,
          tahun_ajaran: data.tahun_ajaran || '',
        });
      }
      setLoading(false);
    };
    fetchData();
  }, [user]);

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // ── Simpan ke Firestore ────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    setSuccessMsg('');
    try {
      const userRef = doc(db, 'users', user.email);
      await updateDoc(userRef, {
        Nama:         formData.Nama,
        nis:          formData.nis,
        info_kelas:   formData.info_kelas,
        sekolah:      formData.sekolah,
        tahun_ajaran: formData.tahun_ajaran,
      });
      setSuccessMsg('Profil berhasil disimpan!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setSidebarOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  // Navigasi + tutup drawer
  const handleNav = (path) => {
    setSidebarOpen(false);
    navigate(path);
  };

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  };

  if (loading) return <div className="ps-loading">Memuat data...</div>;

  return (
    <div className="ps-container">

      {/* ── TOP NAVBAR ──────────────────────────── */}
      <div className="ps-topbar">
        <div className="ps-topbar-brand">
          {/* Burger button — hanya tampil di mobile lewat CSS */}
          <button
            className={`ps-burger-btn${sidebarOpen ? ' is-open' : ''}`}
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
        <div className="ps-topbar-center">
          <span className="ps-topbar-title">Profil</span>
        </div>
        <div className="ps-topbar-right">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={formData.Nama || 'Siswa'}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="ps-topbar-avatar">
              {getInitials(formData.Nama)}
            </div>
          )}
          <div className="ps-topbar-info">
            <span className="ps-topbar-name">{formData.Nama || 'Siswa'}</span>
            <span className="ps-topbar-sub">{formData.nis || '-'}</span>
          </div>
        </div>
      </div>

      {/* ── BODY ────────────────────────────────── */}
      <div className="ps-body">

        {/* Overlay gelap saat drawer terbuka */}
        {sidebarOpen && (
          <div
            className="ps-sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── SIDEBAR / DRAWER ────────────────────── */}
        <aside className={`ps-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <nav className="ps-nav">
            <ul>
              <li onClick={() => handleNav('/dashboard-siswa')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
                </svg>
                Beranda
              </li>
              <li className="active">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
                Profile
              </li>
              <li onClick={() => handleNav('/tugas-siswa')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                  <line x1="3" y1="9" x2="21" y2="9"/>
                  <line x1="9" y1="21" x2="9" y2="9"/>
                </svg>
                Daftar Tugas
              </li>
              <li onClick={() => handleNav('/jadwal-siswa')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                  <circle cx="12" cy="16" r="1"/>
                </svg>
                Jadwal
              </li>
              <li onClick={() => handleNav('/kelas-siswa')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 21h18"/>
                  <rect x="6" y="3" width="12" height="18" rx="1"/>
                  <circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/>
                </svg>
                Kelas
              </li>
            </ul>
          </nav>

          <div className="ps-sidebar-footer">
            <button className="ps-btn-logout" onClick={handleLogout}>
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              Keluar
            </button>
          </div>
        </aside>

        {/* ── MAIN CONTENT ────────────────────────── */}
        <main className="ps-main">

          {/* Card Avatar + Info */}
          <div className="ps-profile-card">
            <div className="ps-avatar-wrap">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={formData.Nama}
                  referrerPolicy="no-referrer"
                  className="ps-avatar-img"
                />
              ) : (
                <div className="ps-avatar-big">
                  {getInitials(formData.Nama)}
                </div>
              )}
            </div>
            <div className="ps-profile-info">
              <h2>{formData.Nama || '—'}</h2>
              <div className="ps-info-row">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <span>{formData.info_kelas || '—'}</span>
              </div>
              <div className="ps-info-row">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                <span>{formData.sekolah || '—'}</span>
              </div>
              <div className="ps-info-row">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                <span>{formData.tahun_ajaran ? `Tahun Ajaran ${formData.tahun_ajaran}` : '—'}</span>
              </div>
            </div>
          </div>

          {/* Form Data Diri */}
          <div className="ps-form-card">
            <div className="ps-form-label">DATA DIRI</div>

            <div className="ps-form-grid">
              <div className="ps-field">
                <label>Nama Lengkap</label>
                <input
                  type="text"
                  name="Nama"
                  value={formData.Nama}
                  onChange={handleChange}
                  placeholder="Masukkan nama lengkap"
                />
              </div>

              <div className="ps-field">
                <label>Nomor Induk Siswa</label>
                <input
                  type="text"
                  name="nis"
                  value={formData.nis}
                  onChange={handleChange}
                  placeholder="Masukkan NIS"
                />
              </div>

              <div className="ps-field">
                <label>Kelas</label>
                <input
                  type="text"
                  name="info_kelas"
                  value={formData.info_kelas}
                  onChange={handleChange}
                  placeholder="Contoh: 9C"
                />
              </div>

              <div className="ps-field">
                <label>Sekolah</label>
                <input
                  type="text"
                  name="sekolah"
                  value={formData.sekolah}
                  onChange={handleChange}
                  placeholder="Masukkan nama sekolah"
                />
              </div>

              <div className="ps-field">
                <label>Email</label>
                <input
                  type="text"
                  name="email"
                  value={formData.email}
                  disabled
                  className="ps-input-disabled"
                />
              </div>

              <div className="ps-field">
                <label>Tahun Ajaran</label>
                <input
                  type="text"
                  name="tahun_ajaran"
                  value={formData.tahun_ajaran}
                  onChange={handleChange}
                  placeholder="Contoh: 2026/2027"
                />
              </div>
            </div>

            {/* Tombol Simpan */}
            <div className="ps-form-actions">
              {successMsg && (
                <span className="ps-success-msg">✓ {successMsg}</span>
              )}
              <button
                className="ps-btn-save"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>

        </main>
      </div>{/* end ps-body */}
    </div>
  );
};

export default ProfilSiswa;