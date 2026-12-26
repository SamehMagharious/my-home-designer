// Keeps the floors on this device, so a second visit opens at once. Build 60ce1d05
const BOX = 'home-designer';
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      await clients.claim();
      try {
        const keep = new Set(
            (await (await fetch('files.json', { cache: 'no-store' })).json()).map(
              (u) => new URL(u, registration.scope).href,
            ),
          ),
          c = await caches.open(BOX);
        for (const q of await c.keys()) if (q.url.includes('/data/') && !keep.has(q.url)) await c.delete(q);
      } catch {}
    })(),
  ),
);
addEventListener('fetch', (e) => {
  const u = e.request.url;
  if (e.request.method !== 'GET' || !u.startsWith(registration.scope) || !/\/data\/[^?]+\?v=/.test(u)) return;
  e.respondWith(
    (async () => {
      const c = await caches.open(BOX),
        had = await c.match(u);
      if (had) return had;
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(c.put(u, r.clone()).catch(() => {}));
      return r;
    })(),
  );
});
