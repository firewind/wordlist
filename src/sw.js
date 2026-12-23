// 离线支持：安装时存好全部文件；之后先用本地副本，联网时在后台更新
const CACHE = 'wordlist-/*VERSION*/';
const FILES = ['./', 'more.txt', 'manifest.webmanifest', 'icon-180.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name.startsWith('wordlist-') && name !== CACHE).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(caches.match(event.request, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)));
});
