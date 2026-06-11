import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  doc, getDoc, collection, getDocs,
  updateDoc, arrayUnion, query, where, Timestamp
} from "firebase/firestore";
import { db } from "../FirebaseConfig";
import { useAuth } from "../App";
import "./TugasSiswa.css";

// ─── ICONS ───────────────────────────────────────────────────────
const IconHome     = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg>;
const IconUser     = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
const IconTask     = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>;
const IconCalendar = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="12" cy="16" r="1"/></svg>;
const IconClass    = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>;
const IconLogout   = () => <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>;

// ─── HELPER ──────────────────────────────────────────────────────
function getDeadlineInfo(deadlineVal) {
  if (!deadlineVal) return { label: "—", isUrgent: false, isBesok: false, isExpired: false };
  const d = deadlineVal?.toDate ? deadlineVal.toDate() : new Date(deadlineVal);
  const now = new Date();
  const diffMs = d - now;
  const diffHours = diffMs / (1000 * 60 * 60);

  const jam = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const tgl = d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  const isExpired = diffMs < 0;
  // Mendesak: sisa waktu kurang dari 24 jam dan belum expired
  const isUrgent  = !isExpired && diffHours < 24;
  const isBesok   = !isExpired && !isUrgent && diffHours < 48;

  let label = `${tgl}, ${jam}`;
  if (!isExpired && diffHours < 24) {
    const h = Math.floor(diffHours);
    const m = Math.floor((diffHours - h) * 60);
    label = h > 0 ? `Hari Ini, ${jam} (${h}j ${m}m lagi)` : `Hari Ini, ${jam} (${m}m lagi)`;
  } else if (isBesok) {
    label = `Besok, ${jam}`;
  }

  return { label, isUrgent, isBesok, isExpired, raw: d };
}

function initials(name = "") {
  return name.split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase() || "S";
}

// Progress circle SVG
function ProgressCircle({ pct, color = "#E53935", size = 60 }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#2A2A2A" strokeWidth="5"/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="5"
        strokeDasharray={circ} strokeDashoffset={offset}
        strokeLinecap="round" transform={`rotate(-90 ${size/2} ${size/2})`}
      />
      <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle"
        fontSize="12" fontWeight="700" fill="#F5F5F5">
        {pct}%
      </text>
    </svg>
  );
}

// ─── MAIN ────────────────────────────────────────────────────────
export default function TugasSiswa() {
  const { user, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  // State drawer burger
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [profile, setProfile]       = useState({ Nama: "", info_kelas: "", nis: "" });
  const [tugasList, setTugasList]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [filter, setFilter]         = useState("Semua");
  const [detailTugas, setDetailTugas] = useState(null);
  const [marking, setMarking]       = useState(null);

  // Load profile
  useEffect(() => {
    if (!user?.email) return;
    (async () => {
      const snap = await getDoc(doc(db, "users", user.email));
      if (snap.exists()) {
        const d = snap.data();
        setProfile({ Nama: d.Nama || user.displayName || "", info_kelas: d.info_kelas || "", nis: d.nis || "" });
      }
    })();
  }, [user]);

  // Load tugas berdasarkan token kelas siswa
  const loadTugas = async () => {
    if (!user?.email) return;
    setLoading(true);
    try {
      const userSnap = await getDoc(doc(db, "users", user.email));
      if (!userSnap.exists()) { setLoading(false); return; }
      const tokenList = userSnap.data().token_kelas || [];
      if (tokenList.length === 0) { setTugasList([]); setLoading(false); return; }
      const q    = query(collection(db, "Tugas"), where("token_kelas", "in", tokenList));
      const snap = await getDocs(q);
      setTugasList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { loadTugas(); }, [user]);

  // Cek apakah siswa sudah mengumpulkan
  const sudahKumpul = (tugas) => {
    const arr = tugas.pengumpulan || [];
    return arr.some(p => p.siswaEmail === user?.email && p.status === "selesai");
  };

  // Tandai selesai
  const handleTandaiSelesai = async (tugas) => {
    if (sudahKumpul(tugas)) return;
    setMarking(tugas.id);
    try {
      const tugasRef = doc(db, "Tugas", tugas.id);
      await updateDoc(tugasRef, {
        pengumpulan: arrayUnion({
          siswaEmail:  user.email,
          siswaNama:   profile.Nama || user.displayName || "",
          submittedAt: Timestamp.now(),
          status:      "selesai",
        }),
        pengumpulan_count: (tugas.pengumpulan_count || 0) + 1,
      });
      await loadTugas();
      if (detailTugas?.id === tugas.id) {
        const updated = await getDoc(doc(db, "Tugas", tugas.id));
        setDetailTugas({ id: updated.id, ...updated.data() });
      }
    } catch (e) { console.error(e); }
    setMarking(null);
  };

  // Batalkan selesai
  const handleBatalkan = async (tugas) => {
    if (!sudahKumpul(tugas)) return;
    setMarking(tugas.id);
    try {
      const tugasRef = doc(db, "Tugas", tugas.id);
      const snap = await getDoc(tugasRef);
      if (!snap.exists()) { setMarking(null); return; }
      const data = snap.data();
      const pengumpulanBaru = (data.pengumpulan || []).filter(p => p.siswaEmail !== user?.email);
      await updateDoc(tugasRef, {
        pengumpulan: pengumpulanBaru,
        pengumpulan_count: Math.max(0, (data.pengumpulan_count || 1) - 1),
      });
      await loadTugas();
      if (detailTugas?.id === tugas.id) {
        const updated = await getDoc(doc(db, "Tugas", tugas.id));
        setDetailTugas({ id: updated.id, ...updated.data() });
      }
    } catch (e) { console.error(e); }
    setMarking(null);
  };
  const tugasFiltered = tugasList.filter(t => {
    const dl      = getDeadlineInfo(t.deadline);
    const selesai = sudahKumpul(t);
    if (filter === "Mendesak")     return dl.isUrgent && !selesai;
    if (filter === "Belum Tuntas") return !selesai;
    if (filter === "Selesai")      return selesai;
    return true;
  }).sort((a, b) => {
    // Tugas selesai selalu di bawah
    const aSelesai = sudahKumpul(a) ? 1 : 0;
    const bSelesai = sudahKumpul(b) ? 1 : 0;
    return aSelesai - bSelesai;
  });

  const urgentList   = tugasFiltered.filter(t => getDeadlineInfo(t.deadline).isUrgent && !sudahKumpul(t));
  const upcomingList = tugasFiltered.filter(t => !getDeadlineInfo(t.deadline).isUrgent || sudahKumpul(t));

  // Stats
  const mendesak = tugasList.filter(t => getDeadlineInfo(t.deadline).isUrgent && !sudahKumpul(t)).length;
  const selesai  = tugasList.filter(t => sudahKumpul(t)).length;
  const progres  = tugasList.length > 0 ? Math.round((selesai / tugasList.length) * 100) : 0;

  const handleLogout = async () => { setSidebarOpen(false); await logout(); navigate("/", { replace: true }); };

  const navItems = [
    { label: "Beranda",      path: "/dashboard-siswa", icon: <IconHome /> },
    { label: "Profile",      path: "/profile-siswa",   icon: <IconUser /> },
    { label: "Daftar Tugas", path: "/tugas-siswa",     icon: <IconTask /> },
    { label: "Jadwal",       path: "/jadwal-siswa",    icon: <IconCalendar /> },
    { label: "Kelas",        path: "/kelas-siswa",     icon: <IconClass /> },
  ];

  const cardColors = ["#1565C0","#6A1B9A","#BF360C","#1B5E20","#006064"];
  const getIconBg  = (mapel = "x") => cardColors[Math.abs([...mapel].reduce((a,c)=>a+c.charCodeAt(0),0)) % cardColors.length];
  const circleColor = (t) => sudahKumpul(t) ? "#66BB6A" : getDeadlineInfo(t.deadline).isUrgent ? "#E53935" : getDeadlineInfo(t.deadline).isBesok ? "#E07B2A" : "#888";
  const circlePercent = (t) => sudahKumpul(t) ? 100 : 0;

  // Navigasi + tutup drawer
  const handleNav = (path) => { setSidebarOpen(false); navigate(path); };

  return (
    <div className="ts-shell">

      {/* TOPBAR */}
      <div className="ts-topbar">
        <div className="ts-topbar-brand">
          <button
            className={`ts-burger-btn${sidebarOpen ? " is-open" : ""}`}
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
        <div className="ts-topbar-center"><span className="ts-page-title">Daftar Tugas</span></div>
        <div className="ts-topbar-right">
          {user?.photoURL ? (
            <img src={user.photoURL} alt={profile.Nama} referrerPolicy="no-referrer" />
          ) : (
            <div className="ts-avatar">{initials(profile.Nama || user?.displayName)}</div>
          )}
          <div className="ts-userinfo">
            <span className="ts-username">{profile.Nama || user?.displayName || "—"}</span>
            <span className="ts-userrole">{profile.nis || user?.email}</span>
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="ts-body">

        {/* Overlay gelap saat drawer terbuka */}
        {sidebarOpen && (
          <div
            className="ts-sidebar-overlay"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* SIDEBAR */}
        <aside className={`ts-sidebar${sidebarOpen ? " is-open" : ""}`}>
          <nav className="ts-nav">
            <ul className="ts-nav-list">
              {navItems.map(item => (
                <li key={item.path}
                  className={`ts-nav-item${location.pathname === item.path ? " active" : ""}`}
                  onClick={() => handleNav(item.path)}>
                  <span className="ts-nav-icon">{item.icon}</span>
                  {item.label}
                </li>
              ))}
            </ul>
          </nav>
          <div className="ts-sidebar-footer">
            <button className="ts-btn-logout" onClick={handleLogout}>
              <span className="ts-nav-icon"><IconLogout /></span>
              Keluar
            </button>
          </div>
        </aside>

        {/* MAIN */}
        <main className="ts-main">
          <div className="ts-content">

            {/* Section header */}
            <div style={{ textAlign: "left" }}>
              <h2 className="ts-section-title">Tugas Saya</h2>
              <p className="ts-section-sub">{profile.info_kelas || "—"} · {tugasList.length} tugas aktif, {mendesak} mendesak</p>
            </div>

            {/* Stats */}
            <div className="ts-stats">
              <div className="ts-stat ts-stat--red">
                <div className="ts-stat-value">{mendesak}</div>
                <div className="ts-stat-label">MENDESAK</div>
              </div>
              <div className="ts-stat ts-stat--green">
                <div className="ts-stat-value">{selesai}</div>
                <div className="ts-stat-label">SELESAI</div>
              </div>
              <div className="ts-stat ts-stat--blue">
                <div className="ts-stat-value">{progres}%</div>
                <div className="ts-stat-label">PROGRES</div>
              </div>
            </div>

            {/* Filter chips */}
            <div className="ts-filter-chips">
              {["Semua","Mendesak","Belum Tuntas","Selesai"].map(f => (
                <button key={f} className={`ts-chip${filter === f ? " active" : ""}`} onClick={() => setFilter(f)}>{f}</button>
              ))}
            </div>

            {loading ? (
              <div className="ts-empty">Memuat tugas...</div>
            ) : tugasList.length === 0 ? (
              <div className="ts-empty">Belum ada tugas. Bergabung ke kelas terlebih dahulu di menu <strong>Kelas</strong>.</div>
            ) : (
              <>
                {urgentList.length > 0 && (
                  <>
                    <div className="ts-group-label">URGENT – KURANG DARI 24 JAM</div>
                    {urgentList.map(t => (
                      <TugasCard key={t.id} tugas={t} sudahKumpul={sudahKumpul(t)}
                        onDetail={setDetailTugas} onSelesai={handleTandaiSelesai} onBatalkan={handleBatalkan}
                        marking={marking} iconBg={getIconBg(t.mata_pelajaran)}
                        circleColor={circleColor(t)} circlePercent={circlePercent(t)} />
                    ))}
                  </>
                )}
                {upcomingList.length > 0 && (
                  <>
                    <div className="ts-group-label">UPCOMING</div>
                    {upcomingList.map(t => (
                      <TugasCard key={t.id} tugas={t} sudahKumpul={sudahKumpul(t)}
                        onDetail={setDetailTugas} onSelesai={handleTandaiSelesai} onBatalkan={handleBatalkan}
                        marking={marking} iconBg={getIconBg(t.mata_pelajaran)}
                        circleColor={circleColor(t)} circlePercent={circlePercent(t)} />
                    ))}
                  </>
                )}
              </>
            )}

          </div>
        </main>
      </div>

      {/* DETAIL MODAL */}
      {detailTugas && (
        <div className="ts-modal-overlay" onClick={() => setDetailTugas(null)}>
          <div className="ts-modal" onClick={e => e.stopPropagation()}>
            <div className="ts-modal-header">
              <h3>{detailTugas.judul_tugas}</h3>
              <button className="ts-modal-close" onClick={() => setDetailTugas(null)}>✕</button>
            </div>
            <div className="ts-modal-body">
              <div className="ts-detail-grid">
                <div className="ts-detail-row">
                  <span className="ts-detail-label">Mata Pelajaran</span>
                  <span className="ts-detail-val">{detailTugas.mata_pelajaran}</span>
                </div>
                <div className="ts-detail-row">
                  <span className="ts-detail-label">Kelas</span>
                  <span className="ts-detail-val">{detailTugas.target_kelas}</span>
                </div>
                <div className="ts-detail-row">
                  <span className="ts-detail-label">Guru</span>
                  <span className="ts-detail-val">{detailTugas.guru_nama}</span>
                </div>
                <div className="ts-detail-row">
                  <span className="ts-detail-label">Deadline</span>
                  <span className={`ts-detail-val${getDeadlineInfo(detailTugas.deadline).isUrgent ? " deadline-red" : ""}`}>
                    {getDeadlineInfo(detailTugas.deadline).label}
                  </span>
                </div>
                <div className="ts-detail-row">
                  <span className="ts-detail-label">Status Kamu</span>
                  <span className={`ts-badge-status ${sudahKumpul(detailTugas) ? "selesai" : "belum"}`}>
                    {sudahKumpul(detailTugas) ? "✓ Sudah Dikumpulkan" : "Belum Dikumpulkan"}
                  </span>
                </div>
              </div>

              {/* Deskripsi Tugas */}
              <div className="ts-detail-desc-wrap">
                <div className="ts-detail-label">Deskripsi Tugas</div>
                <div className="ts-detail-desc-box">
                  {detailTugas.deskripsi
                    ? <p>{detailTugas.deskripsi}</p>
                    : <p className="ts-desc-empty">Tidak ada deskripsi.</p>
                  }
                </div>
              </div>

              {!sudahKumpul(detailTugas) && (
                <button className="ts-btn-selesai" onClick={() => handleTandaiSelesai(detailTugas)} disabled={marking === detailTugas.id}>
                  {marking === detailTugas.id ? "Menyimpan..." : "Tandai Selesai"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CARD ────────────────────────────────────────────────────────
function TugasCard({ tugas, sudahKumpul, onDetail, onSelesai, onBatalkan, marking, iconBg, circleColor, circlePercent }) {
  const dl = getDeadlineInfo(tugas.deadline);
  return (
    <div className={`ts-card${dl.isUrgent && !sudahKumpul ? " urgent" : ""}${sudahKumpul ? " selesai" : ""}`}>

      {/* Icon kiri */}
      <div className="ts-card-icon" style={{ background: iconBg }}>
        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
      </div>

      {/* Info — rata kiri */}
      <div className="ts-card-info">
        <h3 className={`ts-card-judul${sudahKumpul ? " selesai-text" : ""}`}>{tugas.judul_tugas}</h3>
        <p className="ts-card-meta">{tugas.target_kelas} · {tugas.guru_nama}</p>
        {sudahKumpul ? (
          <p className="ts-card-deadline selesai-color">Dikumpulkan · Selesai</p>
        ) : (
          <p className="ts-card-deadline deadline-red">
            Tenggat: {dl.label}
          </p>
        )}
        <div className="ts-card-actions">
          <button className="ts-btn-detail" onClick={() => onDetail(tugas)}>Detail</button>
          {!sudahKumpul && (
            <button className="ts-btn-finish" onClick={() => onSelesai(tugas)} disabled={marking === tugas.id}>
              {marking === tugas.id ? "..." : "Tandai Selesai"}
            </button>
          )}
          {sudahKumpul && (
            <button className="ts-btn-batalkan" onClick={() => onBatalkan(tugas)} disabled={marking === tugas.id}>
              {marking === tugas.id ? "..." : "Batalkan"}
            </button>
          )}
        </div>
      </div>

      {/* Progress kanan */}
      <div className="ts-card-progress">
        {dl.isUrgent && !sudahKumpul && <span className="ts-badge-mendesak">Mendesak</span>}
        {dl.isBesok  && !sudahKumpul && <span className="ts-badge-besok">Besok</span>}
        {sudahKumpul && <span className="ts-badge-selesai-tag">Selesai</span>}
        <ProgressCircle pct={circlePercent} color={circleColor} size={64} />
      </div>

    </div>
  );
}