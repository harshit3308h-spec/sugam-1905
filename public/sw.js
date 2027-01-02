// Lightweight zero-dependency service worker for SUGAM 1905 offline app shell.
// Caches the shell on install and caches visited same-origin JS/CSS/JPG assets for flaky 2G/3G hill networks.
// Note: server-side background sync of submitted complaints belongs to the Stage 2 backend integration.

const CACHE_NAME = 'sugam-1905-shell-v3';
const SHELL_URLS = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(SHELL_URLS);
      // Best-effort precache of hashed JS/CSS assets linked from index.html so offline reloads work even on first visit.
      try {
        const res = await fetch('./index.html', { cache: 'no-cache' });
        if (res.ok) {
          const html = await res.text();
          const assetMatches = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => m[1]);
          const uniqueAssets = [...new Set(assetMatches)];
          if (uniqueAssets.length > 0) {
            await Promise.allSettled(uniqueAssets.map((url) => cache.add(url)));
          }
        }
      } catch {
        // Ignore offline/network issues during optional asset precache
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigation so fresh deploys take effect immediately, falling back to cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Stale-while-revalidate for static same-origin assets (JS chunks, CSS, department JPGs, SVG icons).
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
