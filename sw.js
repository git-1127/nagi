'use strict';

/* オフラインで開けるようにする（要件定義書 N6）。
   ネットにつながるときは新しいファイルを取りに行き、取れたら手元にも残す。
   つながらないときは、手元に残したファイルで開く。 */
const CACHE = 'nagi-1.23'; // app.js の APP_VERSION と同じ番号にそろえる（要件定義書の版の番号）
const FILES = [
  './',
  'index.html',
  'style.css',
  'sky.js',
  'bgm.js',
  'app.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // 古い版の手元のファイルを片付ける
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      // ?t=05:30 などが付いていても、同じページとして手元のファイルを使う
      .catch(() => caches.match(req, { ignoreSearch: true })),
  );
});
