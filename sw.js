const CACHE_NAME = 'hakone-road-mvp-v14';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=14',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './js/data/growthTypes.js?v=14',
  './js/data/trainings.js?v=14',
  './js/data/abilities.js?v=14',
  './js/data/courses.js?v=14',
  './js/data/calendar.js?v=14',
  './js/data/events.js?v=14',
  './js/engine/storage.js?v=14',
  './js/engine/calendarEngine.js?v=14',
  './js/engine/trainingEngine.js?v=14',
  './js/engine/raceEngine.js?v=14',
  './js/engine/raceReplayModel.js?v=14',
  './js/engine/eventEngine.js?v=14',
  './js/ui/formatters.js?v=14',
  './js/ui/raceCanvasRenderer.js?v=14',
  './js/ui/screens.js?v=14',
  './js/ui/debugPanel.js?v=14',
  './js/ui/app.js?v=14'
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
