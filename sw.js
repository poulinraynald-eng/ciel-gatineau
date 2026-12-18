/* Un seul document hors ligne pour les deux adresses de l'application. */
var CACHE = 'ciel-gatineau-v181';
var ROOT = self.registration.scope;
var PAGE = ROOT + 'index.html';
var ICONS = [ROOT + 'icon-180.png', ROOT + 'icon-152.png'];
var serial = 0;

function onlinePage() {
  var ticket = ++serial;
  return fetch(PAGE + '?maj=' + Date.now(), { cache: 'no-store' }).then(function (response) {
    if (response.status !== 200 || response.redirected) { throw new Error('Page indisponible'); }
    return response.clone().text().then(function (html) {
      if (html.indexOf('Compagnon de télescope') < 0 || html.indexOf('var VERSION =') < 0 ||
          html.indexOf('</html>') < 0) { throw new Error('Page incomplète'); }
      return caches.open(CACHE).then(function (cache) {
        if (ticket === serial) { return cache.put(PAGE, response.clone()); }
      }).then(function () { return response; }, function () { return response; });
    });
  });
}
self.addEventListener('install', function (event) {
  event.waitUntil(onlinePage().then(function () {
    return caches.open(CACHE);
  }).then(function (cache) {
    return cache.match(PAGE).then(function (saved) {
      if (!saved) { throw new Error('Copie hors ligne indisponible'); }
      return cache.addAll(ICONS).catch(function () {});
    });
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') { return; }
  var key = req.url.split('?')[0].split('#')[0];
  if (ICONS.indexOf(key) !== -1) {
    event.respondWith(caches.open(CACHE).then(function (cache) {
      return cache.match(key);
    }).then(function (icon) { return icon || fetch(req); }, function () { return fetch(req); }));
    return;
  }
  if (key !== ROOT && key !== PAGE) { return; }
  var saved = caches.open(CACHE).then(function (cache) {
    return cache.match(PAGE);
  }).catch(function () { return null; });
  var live = onlinePage().catch(function () { return null; });
  event.waitUntil(live.then(function () {}));
  var timer;
  var delay = new Promise(function (resolve) { timer = setTimeout(function () { resolve(null); }, 4500); });
  event.respondWith(Promise.race([live, delay]).then(function (page) {
    clearTimeout(timer);
    if (page) { return page; }
    return saved.then(function (copy) { return copy || live; });
  }).then(function (page) {
    return page || new Response('Connexion indisponible. Réessaie avec le Wi-Fi.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }));
});
