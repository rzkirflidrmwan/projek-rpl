/* eslint-disable react-refresh/only-export-components */

import { useState, useEffect, useRef, createContext, useContext } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

import { auth, provider, db } from "./FirebaseConfig";
import {
  requestNotificationPermission,
  cekDeadlineTugas,
  setupForegroundListener,
} from "./services/notificationService";

import DashGuru    from "./Dashboard/DashGuru";
import DashSiswa   from "./Dashboard/DashSiswa";
import ProfilGuru  from "./Profile/ProfilGuru";
import ProfilSiswa from "./Profile/ProfilSiswa";
import KelasGuru   from "./Kelas/KelasGuru";
import KelasSiswa  from "./Kelas/KelasSiswa";
import JadwalGuru  from "./Jadwal/JadwalGuru";
import JadwalSiswa from "./Jadwal/JadwalSiswa";
import TugasGuru   from "./Tugas/TugasGuru";
import TugasSiswa  from "./Tugas/TugasSiswa";
import "./App.css";

provider.setCustomParameters({ prompt: "select_account" });

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

// ─────────────────────────────────────────────
// AUTH PROVIDER
// ─────────────────────────────────────────────

function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [role, setRole]       = useState(null);
  const [loading, setLoading] = useState(true);
  const intervalRef           = useRef(null);
  const unsubscribeMsgRef     = useRef(() => {});

  // ── Login ──
  // requestNotificationPermission dipanggil DI SINI (setelah user klik tombol Google)
  // bukan di onAuthStateChanged — supaya browser tidak blokir permission popup di HP
  const login = async (selectedRole) => {
    const result = await signInWithPopup(auth, provider);
    const { email, displayName } = result.user;

    const userRef  = doc(db, "users", email);
    const userSnap = await getDoc(userRef);

    if (selectedRole === "guru") {
      if (!userSnap.exists() || userSnap.data().status !== "Guru") {
        await signOut(auth);
        throw new Error("Anda tidak terdaftar sebagai guru.");
      }
      setUser(result.user);
      setRole("Guru");
      // Guru minta izin notif juga (setelah klik login = user gesture ✓)
      await requestNotificationPermission(email);
      return;
    }

    if (selectedRole === "siswa") {
      if (userSnap.exists() && userSnap.data().status === "Guru") {
        await signOut(auth);
        throw new Error("Akun ini terdaftar sebagai Guru, bukan Siswa.");
      }
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          Nama:        displayName,
          email:       email,
          Role:        "",
          status:      "Siswa",
          info_kelas:  "",
          info_mapel:  "",
          token_kelas: [],
          createdAt:   new Date(),
        });
      }
      setUser(result.user);
      setRole("Siswa");
      // Minta izin & token notif (setelah klik login = user gesture ✓)
      await requestNotificationPermission(email);
      // Langsung cek deadline setelah login
      await cekDeadlineTugas(email);
      return;
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setRole(null);
    clearInterval(intervalRef.current);
    unsubscribeMsgRef.current();
  };

  // ── onAuthStateChanged: restore session saat halaman di-refresh ──
  // TIDAK memanggil requestNotificationPermission di sini
  // karena ini bukan user gesture → browser HP blokir permission dialog
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          const userRef       = doc(db, "users", firebaseUser.email);
          const userSnap      = await getDoc(userRef);
          const firestoreData = userSnap.exists() ? userSnap.data() : {};

          setUser({ ...firebaseUser, ...firestoreData });
          setRole(firestoreData.status ?? null);

          // Setup foreground message listener
          unsubscribeMsgRef.current = await setupForegroundListener();

          // Untuk siswa: cek deadline & setup interval cek tiap jam
          if (firestoreData.status === "Siswa") {
            await cekDeadlineTugas(firebaseUser.email);

            clearInterval(intervalRef.current);
            intervalRef.current = setInterval(() => {
              cekDeadlineTugas(firebaseUser.email);
            }, 60 * 60 * 1000); // tiap 1 jam
          }
        } else {
          setUser(null);
          setRole(null);
          clearInterval(intervalRef.current);
          unsubscribeMsgRef.current();
        }
      } catch (error) {
        console.error("Error Auth Change:", error);
      } finally {
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      clearInterval(intervalRef.current);
      unsubscribeMsgRef.current();
    };
  }, []);

  if (loading) return null;

  return (
    <AuthContext.Provider value={{ user, role, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─────────────────────────────────────────────
// PROTECTED ROUTE
// ─────────────────────────────────────────────

function ProtectedRoute({ children, allowedRole }) {
  const { user, role } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (allowedRole && role !== allowedRole) return <Navigate to="/" replace />;
  return children;
}

// ─────────────────────────────────────────────
// ERROR POPUP
// ─────────────────────────────────────────────

function ErrorPopup({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="popup-overlay" onClick={onClose}>
      <div className="popup-box" onClick={(e) => e.stopPropagation()}>
        <div className="popup-icon">⚠</div>
        <div className="popup-title">Login Gagal</div>
        <div className="popup-message">{message}</div>
        <button className="popup-btn" onClick={onClose}>Tutup</button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// LOGIN PAGE
// ─────────────────────────────────────────────

function LoginPage() {
  const { user, role, login } = useAuth();
  const navigate = useNavigate();

  const [selectedRole, setSelectedRole] = useState("guru");
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [errorMsg, setErrorMsg]         = useState("");

  useEffect(() => {
    if (user && role) {
      navigate(
        role === "Guru" ? "/dashboard-guru" : "/dashboard-siswa",
        { replace: true }
      );
    }
  }, [user, role, navigate]);

  const handleLogin = async () => {
    setLoadingLogin(true);
    setErrorMsg("");
    try {
      await login(selectedRole);
    } catch (err) {
      if (err.code === "auth/popup-closed-by-user") {
        setLoadingLogin(false);
        return;
      }
      setErrorMsg(err.message || "Terjadi kesalahan. Coba lagi.");
    } finally {
      setLoadingLogin(false);
    }
  };

  return (
    <div className="login-page">
      <ErrorPopup message={errorMsg} onClose={() => setErrorMsg("")} />

      <div className="brand">
        <div className="brand-name">EduClass</div>
        <div className="brand-tagline">Platform Akademik Digital</div>
      </div>

      <div className="login-center">
        <div className="login-card">
          <div className="card-topbar" />
          <div className="card-body">
            <div className="card-header">
              <div className="card-logo">EduClass</div>
              <div className="card-logo-underline" />
              <div className="card-title">Selamat Datang!</div>
              <div className="card-subtitle">Masuk ke akun EduClass Anda</div>
            </div>

            <div className="role-buttons">
              <button
                className={`btn-role guru${selectedRole === "guru" ? " active" : ""}`}
                onClick={() => { setSelectedRole("guru"); setErrorMsg(""); }}
              >
                Guru
              </button>
              <button
                className={`btn-role siswa${selectedRole === "siswa" ? " active" : ""}`}
                onClick={() => { setSelectedRole("siswa"); setErrorMsg(""); }}
              >
                Siswa
              </button>
            </div>

            <div className="role-hint">
              Pilih peran Anda, lalu lanjutkan masuk menggunakan akun Google.
            </div>

            <button
              className={`btn-google${loadingLogin ? " loading" : ""}`}
              onClick={handleLogin}
              disabled={loadingLogin}
            >
              {loadingLogin ? (
                <div className="spinner" />
              ) : (
                <svg className="google-icon" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
              )}
              <span>{loadingLogin ? "Memproses..." : "Masuk dengan Google"}</span>
            </button>

            <hr className="card-divider" />

            <div className="feature-list">
              <div className="feature-item">
                <span className="feature-dot green" />
                <span>Autentikasi aman menggunakan Google OAuth 2.0</span>
              </div>
              <div className="feature-item">
                <span className="feature-dot blue" />
                <span>Sistem mendeteksi &amp; mengarahkan peran Guru / Siswa secara otomatis</span>
              </div>
              <div className="feature-item">
                <span className="feature-dot yellow" />
                <span>Notifikasi tugas H-7, H-5, H-3, dan H-1 sebelum deadline</span>
              </div>
            </div>

            <div className="card-footer">
              Dengan masuk, Anda menyetujui{" "}
              <a href="#">Syarat &amp; Ketentuan</a>
              {" · "}
              <a href="#">Kebijakan Privasi</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// APP ROUTING
// ─────────────────────────────────────────────

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/"                element={<LoginPage />} />
          <Route path="/dashboard-guru"  element={<ProtectedRoute allowedRole="Guru"><DashGuru /></ProtectedRoute>} />
          <Route path="/dashboard-siswa" element={<ProtectedRoute allowedRole="Siswa"><DashSiswa /></ProtectedRoute>} />
          <Route path="/profile"         element={<ProtectedRoute allowedRole="Guru"><ProfilGuru /></ProtectedRoute>} />
          <Route path="/profile-siswa"   element={<ProtectedRoute allowedRole="Siswa"><ProfilSiswa /></ProtectedRoute>} />
          <Route path="/kelas"           element={<ProtectedRoute allowedRole="Guru"><KelasGuru /></ProtectedRoute>} />
          <Route path="/kelas-siswa"     element={<ProtectedRoute allowedRole="Siswa"><KelasSiswa /></ProtectedRoute>} />
          <Route path="/jadwal"          element={<ProtectedRoute allowedRole="Guru"><JadwalGuru /></ProtectedRoute>} />
          <Route path="/jadwal-siswa"    element={<ProtectedRoute allowedRole="Siswa"><JadwalSiswa /></ProtectedRoute>} />
          <Route path="/tugas"           element={<ProtectedRoute allowedRole="Guru"><TugasGuru /></ProtectedRoute>} />
          <Route path="/tugas-siswa"     element={<ProtectedRoute allowedRole="Siswa"><TugasSiswa /></ProtectedRoute>} />
          <Route path="*"               element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}