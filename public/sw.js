const CACHE_NAME = 'tahtipolku-offline-v10';

function scoped(relPath) {
  return new URL(relPath.replace(/^\//, ''), self.registration.scope).toString();
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        await cache.addAll([
          scoped(''),
          scoped('index.html'),
          scoped('manifest.webmanifest'),
          scoped('icon.svg'),
          scoped('apple-touch-icon.png'),
          scoped('audio/manifest.json'),
        ]);
        const res = await fetch(scoped('audio/manifest.json'));
        if (res.ok) {
          const manifest = await res.json();
          const urls = Object.values(manifest).map((u) => scoped(u));
          // Cache all 756 pre-baked Finnish MP3s in smooth batches for 100% offline iPad play!
          for (let i = 0; i < urls.length; i += 20) {
            await cache.addAll(urls.slice(i, i + 20)).catch(() => {});
          }
        }
      } catch {
        // Ignore partial precache failures
      }
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.pathname.includes('/api/')) {
    return;
  }

  // Cache-first for immutable bundled audio & built assets
  if (url.pathname.includes('/audio/') || url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
            }
            return res;
          })
      )
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((c) => c || caches.match(scoped('index.html')))
      )
  );
});
