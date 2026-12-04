/* Sistem PRE-F 2026 - service worker (mod luar talian untuk telefon).
   Strategi "rangkaian dahulu": versi terkini sentiasa digunakan apabila ada internet;
   salinan simpanan digunakan apabila tiada internet. Data projek TIDAK disimpan di sini
   (data kekal dalam storan pelayar peranti). */
const CACHE = 'pref-2026-v1.45';
const FAIL = ['./', 'index.html', 'manifest.json', 'css/style.css', 'js/data_spesies.js', 'js/data_hsk.js', 'js/engine.js',
  'js/laporan.js', 'js/postf.js', 'js/kadbanci.js', 'js/ikon.js', 'js/app.js', 'templat/Kad_Inventori_Post-F.xlsx', 'templat/Kad_Inventori_Pre-F.xlsx', 'img/logo-negeri.png', 'img/logo-perhutanan.png', 'img/ikon-32.png', 'img/ikon-48.png', 'img/ikon-192.png', 'img/ikon-512.png', 'img/ikon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FAIL)).then(() => self.skipWaiting()));
});
// buang salinan simpanan versi lama
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // status.json (suis tutup sementara) sentiasa terus ke pelayan dan tidak disimpan dalam cache
  if (new URL(req.url).pathname.endsWith('/status.json')) return;
  e.respondWith(
    // cache:'no-cache' = sentiasa semak dengan pelayan (fail tidak dimuat turun semula jika tiada perubahan)
    fetch(req, { cache: 'no-cache' }).then(res => {
      if (res && res.ok) { const salin = res.clone(); caches.open(CACHE).then(c => c.put(req, salin)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
