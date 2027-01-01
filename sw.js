const CACHE_NAME = 'alalmie-store-v94';
const STATIC_ASSETS = [
  './',
  './index.html',
  './styles.css?v=60', // the same numbers as in index.html
  './svc-ar.js?v=1',
  './app.js?v=84',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './manifest.json',
  './fonts/cairo-arabic.woff2',
  './fonts/cairo-latin.woff2'
];

self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(STATIC_ASSETS);
    })
  );
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_NAME; })
            .map(function(k) { return caches.delete(k); })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function(e) {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', function(e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  function keep(response) {
    if (response.ok) {
      var copy = response.clone();
      caches.open(CACHE_NAME).then(function(cache) { cache.put(e.request, copy); });
    }
    return response;
  }
  // pictures and fonts: the kept copy at once (a new version of the store starts with an empty box, see activate)
  // styles.css?v= and app.js?v=: the kept copy at once, and checked in the background for the next visit
  var still = /\/(logos|fonts)\//.test(url.pathname), numbered = /^\?v=\d+$/.test(url.search);
  if (still || numbered) {
    e.respondWith(caches.match(e.request).then(function(hit) {
      if (!hit) return fetch(e.request).then(keep);
      if (numbered) e.waitUntil(fetch(e.request).then(keep).catch(function() {}));
      return hit;
    }));
    return;
  }
  // the page itself: always the newest, the kept copy only without internet
  e.respondWith(
    fetch(e.request).then(keep).catch(function() {
      return caches.match(e.request);
    })
  );
});
