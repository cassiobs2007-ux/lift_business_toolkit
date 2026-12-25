import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import http from 'node:http';
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL('../',import.meta.url));
const server=http.createServer(async(req,res)=>{
 try {
  const route=new URL(req.url,'http://localhost').pathname.replace(/^\/lift\//,'');
  const bytes=await fs.readFile(path.join(root,route===' ' || !route?'index.html':route));
  res.writeHead(200);res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const scope=origin+'/lift/';
const eventHandlers={};let claimed=false,networkCalls=0;
const liveCaches=new Map();
let skipped=false;const workerSelf={skipWaiting:async()=>{skipped=true},registration:{scope},location:{origin},clients:{claim:async()=>{claimed=true}},addEventListener:(event,fn)=>eventHandlers[event]=fn};
const realFetch=async req=>{networkCalls++;return fetch(req)};
const caches={
 keys:async()=>[...liveCaches.keys()],
 delete:async key=>liveCaches.delete(key),
 open:async key=>{
  if(!liveCaches.has(key))liveCaches.set(key,new Map());
  const map=liveCaches.get(key);
  return {addAll:async reqs=>{
    let results=await Promise.all(reqs.map(async req=>[req.url,await realFetch(req)]));
    if(results.some(([,r])=>!r.ok))throw Error('Unsuccessful response');
    for(const [url,response] of results)map.set(url,response);
  },match:async url=>map.get(url)?.clone()};
 }
};
const code=await fs.readFile(root+'/sw.js','utf8');
vm.runInNewContext(code,{self:workerSelf,URL,Request,caches,fetch:realFetch});
const dispatch=async(type,props={})=>{
 let promise;
 eventHandlers[type]({...props,waitUntil:p=>promise=p,respondWith:p=>promise=p});
 return promise?await promise:undefined;
};
await dispatch('install');
const cache=[...liveCaches.values()][0];
assert.equal(cache.size,18);
assert.equal(networkCalls,18);
console.log('PASS: all 18 required app assets fetched from actual HTTP server and stored by worker install logic');
liveCaches.set('other-app-cache',new Map());
liveCaches.set('lift-toolkit-shell:'+scope+':old',new Map());
await dispatch('activate');
assert(skipped);assert(claimed);assert(liveCaches.has('other-app-cache'));assert(!liveCaches.has('lift-toolkit-shell:'+scope+':old'));
console.log('PASS: activate claims clients and does not erase unrelated caches');
await new Promise(resolve=>server.close(resolve));
for(const url of [scope,scope+'?install=1',scope+'index.html']){
 const response=await dispatch('fetch',{request:{url,method:'GET',mode:'navigate'}});
 assert(response);assert((await response.text()).includes('<title>ProsperSeed</title>'));
}
for(const name of ['manifest.json','pwa.js','coach.js','review.css','review.js','workshops.js','language.js','walk.js','walk.css','setup.js','setup.css','icons/market.svg','icons/prosperseed.png','icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png','icons/apple-touch-icon.png']){
 const response=await dispatch('fetch',{request:{url:scope+name+(name==='manifest.json'?'':'?v=4.3'),method:'GET',mode:'cors'}});
 assert(response);assert((await response.arrayBuffer()).byteLength>0);
}
assert.equal(networkCalls,18);
assert.equal(await dispatch('fetch',{request:{url:origin+'/other/',method:'GET',mode:'navigate'}}),undefined);
assert.equal(await dispatch('fetch',{request:{url:'https://other.invalid/',method:'GET',mode:'navigate'}}),undefined);
assert.equal(await dispatch('fetch',{request:{url:scope+'index.html',method:'POST',mode:'navigate'}}),undefined);
console.log('PASS: entry URL and all assets available from simulated cache with HTTP server stopped; unrelated requests untouched');

// Smoke-test the client-side readiness script with a minimal service-worker API mock.
const clientCode=await fs.readFile(root+'/pwa.js','utf8');
const status={textContent:''}, win={isSecureContext:true};
const sw={controller:{},register:async (url,opts)=>{assert.equal(url,'./sw.js');assert.equal(opts.scope,'./');return {addEventListener(){},installing:null}},ready:Promise.resolve(),addEventListener(){}};
vm.runInNewContext(clientCode,{window:win,location:{protocol:'https:'},navigator:{serviceWorker:sw},document:{getElementById:id=>id==='lift-pwa-status'?status:null}});
await new Promise(resolve=>setImmediate(resolve));
assert.equal(status.textContent,'Ready to use offline on this device.');
console.log('PASS: readiness indicator is updated when service worker controls the app');
const insecure={isSecureContext:false}; vm.runInNewContext(clientCode,{window:insecure,location:{protocol:'file:'},navigator:{},document:{getElementById:id=>id==='lift-pwa-status'?status:null}});
assert(status.textContent.includes('HTTPS'));
console.log('PASS: direct file opening reports that PWA installation requires HTTPS');
