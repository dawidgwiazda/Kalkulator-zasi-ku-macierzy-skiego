const CACHE_NAME = 'kalkulator-km-v4';
const PRECACHE_URLS = ['./', './index.html', './manifest.json', './icon.svg'];
const ALLOWED_CROSS_ORIGINS = new Set([
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com',
]);

async function precacheDiscoveredAppAssets(cache) {
  const discovered = new Set();

  try {
    const htmlResponse = (await cache.match('./index.html')) || (await fetch('./index.html'));
    if (htmlResponse && htmlResponse.ok) {
      const html = await htmlResponse.text();
      const assetRegex = /(?:src|href)=["']([^"']*assets\/[^"']+\.(?:js|css))["']/gi;
      let match;
      while ((match = assetRegex.exec(html)) !== null) {
        const assetPath = match[1];
        if (assetPath) {
          discovered.add(assetPath);
        }
      }
    }
  } catch {
    // Nie przerywaj instalacji SW przy błędzie parsowania index.html
  }

  try {
    const manifestResponse =
      (await cache.match('./manifest.json')) || (await fetch('./manifest.json'));
    if (manifestResponse && manifestResponse.ok) {
      const manifest = await manifestResponse.json();
      if (manifest && Array.isArray(manifest.icons)) {
        for (const icon of manifest.icons) {
          if (icon && typeof icon.src === 'string' && icon.src.trim()) {
            discovered.add(icon.src.trim());
          }
        }
      }
    }
  } catch {
    // Nie przerywaj instalacji SW przy błędzie parsowania manifest.json
  }

  if (discovered.size > 0) {
    await Promise.allSettled(
      Array.from(discovered).map((assetUrl) =>
        cache.add(assetUrl).catch(() => undefined)
      )
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(PRECACHE_URLS);
        await precacheDiscoveredAppAssets(cache);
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
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isAllowedFontOrigin = ALLOWED_CROSS_ORIGINS.has(url.origin);
  if (!isSameOrigin && !isAllowedFontOrigin) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (
          networkResponse &&
          networkResponse.status === 200 &&
          (isSameOrigin || isAllowedFontOrigin)
        ) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return new Response('Offline', {
            status: 503,
            statusText: 'Service Unavailable',
          });
        })
      )
  );
});
