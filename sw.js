/* 潮生刃：没网也能开。
   网页每次先向网站要最新的，四秒内没回音才用上次存下的，所以更新不会被旧文件卡住；
   引擎、字体、图片包这些带版本号、不会变的，存过一次就直接用。
   存不下、读不出都当没存过，照常走网络 */
const C = 'csr-1', IMG = 'img-adc71783.js', CORE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', IMG], PIC = /\/img-[0-9a-f]{8}\.js$/;
const CDN = ['cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const HOME = new URL('./', self.location).pathname;
const put = (k, q) => { if (!q.ok) return; const b = q.clone(); return caches.open(C).then(c => c.put(k, b)).catch(() => {}); };
const got = (k, o) => caches.open(C).then(c => c.match(k, o)).catch(() => undefined);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('csr-') && n !== C).map(n => caches.delete(n))))
    .then(() => caches.open(C)).then(async c => { for (const q of await c.keys()) if (PIC.test(new URL(q.url).pathname) && !q.url.endsWith('/' + IMG)) await c.delete(q); })
    .then(() => self.clients.claim(), () => self.clients.claim()));
});
/* 第一次打开时页面还没归这里管，用过的引擎和字体由页面报上来，补存一份 */
self.addEventListener('message', e => {
  if (e.data?.t !== 'keep' || !Array.isArray(e.data.u)) return;
  const u = e.data.u.filter(s => { try { return CDN.includes(new URL(s).hostname); } catch { return false; } }).slice(0, 200);
  e.waitUntil(Promise.allSettled(u.map(async s => { if (!await got(s)) await put(s, await fetch(s, { mode: 'cors' })); })));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url), nav = r.mode === 'navigate';
  /* 查版本、换新版(带 x-up)要直接问网站，不经过这里 */
  if (r.method !== 'GET' || r.headers.has('range') || r.headers.has('x-up')) return;
  let saved;
  if (CDN.includes(u.hostname) || u.origin === self.location.origin && PIC.test(u.pathname)) {
    const p = got(r.url).then(h => h || fetch(r).then(q => { saved = put(r.url, q); return q; }));
    e.waitUntil(p.then(() => saved, () => {}));
    e.respondWith(p);
    return;
  }
  if (u.origin !== self.location.origin || nav && u.pathname !== HOME && u.pathname !== HOME + 'index.html') return;
  const key = nav ? './' : r.url;
  const net = fetch(nav ? new Request(r.url, { cache: 'no-cache', redirect: 'manual' }) : r).then(q => { saved = put(key, q); return q; });
  e.waitUntil(net.then(() => saved, () => {}));
  e.respondWith(got(key, { ignoreSearch: nav }).then(h => h
    ? Promise.race([net.then(q => q.ok || q.type === 'opaqueredirect' ? q : h, () => h), new Promise(ok => setTimeout(() => ok(h), 4000))])
    : net));
});
