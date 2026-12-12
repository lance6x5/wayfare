/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// Service worker: the app keeps working offline after the first visit.
// Hand-written, no dependencies.
// - App shell: precached on install (the list below; tests/unit/sw.test.js
//   checks it matches the files on disk).
// - Same-origin GET requests are network-first, so a running local server
//   always wins; the cache is the fallback when the network is gone.
// - Caches from earlier versions are deleted on activate.

// Bump when the app shell changes in a way that must not mix with old files.
const VERSION = "0.2.0";
const CACHE = `wayfare-shell-${VERSION}`;

// PRECACHE-START
const PRECACHE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icons/icon.svg",
  "fonts/barlow-latin-400-normal.woff2",
  "fonts/barlow-latin-600-normal.woff2",
  "fonts/barlow-condensed-latin-600-normal.woff2",
  "fonts/barlow-condensed-latin-800-normal.woff2",
  "src/ui/styles.css",
  "src/ui/effects.js",
  "src/ui/icons.js",
  "src/app/context.js",
  "src/app/dom.js",
  "src/app/main.js",
  "src/app/store.js",
  "src/app/views/data-view.js",
  "src/app/views/log-view.js",
  "src/app/views/report-view.js",
  "src/app/views/vehicles-view.js",
  "src/app/views/year-view.js",
  "src/core/backup.js",
  "src/core/csv.js",
  "src/core/dates.js",
  "src/core/distance.js",
  "src/core/milestones.js",
  "src/core/model.js",
  "src/core/numbers.js",
  "src/core/storage.js",
  "src/core/summary.js",
  "src/core/trip.js",
  "src/core/types.js",
  "src/core/validate.js",
  "src/core/version.js",
];
// PRECACHE-END

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("wayfare-shell-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(request));
});

/** @param {Request} request */
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached =
      (await cache.match(request, { ignoreSearch: true })) ??
      (request.mode === "navigate" ? await cache.match("index.html") : undefined);
    return cached ?? new Response("Wayfare is offline, and this page isn't saved on this device yet.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
