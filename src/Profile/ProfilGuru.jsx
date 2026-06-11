import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../FirebaseConfig';
import './ProfilGuru.css';

const ProfileGuru = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [formData, setFormData] = useState({
    Nama:    '',
    nip:     '',
    email:   '',
    Role:    '',
    sekolah: '',
  });

  const [roleJenis, setRoleJenis]     = useState('Tetap');
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [successMsg, setSuccessMsg]   = useState('');

  // ── Ambil data dari Firestore ──────────────────────
  useEffect(() => {
    const fetchData = async () => {
      if (!user?.email) return;
      const userRef  = doc(db, 'users', user.email);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        setFormData({
          Nama:    data.Nama    || '',
          nip:     data.nip     || '',
          email:   data.email   || user.email,
          Role:    data.Role    || '',
          sekolah: data.sekolah || '',
        });
        if (data.Role && data.Role.includes('Honorer')) {
          setRoleJenis('Honorer');
        } else {
          setRoleJenis('Tetap');
        }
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
        Nama:    formData.Nama,
        nip:     formData.nip,
        sekolah: formData.sekolah,
        Role:    `Guru ${roleJenis}`,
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

  if (loading) return <div className="pg-loading">Memuat data...</div>;

  return (
    <div className="pg-container">

      {/* ── TOP NAVBAR ──────────────────────────── */}
      <div className="pg-topbar">
        <div className="pg-topbar-brand">
          {/* Burger button — hanya tampil di mobile lewat CSS */}
          <button
            className={`pg-burger-btn${sidebarOpen ? ' is-open' : ''}`}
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
        <div className="pg-topbar-center">
          <span className="pg-topbar-title">Profile</span>
        </div>
        <div className="pg-topbar-right">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={formData.Nama || 'Guru'}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="pg-topbar-avatar">
              {getInitials(formData.Nama)}
            </div>
          )}
          <div className="pg-topbar-info">
            <span className="pg-topbar-name">{formData.Nama || 'Guru'}</span>
            <span className="pg-topbar-nip">{formData.nip || user?.email}</span>
          </div>
        </div>
      </div>

      {/* ── BODY ────────────────────────────────── */}
      <div className="pg-body">

        {/* Overlay gelap saat drawer terbuka */}
        {sidebarOpen && (
          <div
            className="pg-sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── SIDEBAR / DRAWER ────────────────────── */}
        <aside className={`pg-sidebar${sidebarOpen ? ' is-open' : ''}`}>
          <nav className="pg-nav">
            <ul>
              <li onClick={() => handleNav('/dashboard-guru')}>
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
              <li onClick={() => handleNav('/tugas')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="16" y1="13" x2="8" y2="13"/>
                  <line x1="16" y1="17" x2="8" y2="17"/>
                  <polyline points="10 9 9 9 8 9"/>
                </svg>
                Daftar Tugas
              </li>
              <li onClick={() => handleNav('/jadwal')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                  <line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/>
                  <line x1="3" y1="10" x2="21" y2="10"/>
                  <circle cx="12" cy="16" r="1"/>
                </svg>
                Jadwal
              </li>
              <li onClick={() => handleNav('/kelas')}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 21h18"/>
                  <rect x="6" y="3" width="12" height="18" rx="1"/>
                  <circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/>
                </svg>
                Kelas
              </li>
            </ul>
          </nav>

          <div className="pg-sidebar-footer">
            <button className="pg-btn-logout" onClick={handleLogout}>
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
        <main className="pg-main">

          {/* Card Avatar + Info */}
          <div className="pg-profile-card">
            <div className="pg-avatar-wrap">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={formData.Nama}
                  referrerPolicy="no-referrer"
                  className="pg-avatar-img"
                />
              ) : (
                <div className="pg-avatar-big">
                  {getInitials(formData.Nama)}
                </div>
              )}
            </div>
            <div className="pg-profile-info">
              <h2>{formData.Nama || '—'}</h2>
              <div className="pg-info-row">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <span>Guru {roleJenis}</span>
              </div>
              <div className="pg-info-row">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                <span>{formData.sekolah || '—'}</span>
              </div>
              <div className="pg-info-row">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                <span>{formData.email || '—'}</span>
              </div>
            </div>
          </div>

          {/* Form Data Diri */}
          <div className="pg-form-card">
            <div className="pg-form-label">DATA DIRI</div>

            <div className="pg-form-grid">
              <div className="pg-field">
                <label>Nama Lengkap</label>
                <input
                  type="text"
                  name="Nama"
                  value={formData.Nama}
                  onChange={handleChange}
                  placeholder="Masukkan nama lengkap"
                />
              </div>

              <div className="pg-field">
                <label>Nomor Induk Pegawai</label>
                <input
                  type="text"
                  name="nip"
                  value={formData.nip}
                  onChange={handleChange}
                  placeholder="Masukkan NIP"
                />
              </div>

              <div className="pg-field">
                <label>Email</label>
                <input
                  type="text"
                  name="email"
                  value={formData.email}
                  disabled
                  className="pg-input-disabled"
                />
              </div>

              <div className="pg-field">
                <label>Status</label>
                <div className="pg-role-wrap">
                  <span className="pg-role-fixed">Guru</span>
                  <select
                    value={roleJenis}
                    onChange={(e) => setRoleJenis(e.target.value)}
                    className="pg-role-select"
                  >
                    <option value="Tetap">Tetap</option>
                    <option value="Honorer">Honorer</option>
                  </select>
                </div>
              </div>

              <div className="pg-field pg-field-full">
                <label>Sekolah</label>
                <input
                  type="text"
                  name="sekolah"
                  value={formData.sekolah}
                  onChange={handleChange}
                  placeholder="Masukkan nama sekolah"
                />
              </div>
            </div>

            {/* Tombol Simpan */}
            <div className="pg-form-actions">
              {successMsg && (
                <span className="pg-success-msg">✓ {successMsg}</span>
              )}
              <button
                className="pg-btn-save"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>

        </main>
      </div>{/* end pg-body */}
    </div>
  );
};

export default ProfileGuru;