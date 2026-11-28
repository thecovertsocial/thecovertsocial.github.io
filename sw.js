const C='covert-v11-rc7-connected';
const shell=['./','./index.html','./manifest.webmanifest','./icon.png','./firebase-sync.mjs','./sync-core.mjs'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(shell)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('covert-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function serve(request){
 const cache=await caches.open(C);
 try {
  const response=await fetch(request);
  if(response.ok){try{await cache.put(request,response.clone());}catch(_){} return response;}
  if(response.status<500)return response;
 }catch(_){}
 const saved=await cache.match(request);
 if(saved)return saved;
 if(request.mode==='navigate'){const page=await cache.match('./index.html');if(page)return page;}
 return Response.error();
}
function sdkRequest(request){const u=new URL(request.url);return request.method==='GET'&&u.origin==='https://www.gstatic.com'&&/^\/firebasejs\/10\.14\.1\/[a-zA-Z0-9._-]+\.js$/.test(u.pathname)&&!u.search;}
async function sdk(request){const cache=await caches.open(C);const saved=await cache.match(request);if(saved)return saved;const response=await fetch(request);if(response.ok&&response.type!=='opaque')await cache.put(request,response.clone()).catch(()=>{});return response;}
self.addEventListener('fetch',e=>{if(sdkRequest(e.request))e.respondWith(sdk(e.request));else if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(serve(e.request));});
