const CACHE_NAME = 'boda-music-shell-v26';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/styles.css?v=22',
  '/db.js?v=18',
  '/app.js?v=25',
  '/manifest.webmanifest?v=9',
  '/icons/icon-192.webp?v=8',
  '/icons/icon-512.webp?v=8',
  '/icons/logo.jpg?v=8',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(SHELL_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) =>
      Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-First for app shell so updates apply immediately when online,
// with seamless Cache Fallback when offline!
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/library/')) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const cl = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('/index.html', cl));
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const cl = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, cl));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
});
