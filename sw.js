/* Gold Recovery Calculator - offline service worker.
   Change CACHE (e.g. grc-v3) whenever you replace the app files so phones pick up the new version. */
var CACHE = 'grc-v2';
var CORE = ['./', 'index.html'];                                                   // must be saved or install fails
var EXTRA = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']; // nice to have

function fresh(u) { return new Request(u, { cache: 'reload' }); }                   // skip the browser's HTTP cache

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) { return c.add(fresh(u)); })).then(function () {
        return Promise.all(EXTRA.map(function (u) { return c.add(fresh(u)).catch(function () { }); }));
      });
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

// Cache first (instant + works offline); quietly refresh the saved copy when online.
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return null; });
      e.waitUntil(net);
      if (cached) return cached;
      return net.then(function (r) {
        return r || caches.match('index.html').then(function (x) { return x || caches.match('./'); });
      });
    })
  );
});
