// Service worker: caches the whole game so it runs offline. Bump VERSION on every release.
const VERSION = 'rt-1.0.0';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css', 'css/fonts.css',
  'js/main.js', 'js/engine.js', 'js/levels.js', 'js/audio.js', 'js/fx.js',
  'assets/img/bg-night.svg', 'assets/img/bg-ember.svg', 'assets/img/top-night.svg', 'assets/img/top-ember.svg',
  'assets/img/icon.svg', 'assets/img/icon-192.png', 'assets/img/icon-512.png', 'assets/img/apple-touch-icon.png',
  'assets/fonts/CinzelDecorative-700.woff2', 'assets/fonts/Cinzel-600.woff2', 'assets/fonts/Cinzel-800.woff2', 'assets/fonts/PirataOne-400.woff2',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && new URL(e.request.url).origin === location.origin) {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match('index.html'))));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
