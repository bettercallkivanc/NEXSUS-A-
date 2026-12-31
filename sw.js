// NEXUS AI service worker: uygulama kabuğunu önbelleğe alır; veri isteklerine karışmaz.
const VERSION = 'nexus-shell-v4';
const Q = '?v=2';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/tokens.css' + Q, './css/app.css' + Q,
  './js/config.js' + Q, './js/core.js' + Q, './js/stats.js' + Q, './js/data.js' + Q, './js/ui.js' + Q,
  './js/riot.js' + Q, './js/engine.js' + Q, './js/features.js' + Q, './js/screens.js' + Q,
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).catch(() => {}));
});
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
  );
});
self.addEventListener('message', event => {
  if(event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  // Yalnızca aynı köken (GitHub Pages alt klasörü dahil) kabuk istekleri önbellekten.
  if(url.origin !== self.location.origin) return;
  if(req.mode === 'navigate'){
    event.respondWith(
      fetch(req).then(res => {
        if(res && res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', copy)).catch(() => {}); }
        return res;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }
  event.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if(res && res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {}); }
      return res;
    }))
  );
});
