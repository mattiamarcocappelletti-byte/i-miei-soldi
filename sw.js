/* Service worker: l'app funziona anche senza rete. Non tocca mai i tuoi dati. */
const VERSION = 'v1.1.0';
const CACHE = 'soldi-' + VERSION;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/theme.css', './css/styles.css', './css/components.css',
  './js/money.js', './js/calc.js', './js/importer.js', './js/xlsx-lite.js', './js/db.js',
  './js/demo.js', './js/caticons.js', './js/charts.js', './js/app.js',
  './fonts/space-grotesk-latin-wght-normal.woff2', './fonts/inter-latin-wght-normal.woff2',
  './icons/soldi.svg', './icons/icon-apple.svg', './icons/soldi-192.png', './icons/soldi-512.png', './icons/soldi-maskable-512.png', './icons/soldi-apple-180.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('soldi-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Pagina, manifest e script: prima la rete (così gli aggiornamenti arrivano subito),
// la copia salvata solo senza connessione. Font e immagini: prima la copia salvata.
const FRESH = /\/$|\.(html|webmanifest|js|css)$/;
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = req.mode === 'navigate' || FRESH.test(url.pathname);
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const fromNet = () => fetch(req, fresh ? { cache: 'no-cache' } : undefined)
      .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (fresh) {
      const res = await fromNet();
      if (res) return res;
      const hit = await cache.match(req, { ignoreSearch: true });
      return hit || (req.mode === 'navigate' ? cache.match('./index.html') : new Response('', { status: 504 }));
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    return (await fromNet()) || new Response('', { status: 504 });
  }));
});
