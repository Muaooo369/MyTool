/* 工具管理器 Service Worker
   策略:同網站的檔案一律「先連網抓最新,抓不到才用快取」。
   這樣你上傳新的 tools.json 或更新任何工具後,連網時一定看到新版;離線時仍能開啟上次的內容。
   改版時只要改下面的 CACHE 名稱,舊快取會自動清掉。 */
const CACHE = 'toolmgr-v1.2';
const PRECACHE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return Promise.all(PRECACHE.map(function(u){
        return c.add(new Request(u, {cache:'reload'})).catch(function(){});
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){ return k!==CACHE; }).map(function(k){ return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  const req = e.request;
  if(req.method!=='GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if(url.origin!==location.origin) return;

  /* tools.json 管理頁會加 ?_=時間 避免快取,這裡統一用不含參數的網址當快取鍵 */
  const key = /\/tools\.json$/.test(url.pathname) ? url.origin+url.pathname : req.url;

  e.respondWith(
    fetch(req.url, {cache:'no-cache'}).then(function(res){
      if(res.ok && res.type==='basic'){
        const copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(key, copy); });
      }
      return res;
    }).catch(function(){
      return caches.match(key, {ignoreSearch:true}).then(function(hit){
        if(hit) return hit;
        if(req.mode==='navigate'){
          return caches.match('./').then(function(h){ return h || caches.match('index.html'); }).then(function(h){ return h || Response.error(); });
        }
        return Response.error();
      });
    })
  );
});
