/* SAKUKU service worker (gas-pwa-github): aset statis cache-dulu, halaman jaringan-dulu,
 * permintaan ke Google Apps Script TIDAK PERNAH di-cache (data keuangan selalu dari server). */
const VERSI = 'sakuku-2.1.0';
const ASET = ['./', './index.html', './verifikasi.html', './css/style.css?v=2.1.0', './js/config.js?v=2.1.0', './js/app.js?v=2.1.0', './js/ai-setup.js?v=2.1.0',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(ASET)).catch(() => { })); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI && x.indexOf('sakuku-') === 0).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'lewati') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/script\.google(usercontent)?\.com$/.test(url.hostname) || /googleusercontent\.com$/.test(url.hostname)) return;   // API GAS: langsung ke jaringan
  if (/\/js\/config\.js$/.test(url.pathname)) { e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }))); return; }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); return r; }).catch(() => caches.match(req).then(r => r || caches.match('./index.html'))));
    return;
  }
  const lintas = url.origin !== location.origin;
  if (lintas && !/(fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net)$/.test(url.hostname)) return;
  e.respondWith(caches.match(req).then(hit => {
    const ambil = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || ambil;
  }));
});
