const CACHE_PREFIX = `free-grid:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}__BUILD_VERSION__`;
const SHELL = new URL("index.html", self.registration.scope).href;
const ASSETS = [
  "index.html",
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "social-preview.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS.map((asset) =>
        new Request(new URL(asset, self.registration.scope), { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
        .map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (request.method !== "GET" || url.origin !== scope.origin ||
      !url.pathname.startsWith(scope.pathname)) return;
  const shell = url.pathname === scope.pathname || url.pathname === scope.pathname + "index.html";
  if (request.mode === "navigate" && !shell) return;
  event.respondWith(
    caches.open(CACHE_NAME)
      .then((cache) => cache.match(shell ? SHELL : request, { ignoreSearch: true }))
      .then((cached) => cached || fetch(request)),
  );
});
