// Cache public build assets only. No Firestore results, auth, guest payloads,
// share tokens or query strings. Each installed path owns its own caches.
const prefix = "covert-gift:" + self.registration.scope + ":",
  cacheName = prefix + revision;
const url = (s) => new URL(s, self.registration.scope).href;
const allowed = new Set(files.map(url));
const optional = new Set(
  ["vision-det.bin", "vision-rec.bin", "vision-runtime.wasm"].map(url),
);
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll(
          files
            .filter((f) => !optional.has(url(f)))
            .map(
              (f) =>
                new Request(url(f), {
                  cache: "reload",
                  credentials: privateLab ? "same-origin" : "omit",
                  redirect: "error",
                }),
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
  if (optional.has(req.url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName);
        const hit = await cache.match(req);
        if (hit) return hit;
        const response = await fetch(req);
        if (
          response.status === 200 &&
          !response.redirected &&
          response.type === "basic"
        ) {
          try {
            await cache.put(req, response.clone());
          } catch {
            /* Cache can be full on a phone. */
          }
        }
        return response;
      })(),
    );
    return;
  }
  event.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(req.url)) || fetch(req)),
  );
});
