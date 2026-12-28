// Offline support. The first visit saves every page and file the site needs
// (listed in offline-files.json); after that the site opens without internet.
// Online, pages always come fresh from the network and the saved copy is updated,
// so a change on the site shows up at once. Progress stays in the browser as before.

const LIST = 'offline-files.json';
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
let version = 'v0';

async function saveAll() {
  const res = await fetch(LIST, { cache: 'no-store' });
  const list = await res.json();
  version = list.version;
  const cache = await caches.open(`itc-${list.version}`);
  // a few at a time, so a phone on a slow line isn't flooded
  const queue = [...list.files];
  const worker = async () => {
    while (queue.length) {
      const f = queue.shift();
      try { const r = await fetch(f, { cache: 'no-cache' }); if (r.ok) await cache.put(f, r); } catch { /* try again next time */ }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  const keep = `itc-${list.version}`;
  for (const k of await caches.keys()) if (k.startsWith('itc-') && k !== keep && k !== 'itc-fonts') await caches.delete(k);
}

self.addEventListener('install', (e) => { e.waitUntil(saveAll().catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });

// the page asks for a fresh save after a change on the site
self.addEventListener('message', (e) => { if (e.data === 'refresh-offline') e.waitUntil(saveAll().catch(() => {})); });

async function fromCache(req) {
  const keys = (await caches.keys()).filter((k) => k.startsWith('itc-') && k !== 'itc-fonts');
  for (const k of keys) {
    const c = await caches.open(k);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
  }
  return null;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (FONTS.test(req.url)) {
    // fonts: the saved copy first, they never change
    e.respondWith(caches.open('itc-fonts').then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      c.put(req, r.clone());
      return r;
    }).catch(() => Response.error()));
    return;
  }
  if (url.origin !== location.origin) return;
  // the site's own files: fresh from the network, saved copy when offline
  e.respondWith((async () => {
    try {
      const r = await fetch(req);
      if (r.ok && r.type === 'basic') {
        const keys = (await caches.keys()).filter((k) => k.startsWith('itc-') && k !== 'itc-fonts');
        if (keys.length) (await caches.open(keys[keys.length - 1])).put(req, r.clone());
      }
      return r;
    } catch {
      const hit = await fromCache(req);
      if (hit) return hit;
      if (req.mode === 'navigate') return (await fromCache(new Request('./'))) || Response.error();
      return Response.error();
    }
  })());
});
