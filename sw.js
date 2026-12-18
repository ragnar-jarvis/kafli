'use strict';

// Service worker Kafla. smida.sh setur inn útgáfunúmer og skráalista.
// Netið fyrst, skyndiminni til vara: ný útgáfa berst strax þegar tækið er á netinu,
// og síðan virkar áfram án nets. Gögn notandans eru í localStorage og koma þessu ekki við.
const UTGAFA = '20261218.2019';
const GEYMSLA = 'kafli-' + UTGAFA;
const SKRAR = ["./", "app-icon-192.png", "app-icon-512.png", "app-v2.js", "fonts/cormorant-bold.woff", "fonts/cormorant-italic.woff", "fonts/cormorant.woff", "fonts/dm-sans-bold.woff", "fonts/dm-sans.woff", "manifest.webmanifest", "mitt.js", "sidur.css", "sidur.js", "style.css", "sync.js", "theme.js", "vefstilling.js", "vidbot-v2.css", "vidbot-v2.js", "vision.html", "vision.js"];

self.addEventListener('install', atvik => {
  atvik.waitUntil(caches.open(GEYMSLA).then(g => g.addAll(SKRAR)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', atvik => {
  atvik.waitUntil(
    caches.keys()
      .then(nofn => Promise.all(nofn.filter(n => n.startsWith('kafli-') && n !== GEYMSLA).map(n => caches.delete(n))))
      .then(() => self.clients.claim()));
});

self.addEventListener('fetch', atvik => {
  const beidni = atvik.request;
  if (beidni.method !== 'GET' || new URL(beidni.url).origin !== location.origin) return;
  atvik.respondWith((async () => {
    const geymsla = await caches.open(GEYMSLA);
    try {
      const svar = await fetch(beidni);
      if (svar.ok) geymsla.put(beidni, svar.clone());
      return svar;
    } catch (villa) {
      const geymt = await geymsla.match(beidni, {ignoreSearch: true});
      if (geymt) return geymt;
      if (beidni.mode === 'navigate') {
        const forsida = await geymsla.match('./');
        if (forsida) return forsida;
      }
      throw villa;
    }
  })());
});
