const CACHE_VERSION = 'f4f28422e599';
const CACHE_NAME = `recruithub-shell-${CACHE_VERSION}`;
const PRECACHE_ASSETS = [
  "/assets/index-BB0DN2vi.js",
  "/assets/index-Cw2xyl3z.css",
  "/icons/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-512-maskable.png",
  "/icons/icon-512.png",
  "/icons/recruithub.svg",
  "/index.html",
  "/manifest.webmanifest"
];
const APP_SHELL = Array.from(
  new Set([
    '/',
    '/index.html',
    '/manifest.webmanifest',
    '/icons/recruithub.svg',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/icon-512-maskable.png',
    '/icons/apple-touch-icon.png',
    ...(Array.isArray(PRECACHE_ASSETS) ? PRECACHE_ASSETS : []),
  ])
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // API data should always be fetched live and must not be served stale.
  if (requestUrl.pathname.startsWith('/api/') || event.request.method !== 'GET') return;

  // Navigation requests use network-first with cached SPA shell fallback.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const responseForCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', responseForCache));
          }
          return response;
        })
        .catch(() => caches.match('/index.html').then((cached) => cached || caches.match('/')))
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && requestUrl.origin === self.location.origin) {
          const responseForCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseForCache);
          });
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((response) => response || caches.match('/index.html')))
  );
});
