const CACHE_NAME = 'kntt-exam-v2';

const APP_SHELL_RELATIVE_URLS = [
  './',
  './index.html',
  './app.webmanifest',
  './icon.svg',
  './apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './data/manifest.json',
  './assets/aistudio/gemini-code-1798079183915_988204ac.json',
  './assets/aistudio/gemini-code-1798079198461_d9bd666a.txt',
];

function resolveScopedUrl(relPath) {
  return new URL(relPath, self.registration.scope).href;
}

function isDataJsonRequest(url) {
  const path = url.pathname.toLowerCase();
  return (
    path.endsWith('/data/manifest.json') ||
    path.includes('/data/') && path.endsWith('.json') ||
    path.includes('/assets/aistudio/') && (path.endsWith('.json') || path.endsWith('.txt'))
  );
}

function isStaticAssetRequest(url) {
  const path = url.pathname.toLowerCase();
  return (
    /\.(?:js|mjs|css|png|jpg|jpeg|webp|svg|ico|woff|woff2|ttf|otf|webmanifest)$/.test(path) ||
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        const urls = APP_SHELL_RELATIVE_URLS.map(resolveScopedUrl);
        await Promise.allSettled(
          urls.map(async (url) => {
            try {
              const response = await fetch(url, { cache: 'no-cache' });
              if (response && response.ok) {
                await cache.put(url, response.clone());
              }
            } catch {
              // Ignore individual precache failures so install remains resilient
            }
          })
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((oldName) => caches.delete(oldName))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function networkFirstWithCacheFallback(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok && networkResponse.type !== 'opaque') {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error('Offline and no cached data available');
  }
}

async function cacheFirstWithNetworkFill(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const networkResponse = await fetch(request);
  if (
    networkResponse &&
    (networkResponse.ok || networkResponse.type === 'opaque')
  ) {
    cache.put(request, networkResponse.clone());
  }
  return networkResponse;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept API calls, Vite dev modules, or non-http(s) protocols
  if (!url.protocol.startsWith('http')) return;
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/@vite/') ||
      url.pathname.startsWith('/@react-refresh') ||
      url.pathname.startsWith('/@fs/') ||
      url.pathname.startsWith('/@id/') ||
      url.pathname.startsWith('/node_modules/') ||
      url.pathname.startsWith('/src/'))
  ) {
    return;
  }

  // Navigation requests: network-first with cached app shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      networkFirstWithCacheFallback(request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (
          (await cache.match(resolveScopedUrl('./index.html'))) ||
          (await cache.match(resolveScopedUrl('./'))) ||
          Response.error()
        );
      })
    );
    return;
  }

  // 3-layer exam data (./data/manifest.json & .json exam files): network-first + cache fallback
  if (url.origin === self.location.origin && isDataJsonRequest(url)) {
    event.respondWith(networkFirstWithCacheFallback(request));
    return;
  }

  // Static app shell assets & web fonts: cache-first
  if (isStaticAssetRequest(url)) {
    event.respondWith(cacheFirstWithNetworkFill(request));
    return;
  }
});
