/* Réservé au prototype ergonomique, y compris ses liens de mise à jour. */
var page = self.registration.scope;
var bucket = 'ciel-ergonomie-offline-v1';
var latest = 0;
function refresh(url) {
  var ticket = ++latest;
  return fetch(url, {cache:'no-store', credentials:'same-origin'}).then(function(r) {
    if (r.status !== 200 || r.redirected || !/text\/html/i.test(r.headers.get('Content-Type') || '')) throw Error('Réponse invalide');
    return r.clone().text().then(function(html) {
      if (html.indexOf('id="proto-resume"') < 0 || !/<title>Compagnon de télescope — Prototype 3\.[0-9.]+<\/title>/.test(html) || !/<\/html>\s*$/i.test(html)) throw Error('Page incomplète');
      return caches.open(bucket).then(function(c) {
        if (ticket === latest) return c.put(page,r.clone());
      }).catch(function(){}).then(function(){return r;});
    });
  });
}
function saved(){
  return caches.open(bucket).then(function(c){return c.match(page);}).catch(function(){return null;});
}
self.addEventListener('install',function(e){
  e.waitUntil(refresh(page+'?maj='+Date.now()).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('fetch',function(e){
  var req=e.request;
  if(req.method!=='GET'||req.mode!=='navigate'||req.url.split(/[?#]/)[0]!==page)return;
  var backup=saved(), online=refresh(req.url);
  e.waitUntil(online.then(function(){},function(){}));
  e.respondWith(new Promise(function(resolve,reject){
    var timer=setTimeout(function(){backup.then(function(r){if(r)resolve(r);});},4500);
    online.then(function(r){clearTimeout(timer);resolve(r);},function(err){
      clearTimeout(timer);
      backup.then(function(r){if(r)resolve(r);else reject(err);});
    });
  }));
});
