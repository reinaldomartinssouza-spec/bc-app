// Service worker do BC Biologia e Ciências 2027 e do Vistos no Caderno
// Páginas do app: rede primeiro (sempre pega a versão nova), cache quando estiver sem internet.
// Bibliotecas (CDN) e fontes: cache primeiro, para funcionar em sala sem internet.
const CACHE = 'bc-app-v32';
const LIBS = 'bc-libs-v1';
const CORE = ['./', './index.html', './vistos-no-caderno.html', './simuladores.html', './widget.html', './manifest-hoje.json', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './logo-mark.png', './favicon-64.png'];
const LIB_URLS = [
  'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js',
  'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js',
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'
];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil(Promise.all([
    caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u)))),
    caches.open(LIBS).then(c => Promise.allSettled(LIB_URLS.map(u => c.match(u).then(m => m || c.add(u)))))
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIBS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  // O Vistos pede para guardar arquivos extras (ex.: leitor de texto) para uso sem internet.
  const d = event.data || {};
  if (d.tipo === 'guardar' && Array.isArray(d.urls)) {
    event.waitUntil(caches.open(LIBS).then(c => Promise.allSettled(d.urls.map(u => c.match(u).then(m => m || c.add(u))))));
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (LIB_HOSTS.includes(url.hostname)) {
    event.respondWith(
      caches.open(LIBS).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
        return res;
      })))
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match(url.pathname.endsWith('vistos-no-caderno.html') ? './vistos-no-caderno.html' : './index.html')))
  );
});
