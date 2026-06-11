// public/firebase-messaging-sw.js
// FIX: Gunakan versi 11.x agar sinkron dengan firebase ^12.x di package.json
// Versi lama (10.12.0) bisa menyebabkan inkompatibilitas protokol push
importScripts('https://www.gstatic.com/firebasejs/11.0.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.0.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyA5Mbc1CvesqeJJ3mtMQ2u5Ea3SxG6lmxs",
  authDomain: "project-rpl-3d477.firebaseapp.com",
  projectId: "project-rpl-3d477",
  storageBucket: "project-rpl-3d477.firebasestorage.app",
  messagingSenderId: "1075494891946",
  appId: "1:1075494891946:web:53df2d6cf01e0a71e2fbd3"
});

const messaging = firebase.messaging();

// Handle notifikasi saat app di background / tab tidak aktif
messaging.onBackgroundMessage(function(payload) {
  console.log('[SW] Pesan background diterima:', payload);

  const title   = payload.notification?.title || 'Notifikasi EduClass';
  const options = {
    body: payload.notification?.body || '',
    icon: '/EduClass.png',
    badge: '/EduClass.png',
    data: payload.data || {},
  };

  return self.registration.showNotification(title, options);
});

// Klik notifikasi -> buka/fokus tab app
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

/* global importScripts, firebase, self, clients */