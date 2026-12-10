const scope = self.registration.scope;
const prefix = "pereira2050-web:" + scope + ":";
const cacheName = prefix + "VERSION_DEL_BUILD";
const files = /* RUTAS */ [];
const precache = new Set(files.map((file) => new URL(file, scope).href));
const index = new URL("index.html", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(
    [...precache].map((url) => new Request(url, { cache: "reload" })),
  )));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const page = url.origin + url.pathname;
  if (request.mode === "navigate" && (page === scope || page === index)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(index)) ?? fetch(request)));
  } else if (precache.has(url.href)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(request)) ?? fetch(request)));
  }
});
