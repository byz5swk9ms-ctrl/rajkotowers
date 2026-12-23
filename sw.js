// Service worker: caches the whole game so it runs offline. Bump VERSION on every release.
const VERSION = 'rt-3.0.0';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'css/fonts.css',
  'js/audio.js',
  'js/board.js',
  'js/engine.js',
  'js/firebase-config.js',
  'js/fx.js',
  'js/levels.js',
  'js/logo.js',
  'js/main.js',
  'js/match.js',
  'js/mp.js',
  'js/net.js',
  'js/profile.js',
  'js/themes.js',
  'js/ui.js',
  'js/vendor/firebase.js',
  'js/vendor/qrcode.js',
  'assets/img/home-sky.svg',
  'assets/img/home-castle.svg',
  'assets/img/bg-w1.svg',
  'assets/img/bg-w2.svg',
  'assets/img/bg-w3.svg',
  'assets/img/bg-w4.svg',
  'assets/img/bg-w5.svg',
  'assets/img/bg-w6.svg',
  'assets/img/bg-w7.svg',
  'assets/img/bg-w8.svg',
  'assets/img/bg-w9.svg',
  'assets/img/bg-w10.svg',
  'assets/img/top-w1.svg',
  'assets/img/top-w2.svg',
  'assets/img/top-w3.svg',
  'assets/img/top-w4.svg',
  'assets/img/top-w5.svg',
  'assets/img/top-w6.svg',
  'assets/img/top-w7.svg',
  'assets/img/top-w8.svg',
  'assets/img/top-w9.svg',
  'assets/img/top-w10.svg',
  'assets/img/icon.svg',
  'assets/img/icon-192.png',
  'assets/img/icon-512.png',
  'assets/img/apple-touch-icon.png',
  'assets/fonts/Cinzel-800.woff2',
  'assets/fonts/CinzelDecorative-700.woff2',
  'assets/fonts/Nunito-600.woff2',
  'assets/fonts/Nunito-700.woff2',
  'assets/fonts/Nunito-800.woff2',
];
self.addEventListener('install', (e) => {
  // 'reload' bypasses the browser's HTTP cache, otherwise old and new files could get mixed
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
