const CACHE_NAME = 'hakone-road-mvp-v12';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=12',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './js/data/growthTypes.js?v=12',
  './js/data/trainings.js?v=12',
  './js/data/abilities.js?v=12',
  './js/data/courses.js?v=12',
  './js/data/calendar.js?v=12',
  './js/data/events.js?v=12',
  './js/engine/storage.js?v=12',
  './js/engine/calendarEngine.js?v=12',
  './js/engine/trainingEngine.js?v=12',
  './js/engine/raceEngine.js?v=12',
  './js/engine/raceReplayModel.js?v=12',
  './js/engine/eventEngine.js?v=12',
  './js/ui/formatters.js?v=12',
  './js/ui/raceCanvasRenderer.js?v=12',
  './js/ui/screens.js?v=12',
  './js/ui/debugPanel.js?v=12',
  './js/ui/app.js?v=12'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network-First：オンライン時は必ず最新版を取得し、オフライン時のみキャッシュを返す
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
