import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  doc, getDoc, collection, getDocs,
  addDoc, updateDoc, deleteDoc, query, where, Timestamp
} from "firebase/firestore";
import { db } from "../FirebaseConfig";
import { useAuth } from "../App";
import "./TugasGuru.css";

// ─── ICONS ───────────────────────────────────────────────────────
const IconHome     = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>;
const IconUser     = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
const IconTask     = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>;
const IconCalendar = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="1"/></svg>;
const IconClass    = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18"/><rect x="6" y="3" width="12" height="18" rx="1"/><circle cx="15" cy="12" r="1" fill="currentColor" stroke="none"/></svg>;
const IconLogout   = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>;
const IconSearch   = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>;
const IconChevron  = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>;
const IconEdit     = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
const IconTrash    = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>;
const IconProgress = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>;
const IconPlus     = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>;

// ─── HELPER ──────────────────────────────────────────────────────
function formatDeadline(deadlineVal) {
  if (!deadlineVal) return { label: "—", urgent: false, expired: false };
  const d = deadlineVal?.toDate ? deadlineVal.toDate() : new Date(deadlineVal);
  const todayStart  = new Date(); todayStart.setHours(0,0,0,0);
  const tomorrowEnd = new Date(todayStart.getTime() + 2 * 86400000);
  const label = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) +
    ", " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const expired = d < todayStart;
  const urgent  = !expired && d < tomorrowEnd;
  return { label, urgent, expired };
}

function autoStatus(deadlineVal) {
  if (!deadlineVal) return "Aktif";
  const d = deadlineVal?.toDate ? deadlineVal.toDate() : new Date(deadlineVal);
  const todayStart = new Date(); todayStart.setHours(0,0,0,0);
  return d >= todayStart ? "Aktif" : "Selesai";
}

function initials(name = "") {
  return name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase() || "G";
}

const STATUS_LIST = ["Aktif", "Selesai", "Draft"];

// ─── MAIN ────────────────────────────────────────────────────────
export default function TugasGuru() {
  const { user, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [profile, setProfile]     = useState({ Nama: "", nip: "" });
  const [kelasList, setKelasList] = useState([]);
  const [tugasList, setTugasList] = useState([]);
  const [loading, setLoading]     = useState(true);

  const [search, setSearch]             = useState("");
  const [filterMapel, setFilterMapel]   = useState("");
  const [filterKelas, setFilterKelas]   = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const [formMode, setFormMode] = useState("add");
  const [editId, setEditId]     = useState(null);
  const [formData, setFormData] = useState({
    judul_tugas: "", mata_pelajaran: "", kelas_id: "",
    target_kelas: "", token_kelas: "", deadline: "", deskripsi: ""
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving]       = useState(false);
  const [progressTugas, setProgressTugas] = useState(null);

  // Load profile
  useEffect(() => {
    if (!user?.email) return;
    (async () => {
      const snap = await getDoc(doc(db, "users", user.email));
      if (snap.exists()) {
        const d = snap.data();
        setProfile({ Nama: d.Nama || user.displayName || "", nip: d.nip || "" });
      }
    })();
  }, [user]);

  // Load kelas milik guru
  const loadKelas = async () => {
    if (!user?.email) return;
    const q    = query(collection(db, "kelas"), where("guruId", "==", user.email));
    const snap = await getDocs(q);
    setKelasList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  // Load tugas milik guru
  const loadTugas = async () => {
    if (!user?.email) return;
    setLoading(true);
    try {
      const q    = query(collection(db, "Tugas"), where("guru_email", "==", user.email));
      const snap = await getDocs(q);
      setTugasList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { loadKelas(); loadTugas(); }, [user]);

  // Stats
  const totalTugas       = tugasList.length;
  const totalPengumpulan = tugasList.reduce((s, t) => s + (t.pengumpulan_count || 0), 0);
  const totalKapasitas   = tugasList.reduce((s, t) => s + (t.kapasitas || 0), 0);
  const rataRata         = totalKapasitas ? Math.round((totalPengumpulan / totalKapasitas) * 100) : 0;

  // Filter
  const filtered = tugasList.filter(t => {
    if (search && !t.judul_tugas?.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterMapel  && t.mata_pelajaran !== filterMapel)  return false;
    if (filterKelas  && t.target_kelas   !== filterKelas)  return false;
    if (filterStatus && autoStatus(t.deadline) !== filterStatus) return false;
    return true;
  });

  const uniqueMapel = [...new Set(tugasList.map(t => t.mata_pelajaran).filter(Boolean))];
  const uniqueKelas = [...new Set(tugasList.map(t => t.target_kelas).filter(Boolean))];

  // Form
  const handleKelasChange = (kelasId) => {
    const found = kelasList.find(k => k.id === kelasId);
    setFormData(prev => ({
      ...prev,
      kelas_id:       kelasId,
      target_kelas:   found?.namaKelas || "",
      mata_pelajaran: found?.mapel || found?.namaKelas || "",
      token_kelas:    found?.token || "",
    }));
  };

  const handleFormChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async () => {
    if (!formData.judul_tugas.trim()) { setFormError("Judul tugas wajib diisi."); return; }
    if (!formData.kelas_id)           { setFormError("Pilih kelas terlebih dahulu."); return; }
    if (!formData.deadline)           { setFormError("Pilih deadline."); return; }
    setSaving(true); setFormError("");
    try {
      const deadlineTs = Timestamp.fromDate(new Date(formData.deadline));
      const data = {
        judul_tugas:    formData.judul_tugas.trim(),
        mata_pelajaran: formData.mata_pelajaran,
        kelas_id:       formData.kelas_id,
        target_kelas:   formData.target_kelas,
        token_kelas:    formData.token_kelas,
        deadline:       deadlineTs,
        deskripsi:      formData.deskripsi,
        status:         autoStatus(deadlineTs),
        guru_email:     user.email,
        guru_nama:      user.displayName || profile.Nama || "",
        updated_at:     Timestamp.now(),
      };
      if (formMode === "edit" && editId) {
        await updateDoc(doc(db, "Tugas", editId), data);
      } else {
        const kelas = kelasList.find(k => k.id === formData.kelas_id);
        await addDoc(collection(db, "Tugas"), {
          ...data,
          pengumpulan_count: 0,
          kapasitas:         kelas?.jumlahSiswa || 0,
          created_at:        Timestamp.now(),
        });
      }
      resetForm(); await loadTugas();
    } catch (e) { setFormError("Gagal menyimpan: " + e.message); }
    setSaving(false);
  };

  const handleEdit = (t) => {
    const deadlineStr = t.deadline?.toDate ? t.deadline.toDate().toISOString().slice(0, 16) : t.deadline || "";
    setFormMode("edit"); setEditId(t.id);
    setFormData({
      judul_tugas:    t.judul_tugas    || "",
      mata_pelajaran: t.mata_pelajaran || "",
      kelas_id:       t.kelas_id       || "",
      target_kelas:   t.target_kelas   || "",
      token_kelas:    t.token_kelas    || "",
      deadline:       deadlineStr,
      deskripsi:      t.deskripsi      || "",
    });
    document.getElementById("tugas-form")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Hapus tugas ini?")) return;
    await deleteDoc(doc(db, "Tugas", id));
    await loadTugas();
  };

  const resetForm = () => {
    setFormMode("add"); setEditId(null);
    setFormData({ judul_tugas: "", mata_pelajaran: "", kelas_id: "", target_kelas: "", token_kelas: "", deadline: "", deskripsi: "" });
    setFormError("");
  };

  const handleLogout = async () => { setSidebarOpen(false); await logout(); navigate("/", { replace: true }); };

  // Nav items — sama persis dengan DashGuru
  const navItems = [
    { label: "Beranda",      path: "/dashboard-guru", icon: <IconHome /> },
    { label: "Profile",      path: "/profile",        icon: <IconUser /> },
    { label: "Daftar Tugas", path: "/tugas",          icon: <IconTask /> },
    { label: "Jadwal",       path: "/jadwal",         icon: <IconCalendar /> },
    { label: "Kelas",        path: "/kelas",          icon: <IconClass /> },
  ];

  // Navigasi + tutup drawer
  const handleNav = (path) => { setSidebarOpen(false); navigate(path); };

  return (
    <div className="tg-shell">

      {/* TOP NAVBAR — struktur identik DashGuru */}
      <div className="tg-topbar">
        <div className="tg-topbar-brand">
          <button
            className={`tg-burger-btn${sidebarOpen ? " is-open" : ""}`}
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
        <div className="tg-topbar-center">
          <span className="tg-page-title">Daftar Tugas</span>
        </div>
        <div className="tg-topbar-right">
          {user?.photoURL ? (
            <img src={user.photoURL} alt={profile.Nama} referrerPolicy="no-referrer" />
          ) : (
            <div className="tg-avatar">{initials(profile.Nama || user?.displayName)}</div>
          )}
          <div className="tg-userinfo">
            <span className="tg-username">{profile.Nama || user?.displayName || "—"}</span>
            <span className="tg-userrole">{profile.nip || user?.email}</span>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="tg-body">

        {/* Overlay gelap saat drawer terbuka */}
        {sidebarOpen && (
          <div
            className="tg-sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* SIDEBAR */}
        <aside className={`tg-sidebar${sidebarOpen ? " is-open" : ""}`}>
          <nav className="tg-nav">
            <ul className="tg-nav-list">
              {navItems.map(item => (
                <li
                  key={item.path}
                  className={`tg-nav-item${location.pathname === item.path ? " active" : ""}`}
                  onClick={() => handleNav(item.path)}
                >
                  <span className="tg-nav-icon">{item.icon}</span>
                  {item.label}
                </li>
              ))}
            </ul>
          </nav>
          <div className="tg-sidebar-footer">
            <button className="tg-btn-logout" onClick={handleLogout}>
              <span className="tg-nav-icon"><IconLogout /></span>
              Keluar
            </button>
          </div>
        </aside>

        {/* MAIN */}
        <main className="tg-main">
          <div className="tg-content">

            {/* Section header */}
            <div className="tg-section-header">
              <div>
                <h2 className="tg-section-title">Kelola Semua Tugas Untuk Semua Kelas</h2>
                <p className="tg-section-sub"></p>
              </div>
            </div>

            {/* Stats */}
            <div className="tg-stats">
              <div className="tg-stat tg-stat--blue">
                <div className="tg-stat-value">{totalTugas}</div>
                <div className="tg-stat-label">Total tugas</div>
              </div>
              <div className="tg-stat tg-stat--orange">
                <div className="tg-stat-value">{totalPengumpulan}</div>
                <div className="tg-stat-label">Total Pengumpulan</div>
              </div>
              <div className="tg-stat tg-stat--green">
                <div className="tg-stat-value">{rataRata}%</div>
                <div className="tg-stat-label">Rata-rata pengumpulan</div>
              </div>
            </div>

            {/* Filters */}
            <div className="tg-filters">
              <div className="tg-search-wrap">
                <IconSearch />
                <input className="tg-search" placeholder="Cari tugas..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div className="tg-select-wrap">
                <select className="tg-select" value={filterMapel} onChange={e => setFilterMapel(e.target.value)}>
                  <option value="">Semua Pelajaran</option>
                  {uniqueMapel.map(m => <option key={m}>{m}</option>)}
                </select>
                <IconChevron />
              </div>
              <div className="tg-select-wrap">
                <select className="tg-select" value={filterKelas} onChange={e => setFilterKelas(e.target.value)}>
                  <option value="">Semua Kelas</option>
                  {uniqueKelas.map(k => <option key={k}>{k}</option>)}
                </select>
                <IconChevron />
              </div>
              <div className="tg-select-wrap">
                <select className="tg-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
                  <option value="">Semua Status</option>
                  {STATUS_LIST.map(s => <option key={s}>{s}</option>)}
                </select>
                <IconChevron />
              </div>
            </div>

            {/* Table */}
            <div className="tg-table-card">
              <table className="tg-table">
                <thead>
                  <tr>
                    <th>Judul Tugas</th>
                    <th>Mata Pelajaran</th>
                    <th>Kelas</th>
                    <th>Deadline</th>
                    <th>Pengumpulan</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="7" className="tg-empty">Memuat data...</td></tr>
                  ) : filtered.length === 0 ? (
                    <tr><td colSpan="7" className="tg-empty">Belum ada tugas.</td></tr>
                  ) : filtered.map(t => {
                    const dl     = formatDeadline(t.deadline);
                    const status = autoStatus(t.deadline);
                    return (
                      <tr key={t.id}>
                        <td className="tg-td-judul">{t.judul_tugas}</td>
                        <td className="tg-td-mapel">{t.mata_pelajaran}</td>
                        <td><span className="tg-badge-kelas">{t.target_kelas}</span></td>
                        <td className={`tg-td-deadline${dl.urgent ? " urgent" : ""}${dl.expired ? " expired" : ""}`}>{dl.label}</td>
                        <td style={{ color: '#9A9A9A' }}>{t.pengumpulan_count ?? 0}/{t.kapasitas ?? 0}</td>
                        <td><span className={`tg-badge-status ${status.toLowerCase()}`}>{status}</span></td>
                        <td className="tg-td-aksi">
                          <button className="tg-btn-aksi edit" onClick={() => handleEdit(t)}><IconEdit /> Edit</button>
                          <button className="tg-btn-aksi progress" onClick={() => setProgressTugas(t)}><IconProgress /> Progress</button>
                          <button className="tg-btn-aksi delete" onClick={() => handleDelete(t.id)}><IconTrash /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Form */}
            <div className="tg-form-card" id="tugas-form">
              <div className="tg-form-header">
                <span className="tg-form-icon"><IconPlus /></span>
                <span>{formMode === "edit" ? "Edit Tugas" : "Tambah atau Edit Tugas"}</span>
              </div>
              <div className="tg-form-grid">
                <div className="tg-field">
                  <label className="tg-label">JUDUL TUGAS</label>
                  <input className="tg-input" name="judul_tugas" placeholder="Contoh: Latihan Soal Bab 4" value={formData.judul_tugas} onChange={handleFormChange} />
                </div>
                <div className="tg-field">
                  <label className="tg-label">MATA PELAJARAN</label>
                  <input className="tg-input" name="mata_pelajaran" value={formData.mata_pelajaran} placeholder="Otomatis dari kelas" readOnly style={{ opacity: 0.6, cursor: "not-allowed" }} />
                </div>
                <div className="tg-field">
                  <label className="tg-label">TARGET KELAS</label>
                  <div className="tg-select-wrap">
                    <select className="tg-select tg-input" name="kelas_id" value={formData.kelas_id} onChange={e => handleKelasChange(e.target.value)}>
                      <option value="">Pilih Kelas ▾</option>
                      {kelasList.map(k => <option key={k.id} value={k.id}>{k.namaKelas}</option>)}
                    </select>
                  </div>
                </div>
                <div className="tg-field">
                  <label className="tg-label">DEADLINE</label>
                  <input className="tg-input" name="deadline" type="datetime-local" value={formData.deadline} onChange={handleFormChange} />
                </div>
                <div className="tg-field tg-field--full">
                  <label className="tg-label">DESKRIPSI TUGAS</label>
                  <textarea className="tg-input tg-textarea" name="deskripsi" placeholder="Tuliskan instruksi tugas..." value={formData.deskripsi} onChange={handleFormChange} />
                </div>
              </div>
              {formError && <div className="tg-form-error">{formError}</div>}
              <div className="tg-form-actions">
                <button className="tg-btn tg-btn--primary" onClick={handleSubmit} disabled={saving}>
                  {saving ? "Menyimpan..." : formMode === "edit" ? "Simpan Perubahan" : "Simpan Tugas"}
                </button>
                {formMode === "edit" && (
                  <button className="tg-btn tg-btn--secondary" onClick={resetForm}>Batal</button>
                )}
              </div>
            </div>

          </div>
        </main>
      </div>

      {/* Progress Modal */}
      {progressTugas && (
        <div className="tg-modal-overlay" onClick={() => setProgressTugas(null)}>
          <div className="tg-modal tg-modal-progress" onClick={e => e.stopPropagation()}>
            <div className="tg-modal-header">
              <h3>Progress: {progressTugas.judul_tugas}</h3>
              <button className="tg-modal-close" onClick={() => setProgressTugas(null)}>✕</button>
            </div>
            <div className="tg-modal-body">
              <div className="tg-progress-info">
                <span>{progressTugas.pengumpulan_count ?? 0} / {progressTugas.kapasitas ?? 0} siswa mengumpulkan</span>
                <span className="tg-progress-pct">
                  {progressTugas.kapasitas ? Math.round(((progressTugas.pengumpulan_count ?? 0) / progressTugas.kapasitas) * 100) : 0}%
                </span>
              </div>
              <div className="tg-progress-bar-bg">
                <div className="tg-progress-bar-fill" style={{ width: `${progressTugas.kapasitas ? Math.round(((progressTugas.pengumpulan_count ?? 0) / progressTugas.kapasitas) * 100) : 0}%` }} />
              </div>
              <div className="tg-progress-meta">
                <span>Kelas: <strong>{progressTugas.target_kelas}</strong></span>
                <span>Mapel: <strong>{progressTugas.mata_pelajaran}</strong></span>
                <span>Status: <strong>{autoStatus(progressTugas.deadline)}</strong></span>
              </div>

              {/* Daftar siswa yang sudah mengumpulkan */}
              <div className="tg-siswa-list-wrap">
                <div className="tg-siswa-list-label">
                  Siswa yang sudah mengumpulkan
                  <span className="tg-siswa-count">{(progressTugas.pengumpulan || []).filter(p => p.status === 'selesai').length}</span>
                </div>
                {(progressTugas.pengumpulan || []).filter(p => p.status === 'selesai').length === 0 ? (
                  <div className="tg-siswa-empty">Belum ada siswa yang mengumpulkan.</div>
                ) : (
                  <div className="tg-siswa-list">
                    {(progressTugas.pengumpulan || [])
                      .filter(p => p.status === 'selesai')
                      .map((p, i) => {
                        const submittedAt = p.submittedAt?.toDate
                          ? p.submittedAt.toDate().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) +
                            ', ' + p.submittedAt.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                          : '—';
                        return (
                          <div key={i} className="tg-siswa-item">
                            <div className="tg-siswa-avatar">
                              {(p.siswaNama || p.siswaEmail || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                            </div>
                            <div className="tg-siswa-info">
                              <span className="tg-siswa-nama">{p.siswaNama || p.siswaEmail}</span>
                              <span className="tg-siswa-waktu">Dikumpulkan: {submittedAt}</span>
                            </div>
                            <span className="tg-siswa-badge">✓ Selesai</span>
                          </div>
                        );
                      })
                    }
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}