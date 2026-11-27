importScripts("./catalog.js");

const cachePrefix = "animal-architect-";
const cacheName = cachePrefix + "v42";
const files = [
  "./", "index.html", "style.css", "catalog.js", "game.js", "manifest.webmanifest",
  "assets/chest.png", "assets/trash.svg", "assets/chest-clasp.png",
  ...scenes.flatMap(scene => [sceneImage(scene), sceneIcon(scene)]),
  ...[32, 180, 192, 512].map(size => "assets/jungle-icon-" + size + ".png"),
  ...trayKinds.flatMap(part => animalsForPart(part).map(animal => animalAsset(animal, part))),
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(removeOldCaches());
});

async function removeOldCaches() {
  const keys = await caches.keys();
  const oldCaches = keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName);
  await Promise.all(oldCaches.map(key => caches.delete(key)));
  await self.clients.claim();
}

const appFiles = new Set(files.map(file => new URL(file, self.location).href));
self.addEventListener("fetch", event => {
  const {request} = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const navigation = request.mode === "navigate";
  if (navigation || appFiles.has(request.url)) event.respondWith(cachedResponse(request, navigation));
});

async function cachedResponse(request, navigation) {
  const cache = await caches.open(cacheName);
  return (await cache.match(navigation ? "./" : request)) ?? fetch(request);
}
