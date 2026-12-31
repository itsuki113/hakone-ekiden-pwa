const CACHE_NAME = 'hakone-road-mvp-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './js/data/growthTypes.js',
  './js/data/trainings.js',
  './js/data/abilities.js',
  './js/data/courses.js',
  './js/data/calendar.js',
  './js/data/events.js',
  './js/engine/storage.js',
  './js/engine/calendarEngine.js',
  './js/engine/trainingEngine.js',
  './js/engine/raceEngine.js',
  './js/engine/raceReplayModel.js',
  './js/engine/eventEngine.js',
  './js/ui/formatters.js',
  './js/ui/raceCanvasRenderer.js',
  './js/ui/screens.js',
  './js/ui/debugPanel.js',
  './js/ui/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      }).catch(() => cached);
    })
  );
});
