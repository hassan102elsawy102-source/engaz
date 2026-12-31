/* إنجاز — Engaz | service-worker.js
   Caches the app shell so the app opens and works offline.
   Bump CACHE_VERSION whenever the shell files change. */

const CACHE_VERSION = 'engaz-v1.21.0';
const SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './favicon.ico',
  './icons/icon-192-v3.png',
  './icons/icon-512-v3.png',
  './icons/icon-maskable-512-v3.png',
  './icons/apple-touch-icon-v3.png',
  './assets/og-engaz.png',
  './fonts/noto-naskh-arabic.woff2',
  './fonts/aref-ruqaa-arabic.woff2',
  './fonts/playpen-arabic.woff2',
  /* his photos, one behind the countdown each time the focus screen opens */
  './assets/photos/photo-1.jpg',
  './assets/photos/photo-2.jpg',
  './assets/photos/photo-3.jpg',
  './assets/photos/photo-4.jpg',
  './assets/photos/photo-5.jpg',
  './assets/photos/photo-6.jpg',
  './assets/photos/photo-7.jpg',
  './assets/photos/photo-8.jpg',
  './assets/photos/photo-9.jpg',
  './assets/photos/photo-10.jpg',
  './assets/photos/photo-11.jpg',
  './assets/photos/photo-12.jpg',
  './assets/photos/photo-13.jpg',
  './assets/photos/photo-14.jpg',
  './assets/photos/photo-15.jpg',
  './assets/photos/photo-16.jpg',
  './assets/photos/photo-17.jpg',
  './assets/photos/photo-18.jpg',
  /* صورة التوقيع في الإعدادات */
  './assets/photos/owner-signature.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      /* cache:'reload' bypasses the browser's HTTP cache, so a deploy is never
         precached from a copy the page downloaded minutes ago. */
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never intercept third-party requests

  /* Navigations: network first, fall back to the cached shell when offline. */
  if (req.mode === 'navigate') {
    /* Only the app shell itself refreshes the cached shell. Other pages on this
       origin (admin.html) must never overwrite it, or the app would open the
       wrong page the next time it is offline. */
    const path = url.pathname;
    const isShellNav = path.endsWith('/') || path.endsWith('/index.html');
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (isShellNav && res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  /* Static assets: cache first, refreshed in the background so a stale copy
     can never stick around after a deploy. */
  const refresh = () => fetch(new Request(req, { cache: 'reload' })).then((res) => {
    if (res && res.status === 200 && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
    }
    return res;
  });
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        event.waitUntil(refresh().catch(() => {}));
        return hit;
      }
      return refresh().catch(() => hit);
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

/* ------------------------------- إشعارات ------------------------------- */
/* الإشعار بيوصل من الدالة اللي على السيرفر، والـ SW بيعرضه حتى لو التطبيق مقفول. */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  const title = data.title || 'إنجاز';
  const body = data.body || '';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: './icons/icon-192-v3.png',
      badge: './icons/icon-192-v3.png',
      dir: 'rtl',
      lang: 'ar',
      tag: data.tag || 'engaz',
      renotify: false,
      data: { url: data.url || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          try { client.navigate(target); } catch (e) {}
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
