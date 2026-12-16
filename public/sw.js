const CACHE_NAME = 'tahtipolku-offline-v15';

const SHELL_PATHS = [
  '',
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'apple-touch-icon.png',
  'audio/manifest.json',
  'animals/fox.png',
  'animals/bunny.png',
  'animals/bear.png',
  'animals/cat.png',
  'animals/owl.png',
  'animals/hedgehog.png',
  'animals/frog.png',
  'animals/berry.png',
];

function scoped(relPath) {
  return new URL(relPath.replace(/^\//, ''), self.registration.scope).toString();
}

async function warmAudioCache() {
  try {
    const cache = await caches.open(CACHE_NAME);
    const manifestUrl = scoped('audio/manifest.json');
    const res =
      (await cache.match(manifestUrl)) ||
      (await fetch(manifestUrl, { cache: 'no-cache' }));
    if (!res || !res.ok) return;
    const manifest = await res.json();
    const urls = Object.values(manifest).map((u) => scoped(u));
    // Non-blocking background warm of pre-baked Finnish MP3s for 100% offline iPad play!
    for (let i = 0; i < urls.length; i += 20) {
      const batch = urls.slice(i, i + 20);
      await Promise.all(
        batch.map(async (url) => {
          const existing = await cache.match(url);
          if (!existing) {
            await cache.add(url).catch(() => {});
          }
        })
      );
    }
  } catch {
    // Ignore background warm failures (e.g. offline)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(
          SHELL_PATHS.map((p) =>
            p === '' || p === 'index.html' || p === 'audio/manifest.json'
              ? new Request(scoped(p), { cache: 'no-cache' })
              : scoped(p)
          )
        )
      )
      .catch(() => {
        // Ignore partial shell precache failures
      })
      .then(() => self.skipWaiting())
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
      .then(() => {
        // Non-blocking background audio warm so activation & fetches never stall!
        void warmAudioCache();
      })
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.pathname.includes('/api/')) {
    return;
  }

  // Network-first with cache: 'no-cache' for navigations & index.html so reloads always get the newest bundle!
  const isNavigation =
    event.request.mode === 'navigate' ||
    event.request.destination === 'document' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');

  if (isNavigation) {
    event.respondWith(
      fetch(event.request.url, { cache: 'no-cache' })
        .then((res) => {
          if (res.ok) {
            const cloneForReq = res.clone();
            const cloneForIndex = res.clone();
            caches.open(CACHE_NAME).then((c) => {
              c.put(event.request.url, cloneForReq);
              c.put(scoped('index.html'), cloneForIndex);
            });
          }
          return res;
        })
        .catch(() =>
          caches
            .match(event.request.url)
            .then((c) => c || caches.match(scoped('index.html')))
        )
    );
    return;
  }

  // Cache-first for immutable bundled audio MP3s, animal illustrations & hashed built assets
  if (
    (url.pathname.includes('/audio/') && !url.pathname.endsWith('/manifest.json')) ||
    url.pathname.includes('/animals/') ||
    url.pathname.includes('/assets/')
  ) {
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
