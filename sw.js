/* DANEGRAM offline application shell.
 * Cache only public, same-origin app-shell assets. Never cache authenticated API,
 * Supabase responses, messages, wallet data, payment responses, or user media.
 */
const SHELL_CACHE = 'danegram-shell-v1';
const SHELL_URLS = [
  '/',
  '/manifest.webmanifest',
  '/danegram-192.png',
  '/danegram-512.png',
  '/danegram-app-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // Cache each public shell resource independently so one missing icon does
    // not prevent installation of the offline application shell.
    await Promise.allSettled(SHELL_URLS.map(async path => {
      const response = await fetch(path, { cache: 'reload', credentials: 'same-origin' });
      if (response.ok && response.type === 'basic') {
        await cache.put(path, response);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith('danegram-shell-') && name !== SHELL_CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function refreshShellRequest(request, cacheKey) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      await cache.put(cacheKey, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin requests (including Supabase, payment,
  // analytics, media CDNs and external authentication providers).
  if (url.origin !== self.location.origin) return;

  // App navigation: return the cached public shell immediately when available,
  // and refresh it in the background. All user data remains fetched through the
  // app's normal authenticated data layer.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = await cache.match('/');
      const refresh = refreshShellRequest(request, '/').catch(() => null);
      if (cached) {
        event.waitUntil(refresh);
        return cached;
      }
      return (await refresh) || new Response(
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DANEGRAM offline</title><body><main><h1>DANEGRAM</h1><p>You are offline and this device has not cached the app yet. Connect to the internet once, then reopen DANEGRAM.</p></main></body></html>',
        { headers: { 'Content-Type': 'text/html; charset=utf-8' }, status: 503 }
      );
    })());
    return;
  }

  // Only cache the explicitly listed public app-shell files. Do not use a
  // broad same-origin cache rule: application endpoints can contain private data.
  if (SHELL_URLS.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = await cache.match(url.pathname);
      const refresh = refreshShellRequest(request, url.pathname).catch(() => null);
      if (cached) {
        event.waitUntil(refresh);
        return cached;
      }
      return (await refresh) || Response.error();
    })());
  }
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (_) { payload = { body: event.data ? event.data.text() : '' }; }
  const title = String(payload.title || 'DANEGRAM').slice(0, 80);
  const options = {
    body: String(payload.body || 'You have a new notification.').slice(0, 180),
    icon: '/danegram-192.png',
    badge: '/danegram-192.png',
    data: { url: typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/' },
    tag: payload.tag ? String(payload.tag).slice(0, 80) : 'danegram-notification'
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = event.notification.data && event.notification.data.url || '/';
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(new URL(target, self.location.origin).href);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(new URL(target, self.location.origin).href);
  })());
});
