/* Offline-first app shell. Transactions are stored by the existing toolkit,
   separately in localStorage; this cache contains static files only. */
'use strict';
const SCOPE = self.registration.scope;
const PREFIX = 'lift-toolkit-shell:' + SCOPE + ':';
const CACHE = PREFIX + 'v2';
const ASSETS = [
  'index.html', 'manifest.json', 'pwa.js', 'coach.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'icons/apple-touch-icon.png'
].map(path => new URL(path, SCOPE).href);
const INDEX = ASSETS[0];
const knownAssets = new Set(ASSETS);

self.addEventListener('install', event => {
  // An incomplete release never replaces the previous installed version.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url => new Request(url, {cache:'reload'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Only intercept this app's files and its two entry URLs.
  const location = new URL(url.pathname, url.origin).href;
  const key = req.mode === 'navigate' && (location === SCOPE || location === INDEX)
    ? INDEX : knownAssets.has(location) ? location : null;
  if (!key) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key);
    return cached || fetch(req);
  })());
});
