// src/FirebaseConfig.js
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyA5Mbc1CvesqeJJ3mtMQ2u5Ea3SxG6lmxs",
  authDomain: "project-rpl-3d477.firebaseapp.com",
  projectId: "project-rpl-3d477",
  storageBucket: "project-rpl-3d477.firebasestorage.app",
  messagingSenderId: "1075494891946",
  appId: "1:1075494891946:web:53df2d6cf01e0a71e2fbd3"
};

const app = initializeApp(firebaseConfig);

export const auth     = getAuth(app);
export const provider = new GoogleAuthProvider();
export const db       = getFirestore(app);

// PERBAIKAN UTAMA:
// messaging tidak bisa langsung diinisialisasi seperti auth/db
// karena butuh Service Worker. Harus dicek dulu pakai isSupported().
// Kalau langsung getMessaging() tanpa ini -> app crash -> WHITE SCREEN

let _messagingInstance = null;

export const getMessagingInstance = async () => {
  if (_messagingInstance) return _messagingInstance;
  try {
    const supported = await isSupported();
    if (supported) {
      _messagingInstance = getMessaging(app);
    }
  } catch (e) {
    console.warn("Firebase Messaging tidak didukung di browser ini:", e);
  }
  return _messagingInstance;
};
