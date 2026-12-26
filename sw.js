const revision="f3377ed95b67547877d2",files=["./","./app.js","./app.webmanifest","./apple-touch-icon.png","./catalog.bin","./eng.traineddata.gz","./fraunces.woff2","./gift-labels.js","./guest.html","./icon-192.png","./icon.png","./index.html","./label-core.js","./label-worker.js","./lounge.webp","./manifest.webmanifest","./manrope.woff2","./module-2QCNPQHP.js","./module-2TU2MKXH.js","./module-7OXYK5RB.js","./module-AXKJ2246.js","./module-CCFZTSLK.js","./module-EAHOLGHT.js","./module-KCDOQ3AZ.js","./module-M65BFN4S.js","./module-TLKWBZJE.js","./module-V3FSZ45K.js","./style.css"];
// Cache public build assets only. No Firestore results, auth, guest payloads,
// share tokens or query strings. Each installed path owns its own caches.
const prefix = "covert-gift:" + self.registration.scope + ":",
  cacheName = prefix + revision;
const url = (s) => new URL(s, self.registration.scope).href;
const allowed = new Set(files.map(url));
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll(
          files.map(
            (f) =>
              new Request(url(f), { cache: "reload", credentials: "omit" }),
          ),
        ),
      ),
  );
});
// A new version waits for running tabs to close. Never reload an editor mid-save.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all(
        (await caches.keys())
          .filter((k) => k.startsWith(prefix) && k !== cacheName)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (
    req.method !== "GET" ||
    req.headers.has("Authorization") ||
    !allowed.has(req.url)
  )
    return;
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(req.url)) || fetch(req)),
  );
});
