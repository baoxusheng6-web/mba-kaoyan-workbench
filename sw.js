/* MBA 备考工作台 · 离线缓存 v19
   策略：
   - 页面导航：网络优先，2.5 秒未返回则用缓存（弱网下也能进）
   - 静态资源（data/*.js、sw 自身）：缓存优先 + 后台更新
   - 图标与 manifest 计入首屏壳，装到桌面后即使断网也有图标
   改数据文件后请把 index.html 里的 VER 与下面的 VERSION 一起递增
*/
var VERSION = 'v24';
var CACHE = 'mba-wb-' + VERSION;
var SHELL = ['./', './index.html', './manifest.json',
             './icons/icon-180.png', './icons/icon-192.png',
             './icons/icon-512.png', './icons/icon-maskable-512.png'];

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
    /* 严格网络优先：宁可等，也不要把旧版页面交给用户（旧版曾导致修了却看不到） */
    e.respondWith(
      fetch(req, { cache: 'reload' }).then(function (r) {
        if (r && r.status === 200) {
          var c = r.clone();
          caches.open(CACHE).then(function (x) { x.put(req, c); });
        }
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('./index.html'); })
          .then(function (m) {
            return m || new Response('<h3>离线，且本地无缓存</h3>', {
              status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
            });
          });
      })
    );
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
