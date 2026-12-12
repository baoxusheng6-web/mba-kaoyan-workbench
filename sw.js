/* MBA 备考工作台 · 离线缓存 v19
   策略：
   - 页面导航：网络优先，2.5 秒未返回则用缓存（弱网下也能进）
   - 静态资源（data/*.js、sw 自身）：缓存优先 + 后台更新
   改数据文件后请把 index.html 里的 VER 与下面的 VERSION 一起递增
*/
var VERSION = 'v19';
var CACHE = 'mba-wb-' + VERSION;
var SHELL = ['./', './index.html'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(SHELL).catch(function () {});
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (x) { return; }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(new Promise(function (resolve) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        caches.match('./index.html').then(function (m) {
          if (m) { settled = true; resolve(m); }
        });
      }, 2500);

      fetch(req).then(function (r) {
        if (settled) return;
        settled = true; clearTimeout(timer);
        if (r && r.status === 200) {
          var c = r.clone();
          caches.open(CACHE).then(function (x) { x.put(req, c); });
        }
        resolve(r);
      }).catch(function () {
        if (settled) return;
        settled = true; clearTimeout(timer);
        caches.match(req).then(function (m) { return m || caches.match('./index.html'); })
          .then(function (m) {
            resolve(m || new Response('<h3>离线，且本地无缓存</h3>', {
              status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
            }));
          });
      });
    }));
    return;
  }

  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (r) {
      if (r && r.status === 200) {
        var c = r.clone();
        caches.open(CACHE).then(function (x) { x.put(req, c); });
      }
      return r;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
