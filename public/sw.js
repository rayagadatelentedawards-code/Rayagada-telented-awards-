const CACHE_NAME = 'rta-pwa-v7';
const CORE_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

async function isRealAppHtml(res) {
  try {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html')) return false;
    const text = await res.clone().text();
    // Never cache Render's "Service Waking Up" screen over our real app shell
    return text.includes('id="root"') && text.includes('Rayagada Talented Awards');
  } catch {
    return false;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/uploads/') ||
    url.pathname.startsWith('/.well-known/') ||
    url.pathname === '/download-apk' ||
    url.pathname.endsWith('.apk') ||
    url.pathname === '/robots.txt' ||
    url.pathname === '/sitemap.xml' ||
    url.pathname === '/llms.txt' ||
    url.pathname === '/privacy-policy' ||
    url.pathname === '/terms'
  ) return;

  // Network-First for HTML navigation so newly deployed features (like 3D Auditorium) appear immediately,
  // with fast fallback to cached shell if offline or server is waking up.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('/').then((cached) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        return fetch(request, { cache: 'no-store', signal: controller.signal })
          .then(async (res) => {
            clearTimeout(timer);
            if (res && res.status === 200 && (await isRealAppHtml(res))) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put('/', copy)).catch(() => {});
              return res;
            }
            return cached || res;
          })
          .catch(() => {
            clearTimeout(timer);
            return cached || fetch(request);
          });
      })
    );
    return;
  }

  // Immutable hashed assets (/assets/index-*.js) & static files
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const ct = res.headers.get('content-type') || '';
            if (!ct.includes('text/html')) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, copy)).catch(() => {});
            }
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/#/seasons';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) return client.navigate(targetUrl).catch(() => client);
          return client;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return null;
    })
  );
});
