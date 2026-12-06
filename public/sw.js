/**
 * NIRBHAYA Progressive Web App Service Worker
 * Phase 11 Staging & Mobile Validation
 */

const CACHE_NAME = 'nirbhaya-shell-v4';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/manifest.json',
  '/assets/icons.svg',
  '/assets/nirbhaya.svg',
  '/assets/pune-walk.webp',
  '/assets/poppins-latin-400.woff2',
  '/assets/poppins-latin-500.woff2',
  '/assets/poppins-latin-600.woff2',
  '/assets/poppins-devanagari-400.woff2',
  '/assets/poppins-devanagari-500.woff2',
  '/assets/poppins-devanagari-600.woff2',
];
const MAP_ASSETS = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
];

// Install Event: Pre-cache app shell assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(STATIC_ASSETS);
      await cache.addAll(MAP_ASSETS).catch((err) => {
        console.warn('[SW] Map assets failed to pre-cache', err);
      });
    })
  );
  self.skipWaiting();
});

// Activate Event: Clean old cache versions
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Cache only the fixed public shell and map library assets.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const publicShell = url.origin === self.location.origin && STATIC_ASSETS.includes(url.pathname) && !url.search;
  if (!publicShell && !MAP_ASSETS.includes(url.href)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      return cached ?? fetch(event.request);
    })
  );
});

// Push Notification Event: High-priority SOS and preventive alerts
self.addEventListener('push', (event) => {
  let payload = {
    title: 'NIRBHAYA Safety Advisory',
    body: 'Stay aware of conditions on your route.',
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🛡️</text></svg>',
    badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">🚨</text></svg>',
    data: { url: '/index.html' },
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch (e) {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: payload.icon,
    badge: payload.badge,
    vibrate: [200, 100, 200, 100, 400],
    requireInteraction: payload.priority === 'urgent',
    data: payload.data,
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Notification Click Event: Focus or launch app
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/index.html';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes('index.html') && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
