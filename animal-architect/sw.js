importScripts("./js/catalog.js");

const cachePrefix = "animal-architect-";
const cacheName = cachePrefix + "v172";
const files = [
  "./", "index.html", "manifest.webmanifest",
  "styles/style.css", "styles/controls.css", "styles/board.css", "styles/chest.css", "styles/drag.css", "styles/assistance.css",
  "js/catalog.js", "js/core.js", "js/board.js", "js/chest.js", "js/drag.js",
  "js/piece-masks.js", "js/piece-hit-test.js",
  "js/audio.js", "js/effects.js", "js/worlds.js", "js/assistance.js", "js/game.js",
  "assets/chest-tray.png", "assets/small-chest-closed.webp", "assets/small-chest-open.webp",
  "assets/trash.svg", "assets/egg.svg", "assets/carousel-chevron.svg", "assets/welcome-splash.png", "assets/welcome-jungle-bumble.png",
  "assets/audio-on.svg", "assets/audio-off.svg", "assets/game-music.mp3", "assets/leopard-paw.png",
  ...scenes.flatMap(scene => [sceneImage(scene), sceneIcon(scene)]),
  ...[32, 180, 192, 512].map(size => "assets/animal-architect-icon-" + size + ".png"),
  ...trayKinds.flatMap(part => animalNames.map(animal => animalAsset(animal, part))),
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
  const cached = await cache.match(navigation ? "./" : request);
  if (!cached) return fetch(request);
  const range = request.headers.get("range");
  if (!range || !request.url.endsWith("/assets/game-music.mp3")) return cached;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return fetch(request);
  const media = await cached.arrayBuffer();
  const start = match[1] ? Number(match[1]) : Math.max(0, media.byteLength - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), media.byteLength - 1) : media.byteLength - 1;
  if (start > end) {
    return new Response(null, {status: 416, headers: {"Content-Range": "bytes */" + media.byteLength}});
  }
  return new Response(media.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Range": "bytes " + start + "-" + end + "/" + media.byteLength,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
