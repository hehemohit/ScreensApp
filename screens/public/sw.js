// The screens' own cache: the page and its fonts, so a screen reloaded while
// the venue's internet is down still draws (the kept stage is in
// localStorage, feed.ts). AMS is never cached -- a stale stage is worse than a
// red dot -- and nor is the opener: a video is fetched in ranges a cache
// cannot hold, and the vendor keeps their own copy of it.
const CACHE = 'df26-screens-v2';
const SHELL = ['/', '/fonts/gsd-r.woff2', '/fonts/gsd-b.woff2', '/fonts/open-sans-latin.woff2'];

// Everything the build made -- the scripts, the train, the rail, every DevFest
// shape -- fetched on install from the build's own list (vite.config.ts), not
// as each is first used: a shape first wanted after the internet went would
// otherwise never come. The shell alone if the list cannot be had.
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => fetch('/precache.json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : SHELL))
    .catch(() => SHELL)
    .then((files) => c.addAll(files))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) return;
  if (req.mode === 'navigate') {
    // The page itself: the network first, so a deploy lands; the cache when there is no network.
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      void caches.open(CACHE).then((c) => c.put('/', copy));
      return res;
    }).catch(() => caches.match('/')));
    return;
  }
  // Fingerprinted scripts and the fonts never change under one name: the cache first.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); void caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
