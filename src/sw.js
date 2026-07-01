// sw.js — offline app-shell cache for the hosted-PWA distribution (brief §7, Phase 4).
// The single-file build (Scriptable / file://) never registers a SW, so this is inert there.
// CACHE is stamped with a content hash of the built HTML at build time, so every shipped
// change yields a new cache name -> the updated SW re-caches and `activate` prunes the old.
const CACHE = '__ATLAS_CACHE__';
const SHELL = [
  './', './index.html', './atlas.html', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      // ignore individual misses (e.g. a PNG not present) so install still succeeds
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit || fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./atlas.html')) // navigation fallback when offline
    )
  );
});
