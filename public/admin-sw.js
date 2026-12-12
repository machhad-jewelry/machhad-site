// Service worker لتطبيق الإدارة: يخزّن صفحة offline.html فقط ويعرضها عند انقطاع الإنترنت أثناء التنقل.
// عمدًا لا يخزّن أي بيانات أو طلبات API (أسعار/مخزون/مبيعات لازم تكون حيّة دائمًا، وكاش قديم بالـ POS خطر).
const CACHE = "machhad-admin-offline-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add("/offline.html")));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
});
