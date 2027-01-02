importScripts("./js/shared/catalog.js");

const cachePrefix = "animal-architect-";
const cacheName = cachePrefix + "v252";
const files = [
  "./", "index.html", "manifest.webmanifest",
  "styles/shared/arrows.css", "js/play/camera.js", "js/play/animals.js", "styles/play/world.css", "assets/play-world.webp", "assets/build-outline.webp", "assets/play-animals.webp", "styles/shared/base.css", "styles/build/style.css", "styles/shared/glass.css", "styles/build/controls.css", "styles/build/board.css", "styles/build/chest.css", "styles/build/drag.css", "styles/build/assistance.css",
  "styles/shared/animal-layout.css", "js/shared/animal-layout.js", "js/shared/saved-animals.js",
  "js/shared/catalog.js", "js/shared/core.js", "js/build/board.js", "js/build/chest.js", "js/build/drag.js",
  "js/shared/piece-masks.js", "js/shared/piece-distance.js", "js/build/piece-hit-test.js",
  "js/shared/audio.js", "js/build/effects.js", "js/build/worlds.js", "js/build/assistance.js", "js/app.js",
  "assets/transport-wand.webp", "assets/chest-tray.webp", "assets/small-chest-closed.webp", "assets/small-chest-open.webp",
  "assets/trash.webp", "assets/worlds.webp", "assets/carousel-chevron.svg", "assets/welcome-splash.webp", "assets/welcome-jungle-bumble.webp",
  "assets/ear.webp", "assets/game-music.mp3", "assets/leopard-paw.webp", "assets/leopard-thumbs-up.webp",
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
