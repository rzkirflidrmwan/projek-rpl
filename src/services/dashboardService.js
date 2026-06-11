/**
 * Dashboard Guru Service
 * Menghandle semua query dan data fetching untuk dashboard guru
 * 
 * Collection names yang digunakan (sesuaikan jika berbeda):
 * - users          : profil guru/siswa
 * - kelas          : data kelas (bukan 'classes')
 * - jadwal         : jadwal mengajar (bukan 'schedules')
 * - tugas          : daftar tugas (bukan 'tasks')
 * - submissions    : pengumpulan tugas
 * - attendance     : data kehadiran
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../FirebaseConfig';

// ═══════════════════════════════════════════════════════════════
// COLLECTION NAMES (Sesuaikan dengan database Anda)
// ═══════════════════════════════════════════════════════════════

const COLLECTIONS = {
  USERS: 'users',
  KELAS: 'kelas',           // Collection untuk kelas (bukan 'classes')
  JADWAL: 'jadwal',         // Collection untuk jadwal (bukan 'schedules')
  TUGAS: 'tugas',           // Collection untuk tugas (bukan 'tasks')
  SUBMISSIONS: 'submissions',
  ATTENDANCE: 'attendance',
};

// ═══════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════

/**
 * Format Timestamp ke Date
 */
const toDate = (timestamp) => {
  if (!timestamp) return null;
  return timestamp instanceof Timestamp ? timestamp.toDate() : new Date(timestamp);
};

/**
 * Cek apakah dua tanggal adalah hari yang sama
 */
const isSameDay = (date1, date2) => {
  const d1 = toDate(date1);
  const d2 = toDate(date2);
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

/**
 * Cek apakah dua tanggal ada di bulan yang sama
 */
const isSameMonth = (date1, date2) => {
  const d1 = toDate(date1);
  const d2 = toDate(date2);
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth()
  );
};

/**
 * Hitung status jadwal (BERLANGSUNG, BERIKUTNYA, AKAN DATANG)
 */
const getScheduleStatus = (jamMulai, jamSelesai) => {
  if (!jamMulai || !jamSelesai) return { status: 'N/A', color: 'gray' };

  const now = new Date();
  const [jamMulaiArr, menitMulai] = jamMulai.split(':').map(Number);
  const [jamSelesaiArr, menitSelesai] = jamSelesai.split(':').map(Number);
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();

  const startMinutes = jamMulaiArr * 60 + menitMulai;
  const endMinutes = jamSelesaiArr * 60 + menitSelesai;
  const nowMinutes = currentHour * 60 + currentMinute;

  if (nowMinutes >= startMinutes && nowMinutes < endMinutes) {
    return { status: 'BERLANGSUNG', color: 'orange' };
  } else if (nowMinutes < startMinutes) {
    return { status: 'BERIKUTNYA', color: 'blue' };
  } else {
    return { status: 'AKAN DATANG', color: 'gray' };
  }
};

/**
 * Hitung persentase progress
 */
const calculateProgressPercentage = (numerator, denominator) => {
  if (denominator === 0) return 0;
  return Math.round((numerator / denominator) * 100);
};

// ═══════════════════════════════════════════════════════════════
// MAIN SERVICE FUNCTIONS
// ═══════════════════════════════════════════════════════════════

/**
 * Ambil profil guru dari Firestore
 */
export const fetchGuruProfile = async (email) => {
  if (!email) return null;
  try {
    const userRef = doc(db, COLLECTIONS.USERS, email);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      return userSnap.data();
    }
    return null;
  } catch (error) {
    console.error('Error fetching guru profile:', error);
    throw error;
  }
};

/**
 * Ambil semua kelas aktif milik guru
 * @param {string} guruId - Email guru (atau uid, sesuaikan dengan field di database)
 * @returns {Array} Array of class objects dengan id
 */
export const fetchKelasMilikGuru = async (guruId) => {
  if (!guruId) return [];
  try {
    // TODO: Sesuaikan field name jika bukan 'guruId'
    const q = query(
      collection(db, COLLECTIONS.KELAS),
      where('guruId', '==', guruId)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
  } catch (error) {
    console.error('Error fetching kelas:', error);
    throw error;
  }
};

/**
 * Ambil jadwal hari ini milik guru
 * @param {string} guruId - Email guru
 * @returns {Array} Array of schedules untuk hari ini
 */
export const fetchJadwalHariIni = async (guruId) => {
  if (!guruId) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.JADWAL),
      where('guruId', '==', guruId)
    );
    const snapshot = await getDocs(q);

    const today = new Date();
    const schedules = snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }))
      .filter((schedule) => {
        // Filter berdasarkan field 'tanggal' jika ada
        if (schedule.tanggal) {
          return isSameDay(schedule.tanggal, today);
        }
        // Atau filter berdasarkan field 'hari' (string: 'Senin', 'Selasa', dll)
        if (schedule.hari) {
          const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
          const todayName = days[today.getDay()];
          return schedule.hari === todayName;
        }
        return false;
      });

    return schedules;
  } catch (error) {
    console.error('Error fetching jadwal hari ini:', error);
    throw error;
  }
};

/**
 * Ambil semua tugas milik guru
 * @param {string} guruId - Email guru
 * @returns {Array} Array of tasks
 */
export const fetchTugasMilikGuru = async (guruId) => {
  if (!guruId) return [];
  try {
    const q = query(
      collection(db, COLLECTIONS.TUGAS),
      where('guruId', '==', guruId)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
  } catch (error) {
    console.error('Error fetching tugas:', error);
    throw error;
  }
};

/**
 * Ambil submissions untuk tugas tertentu dan hitung progress
 * @param {string} taskId - Task ID
 * @param {number} totalMurid - Total jumlah murid
 * @returns {Object} { submitted, progress }
 */
export const fetchTaskProgress = async (taskId, totalMurid = 0) => {
  if (!taskId) return { submitted: 0, progress: 0 };
  try {
    const q = query(
      collection(db, COLLECTIONS.SUBMISSIONS),
      where('taskId', '==', taskId)
    );
    const snapshot = await getDocs(q);
    const submissions = snapshot.docs.map((doc) => doc.data());

    // Hitung yang sudah terkumpul (tepat waktu atau terlambat)
    const submitted = submissions.filter(
      (s) => s.status === 'tepat_waktu' || s.status === 'terlambat'
    ).length;

    const progress = calculateProgressPercentage(
      submitted,
      totalMurid || submissions.length || 1
    );

    return { submitted, progress };
  } catch (error) {
    console.error('Error fetching task progress:', error);
    throw error;
  }
};

/**
 * Ambil progress pengumpulan untuk kelas tertentu
 * Breakdown: tepat_waktu, terlambat, belum_mengumpulkan
 * @param {string} classId - Class ID
 * @returns {Object} { tepat, terlambat, belum, total }
 */
export const fetchClassProgress = async (classId) => {
  if (!classId) return { tepat: 0, terlambat: 0, belum: 0, total: 0 };
  try {
    const q = query(
      collection(db, COLLECTIONS.SUBMISSIONS),
      where('classId', '==', classId)
    );
    const snapshot = await getDocs(q);
    const submissions = snapshot.docs.map((doc) => doc.data());

    const tepat = submissions.filter((s) => s.status === 'tepat_waktu').length;
    const terlambat = submissions.filter((s) => s.status === 'terlambat').length;
    const belum = submissions.filter(
      (s) => s.status === 'belum_mengumpulkan'
    ).length;

    return { tepat, terlambat, belum, total: submissions.length };
  } catch (error) {
    console.error('Error fetching class progress:', error);
    throw error;
  }
};

/**
 * Ambil rata-rata kehadiran untuk kelas tertentu
 * @param {string} classId - Class ID
 * @returns {number} Persentase kehadiran (0-100)
 */
export const fetchClassAttendancePercentage = async (classId) => {
  if (!classId) return 0;
  try {
    const q = query(
      collection(db, COLLECTIONS.ATTENDANCE),
      where('classId', '==', classId)
    );
    const snapshot = await getDocs(q);
    const attendanceRecords = snapshot.docs.map((doc) => doc.data());

    if (attendanceRecords.length === 0) return 0;

    const hadirCount = attendanceRecords.filter(
      (a) => a.status === 'hadir'
    ).length;
    return calculateProgressPercentage(hadirCount, attendanceRecords.length);
  } catch (error) {
    console.error('Error fetching attendance percentage:', error);
    return 0;
  }
};

/**
 * Hitung statistik dashboard
 * @param {Array} tasks - Array of tasks
 * @param {Array} classes - Array of classes
 * @returns {Object} { completedTasksThisMonth, pendingTasks, activeClasses }
 */
export const calculateDashboardStats = (tasks, classes) => {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  // Tugas selesai bulan ini
  const completedThisMonth = tasks.filter((task) => {
    if (task.status !== 'selesai') return false;
    const taskDate = toDate(task.createdAt || task.deadline);
    return (
      taskDate &&
      taskDate.getMonth() === currentMonth &&
      taskDate.getFullYear() === currentYear
    );
  }).length;

  // Tugas pending/aktif yang belum lewat deadline
  const pendingCount = tasks.filter((task) => {
    if (task.status !== 'aktif') return false;
    const deadline = toDate(task.deadline);
    return deadline && deadline > now;
  }).length;

  // Kelas aktif
  const activeClasses = classes.filter((c) => c.status === 'aktif').length;

  return {
    completedTasksThisMonth: completedThisMonth,
    pendingTasks: pendingCount,
    activeClasses,
  };
};

/**
 * Fetch semua data dashboard sekaligus (parallel)
 * Menggunakan Promise.all untuk performa
 * @param {string} guruEmail - Email guru yang login
 * @returns {Object} Dashboard data siap pakai
 */
export const fetchDashboardData = async (guruEmail) => {
  if (!guruEmail) throw new Error('Guru email tidak tersedia');

  try {
    // Fetch parallel: profil, kelas, jadwal, tugas
    const [profileData, kelasList, jadwalList, tugasList] = await Promise.all([
      fetchGuruProfile(guruEmail),
      fetchKelasMilikGuru(guruEmail),
      fetchJadwalHariIni(guruEmail),
      fetchTugasMilikGuru(guruEmail),
    ]);

    // Hitung statistik
    const stats = calculateDashboardStats(tugasList, kelasList);

    // Fetch task progress untuk setiap tugas aktif
    const activeTasks = tugasList.filter((t) => t.status === 'aktif');
    const tasksWithProgress = await Promise.all(
      activeTasks.map(async (task) => {
        const progress = await fetchTaskProgress(task.id, task.totalMurid || 0);
        return {
          ...task,
          submitted: progress.submitted,
          progress: progress.progress,
        };
      })
    );

    // Fetch attendance percentage untuk setiap kelas
    const classesWithAttendance = await Promise.all(
      kelasList.map(async (kelas) => {
        const attendancePercentage = await fetchClassAttendancePercentage(kelas.id);
        return {
          ...kelas,
          attendancePercentage,
        };
      })
    );

    return {
      profile: profileData,
      classes: classesWithAttendance,
      schedules: jadwalList,
      tasks: tasksWithProgress,
      stats,
      scheduleStatus: (jamMulai, jamSelesai) =>
        getScheduleStatus(jamMulai, jamSelesai),
    };
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    throw error;
  }
};

export default {
  fetchGuruProfile,
  fetchKelasMilikGuru,
  fetchJadwalHariIni,
  fetchTugasMilikGuru,
  fetchTaskProgress,
  fetchClassProgress,
  fetchClassAttendancePercentage,
  calculateDashboardStats,
  fetchDashboardData,
};
