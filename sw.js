/* Only the public static shell is cached. Entries and settings stay in localStorage. */
'use strict';
const SCOPE = self.registration.scope;
const PREFIX = 'lift-toolkit-shell:' + SCOPE + ':';
const RELEASE = '3.0';
const CACHE = PREFIX + RELEASE;
const ASSETS = [
  'index.html', 'manifest.json', 'pwa.js', 'coach.js', 'review.js', 'workshops.js', 'review.css',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'
].map(path => new URL(path, SCOPE).href);
const INDEX = ASSETS[0];
const knownAssets = new Set(ASSETS);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Cache.addAll is atomic. Mixed or incomplete uploads must not replace a working shell.
    const cache = await caches.open(CACHE);
    const requests = ASSETS.map(url => {
      const path = url.slice(SCOPE.length);
      return new Request(url, {cache:'reload',integrity:SHELL_HASHES[path]||''});
    });
    await cache.addAll(requests);
    // No live page loads lazy code. Existing documents keep running their loaded
    // version, including unsaved inputs. Only the next navigation reads this shell.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
  })());
});
self.addEventListener('message', event => {
  if(event.data==='lift:version')event.source?.postMessage({type:'lift:version',version:RELEASE});
});
self.addEventListener('fetch', event => {
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  const location=new URL(url.pathname,url.origin).href;
  const key=req.mode==='navigate'&&(location===SCOPE||location===INDEX)?INDEX:knownAssets.has(location)?location:null;
  if(!key)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    return (await cache.match(key))||fetch(req);
  })());
});
// Generated from the release bytes. Refresh these after editing an asset.
const SHELL_HASHES = {
  "index.html": "sha256-oHP8G5fqVPFhk7iE2XiefbfSWRiOLOSktKnjttVaf3s=",
  "manifest.json": "sha256-lJOmn0MJa0EkcNycUFzmrSFPI+NWf+pqE7p/X2qXGjo=",
  "pwa.js": "sha256-N4R5wj7gYKQN3eD/pRvb87Lr0wtW/2PqI1Y7sBg9QlU=",
  "coach.js": "sha256-iCQOVlXv00w+BLx6Z2pnw4YgBZMLF8U2JACZBg9b3gk=",
  "review.js": "sha256-Mwqw6YiQxpjq8JACyscyIrd4Cgf5qSqz1tAeHJOyZzY=",
  "workshops.js": "sha256-q9TMtaxfRlwrZkfS30px/tPgjJak4Hmkm2FWsL+V8+U=",
  "review.css": "sha256-e2cTEnPN9FILwTw760ELN8Zv9skna3TJifYhd3Bc/Kw=",
  "icons/icon-192.png": "sha256-g3K4igQ5g6ar4mepY1taOw0wsXBvI8qgpoU4skAzpMY=",
  "icons/icon-512.png": "sha256-9ZBCLMHCDKI9CiRTRMuaahLhQdURKdv9pBHmoE+21sU=",
  "icons/maskable-512.png": "sha256-9ZBCLMHCDKI9CiRTRMuaahLhQdURKdv9pBHmoE+21sU=",
  "icons/apple-touch-icon.png": "sha256-9Z1rYlt943tySApKORvALIjy2Oo8sSex0aYgGT0HGGo="
};
