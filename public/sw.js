// Beat My Putt offline-capable Service Worker
// - App shell & hashed Vite assets: instant repeat loads + offline fallback
// - Audio MP3s: cached lazily on first play (never downloaded upfront)
// - API requests: network-only (never stale-cached)

const SHELL_CACHE = 'beatmyputt-shell-v2';
const AUDIO_CACHE = 'beatmyputt-audio-v1';
const SHELL_URLS = ['/', '/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, AUDIO_CACHE]);
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // Always live network for API

  // Navigation (index.html): network-first so new deploys appear immediately, fallback to cache offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Hashed Vite assets & icons: cache-first, never caching SPA text/html fallbacks
  if (url.pathname.startsWith('/assets/') || SHELL_URLS.includes(url.pathname)) {
    const isAsset = url.pathname.startsWith('/assets/');
    event.respondWith(
      caches.match(request).then((cached) => {
        const cachedCt = (cached?.headers.get('content-type') || '').toLowerCase();
        if (cached && (!isAsset || !cachedCt.includes('text/html'))) return cached;
        return fetch(request).then((res) => {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && res.status === 200 && (!isAsset || !ct.includes('text/html'))) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // Audio tracks: lazy cache on first full 200 response; pass through range requests (206) safely
  if (url.pathname.startsWith('/audio/')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        if (!request.headers.has('range')) {
          const cached = await cache.match(request);
          if (cached) return cached;
        }
        const res = await fetch(request);
        if (res.ok && res.status === 200 && !request.headers.has('range')) {
          cache.put(request, res.clone()).catch(() => {});
        }
        return res;
      })
    );
  }
});
