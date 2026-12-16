/* Service worker: l'app funziona anche senza rete. Non tocca mai i tuoi dati. */
const VERSION = 'v1.0.1';
const CACHE = 'soldi-' + VERSION;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/styles.css',
  './js/money.js', './js/calc.js', './js/importer.js', './js/xlsx-lite.js', './js/db.js',
  './js/demo.js', './js/charts.js', './js/app.js',
  './fonts/manrope-latin-wght-normal.woff2',
  './icons/icon.svg', './icons/icon-apple.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('soldi-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Prima la cache (veloce e offline); in sottofondo aggiorna i file dalla rete.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    if (res) return res;
    if (req.mode === 'navigate') return cache.match('./index.html');
    return new Response('', { status: 504 });
  }));
});
