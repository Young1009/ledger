// 口袋記帳本：離線快取。更新網站時把版本號 +1。
const CACHE = "pocket-ledger-v4-9-0";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
const NET_WAIT = 3000; // 訊號差時最多等 3 秒，之後先用手機裡的版本
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // 自己的頁面：先抓網路（拿到最新版）；沒網路或 3 秒沒回應就先用快取，網路回來後照樣更新快取
  if (url.origin === location.origin) {
    const net = fetch(req, { cache: "no-cache" }).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    });
    e.waitUntil(net.catch(() => {}));
    const cached = () => caches.match(req).then(r => r || caches.match("index.html"));
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fin = r => { if (!done && r) { done = true; resolve(r); } };
      const timer = setTimeout(() => cached().then(r => { if (r) fin(r); }), NET_WAIT);
      net.then(r => { clearTimeout(timer); fin(r); })
         .catch(() => { clearTimeout(timer); cached().then(r => fin(r || Response.error())); });
    }));
    return;
  }
  // 字型與雲端同步程式庫：先用快取（雲端資料本身不快取）
  if (url.host === "fonts.googleapis.com" || url.host === "fonts.gstatic.com" || (url.host === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/"))) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
    })));
  }
});
