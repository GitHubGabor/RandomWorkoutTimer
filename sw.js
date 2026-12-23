/*
 * sw.js – service worker for offline use.
 * Caches the app files on install. Pages and files are served from the cache
 * first (works offline) and refreshed in the background when online.
 * Bump VERSION whenever files change so phones get the new version.
 */
const VERSION = 'rwt-v4.0.0';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/i18n.js',
  'js/defaultPlan.js',
  'js/storage.js',
  'js/statistics.js',
  'js/intervalManager.js',
  'js/timerEngine.js',
  'js/audioManager.js',
  'js/voiceManager.js',
  'js/mediaStore.js',
  'js/workoutManager.js',
  'js/navigation.js',
  'js/planningView.js',
  'js/workoutView.js',
  'js/settingsView.js',
  'js/app.js',
  'assets/icons/icon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // Spotify, YouTube … go to the network
  event.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((cached) => {
        const fresh = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
        return cached || fresh;
      })
    )
  );
});
