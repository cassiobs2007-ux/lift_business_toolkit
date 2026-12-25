/* Only the public static shell is cached. Entries and settings stay in localStorage. */
'use strict';
const SCOPE = self.registration.scope;
const PREFIX = 'lift-toolkit-shell:' + SCOPE + ':';
const RELEASE = '4.3';
const CACHE = PREFIX + RELEASE;
const ASSETS = [
  'index.html', 'manifest.json', 'pwa.js', 'coach.js', 'review.js', 'workshops.js', 'review.css', 'walk.css', 'language.js', 'walk.js',
  'setup.js', 'setup.css', 'icons/market.svg', 'icons/prosperseed.png',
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
  "index.html": "sha256-aFrcTue2quZYFo0Uj3dduP7cHbmvr0Rr/YpW8fYPr+M=",
  "manifest.json": "sha256-+2ct3g7hYFFyGLHp8FUml2pcFnsIQiXnrAf6owB5v+U=",
  "pwa.js": "sha256-M4pVNZfSbeSyUmEd48j8mvi0mffT+eSHwINt45FnL+Y=",
  "coach.js": "sha256-c2HpxGDsy1K0k2tcwn/wN8HF4pyeKgpN6fKSWdJbVqI=",
  "review.js": "sha256-sNKUOIr0g1bN6enRgkHVBfnSNLmZ+PRFMpdsGyBkdmk=",
  "workshops.js": "sha256-bI730xAHnMr1V9tkCkCeKkuBswQFhvKttEYZ9cCKgZU=",
  "review.css": "sha256-e2cTEnPN9FILwTw760ELN8Zv9skna3TJifYhd3Bc/Kw=",
  "walk.css": "sha256-qs1q+mMjLwNGv6P2fbNxK2pJ7DQUSxkI2XSJ8ArmOKs=",
  "language.js": "sha256-cA4WGbQNzTsm3nOF8tY66638W+SrSOlmQ2Pr/WKEm7k=",
  "walk.js": "sha256-pvsGgWu6pUnY3c+gHRCHEQEGoG2bMFFTWs88CeTuPV0=",
  "setup.js": "sha256-3Qx64CNqwCb93G1Y8HpO0EkH2eqMzUlRJBIAxLb1wew=",
  "setup.css": "sha256-T/SF+EX8MDYfprB8H1fy4cUsw9Yk91irjrf2iUpZXQY=",
  "icons/market.svg": "sha256-Z6y92Dc0SuPI/Ylcv0t/EDN20Q/bXFh2btDsLS9o4R8=",
  "icons/prosperseed.png": "sha256-cwkw78d1Yim4JqadKwpCVjF7Vn5DQxcYpkGmbiZCEuA=",
  "icons/icon-192.png": "sha256-h2J1qzdAv+2bpb1i1EzQvYIGDXqXt55y1vYi1KBILPo=",
  "icons/icon-512.png": "sha256-pdmdINjbcUnu+i8nKsI+n3pUvW0bgAXdKpd7VgLuzdc=",
  "icons/maskable-512.png": "sha256-GepdUij8vn3WRDlusX+BAYWxNq1hB1yVPMHMsxKAs+k=",
  "icons/apple-touch-icon.png": "sha256-HUJ4gVFzDW8M3LQ7bHtl3Di5OmJy92xhRf/TyKHY4MQ="
};
