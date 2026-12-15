// Kata PWA & Web Push Service Worker
const CACHE_NAME = 'kata-pwa-v1';
const STATIC_SHELL_URLS = ['/manifest.json', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_SHELL_URLS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

// Preserve reliable Vite builds while keeping PWA offline launch & icons cached:
// - Never intercept /api/* or cross-origin requests
// - Network-first for HTML navigations and /assets/* bundles (prevents stale chunk mismatches)
// - Stale-while-revalidate for /manifest.json and /icon.svg
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match('/').then((cached) => cached || Response.error()))
    );
    return;
  }

  if (STATIC_SHELL_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  // Network-first with offline cache fallback for hashed Vite assets
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && url.pathname.startsWith('/assets/')) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

// Handle incoming Web Push notifications (even when browser/PWA is closed)
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || 'Kata • 習慣';
  const body = payload.body || 'Time to check in on your habits and daily tasks.';
  const targetUrl = payload.url || '/?view=habits';
  const icon = payload.icon || '/icon.svg';
  const badge = payload.badge || '/icon.svg';
  const tag = payload.tag || 'kata-habit-reminder';

  const options = {
    body,
    icon,
    badge,
    tag,
    renotify: true,
    vibrate: [120, 60, 120],
    data: {
      ...(payload.data && typeof payload.data === 'object' ? payload.data : {}),
      url: targetUrl,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Focus an existing Kata window or open the habit list on notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl = (event.notification.data && event.notification.data.url) || '/?view=habits';
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        try {
          const clientOrigin = new URL(client.url).origin;
          if (clientOrigin === self.location.origin && 'focus' in client) {
            return client.focus().then((focused) => {
              if (focused && 'navigate' in focused && focused.url !== targetUrl) {
                return focused.navigate(targetUrl).catch(() => focused);
              }
              return focused;
            });
          }
        } catch {
          // Ignore malformed client URLs
        }
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
