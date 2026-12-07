const CACHE = 'esquite-otito-v1';
const SHELL = [
  '/manifest.webmanifest', '/brand.png', '/icon-192.png', '/icon-512.png',
  '/products/coca-cola.webp', '/products/elote-entero.webp', '/products/tostitos.png',
  '/products/vaso-chico.jpg', '/products/vaso-grande.webp', '/products/vaso-mediano.png',
];
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch('/');
    await cache.put('/', page.clone());
    const html = await page.text();
    const appFiles = [...html.matchAll(/(?:src|href)="([^"]+\/assets\/[^"]+)"/g)].map((match) => match[1]);
    await cache.addAll([...SHELL, ...appFiles]);
  })());
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      void caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  }).catch(() => request.mode === 'navigate' ? caches.match('/') : Response.error())));
});
