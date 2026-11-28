const C='covert-v13-release-1';
const SDK='covert-firebase-sdk-10.14.1';
const shell=['./','./index.html','./manifest.webmanifest','./icon.png','./firebase-sync.mjs','./sync-core.mjs','./shared-core.mjs','./guest-core.mjs','./guest-qr.mjs'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(shell.map(x=>new Request(x,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('covert-')&&k!==C&&k!==SDK).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function serve(request){
 const cache=await caches.open(C);
 try {
  const response=await fetch(request);
  if(response.ok){try{await cache.put(request,response.clone());}catch(_){} return response;}
  if(response.status<500)return response;
 }catch(_){}
 const saved=await cache.match(request);
 if(saved)return saved;
 if(request.mode==='navigate'&&!new URL(request.url).pathname.endsWith('/guest.html')){const page=await cache.match('./index.html');if(page)return page;}
 return Response.error();
}
function sdkRequest(request){const u=new URL(request.url);return request.method==='GET'&&u.origin==='https://www.gstatic.com'&&/^\/firebasejs\/10\.14\.1\/[a-zA-Z0-9._-]+\.js$/.test(u.pathname)&&!u.search;}
async function sdk(request){const cache=await caches.open(SDK);const saved=await cache.match(request);if(saved)return saved;const response=await fetch(request);if(response.ok&&response.type!=='opaque')await cache.put(request,response.clone()).catch(()=>{});return response;}
self.addEventListener('fetch',e=>{if(sdkRequest(e.request))e.respondWith(sdk(e.request));else if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(serve(e.request));});

const root='https://www.gstatic.com/firebasejs/10.14.1/';
const sdkFiles=['firebase-app.js','firebase-auth.js','firebase-firestore.js'];
async function warm(){const c=await caches.open(SDK);const seen=new Set();async function visit(url){if(seen.has(url))return;seen.add(url);const req=new Request(url,{mode:'cors',credentials:'omit'});if(!sdkRequest(req))throw Error('Unexpected SDK dependency');let r=await c.match(req);if(!r){r=await fetch(req);if(!r.ok||r.type==='opaque')throw Error('SDK download failed');await c.put(req,r.clone());}const source=await r.text();const deps=[...source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["']([^"']+)["']/g)].map(m=>m[1]).filter(x=>x.startsWith('.')||x.startsWith('https:'));await Promise.all(deps.map(x=>visit(new URL(x,url).href)));}await Promise.all(sdkFiles.map(x=>visit(root+x)));}

self.addEventListener('message',e=>{if(e.data==='warm-sdk')e.waitUntil(warm().catch(()=>{}));});
