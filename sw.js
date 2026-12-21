/* Iron & Olive gym tracker — offline service worker */
const CACHE = 'iron-olive-v4';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './favicon.png'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(path, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('iron-olive-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Use the latest document on launch, with a bounded wait on weak gym Wi-Fi.
// The home screen and index.html share the same offline copy.
async function openTracker(request) {
  const cache = await caches.open(CACHE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const page = await fetch(request, {cache:'no-cache', signal:controller.signal});
    if (page.ok) {
      await cache.put('./', page.clone()).catch(() => {});
      return page;
    }
    return await cache.match('./') || page;
  } catch {
    return await cache.match('./') || await cache.match('./index.html') || Response.error();
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  if (req.mode === 'navigate') {
    e.respondWith(openTracker(req));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async cache => await cache.match(req) || fetch(req)));
});
