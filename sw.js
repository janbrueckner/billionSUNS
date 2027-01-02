// Offline-Cache für die App-Hülle. Fremde Quellen (NASA, CDS) werden nie zwischengespeichert.
const V = 'billionSUNS-v1.66.3';
const SHELL = ['./', 'index.html', 'css/app.css', 'vendor/fonts/barlow-condensed-latin-400-normal.woff2', 'vendor/fonts/barlow-condensed-latin-500-normal.woff2', 'vendor/fonts/barlow-condensed-latin-600-normal.woff2', 'vendor/fonts/jetbrains-mono-latin-400-normal.woff2', 'vendor/fonts/jetbrains-mono-latin-500-normal.woff2', 'js/app.js', 'js/astro.js', 'js/sky.js', 'js/sensors.js', 'js/sources.js', 'js/lidar.js', 'js/minor.js', 'js/track.js', 'js/planet3d.js', 'js/solar.js', 'js/cosmos.js', 'js/stars.js', 'js/suns.js', 'js/galaxies.js', 'js/bodies.js', 'js/galimp.js', 'js/belts.js', 'js/probes3d.js', 'js/earth.js', 'js/sats.js', 'vendor/satellite.js', 'data/belts.json', 'data/probes.json', 'data/cosmos/galmod.json', 'data/cosmos/galtex.json', 'data/cosmos/galx.json', 'data/cosmos/clusters.json', 'js/cosmostext.js', 'js/music.js', 'js/saver.js', 'data/cosmos/lv.json', 'js/texts.js', 'js/i18n.js', 'js/places.js', 'js/deepimage.js', 'js/wiki.js', 'js/links.js', 'data/moons.json', 'js/categories.js', 'data/minor.json',
  'data/catalog.json', 'vendor/astronomy.browser.min.js', 'vendor/three.module.js', 'vendor/three.core.js',
  'vendor/addons/loaders/GLTFLoader.js', 'vendor/addons/loaders/OBJLoader.js', 'vendor/addons/loaders/PLYLoader.js',
  'vendor/addons/controls/OrbitControls.js', 'vendor/addons/lines/Line2.js', 'vendor/addons/lines/LineGeometry.js', 'vendor/addons/lines/LineMaterial.js', 'vendor/addons/lines/LineSegments2.js', 'vendor/addons/lines/LineSegmentsGeometry.js',
  'vendor/addons/utils/BufferGeometryUtils.js', 'vendor/addons/utils/SkeletonUtils.js',
  'install.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/icon-maskable-512.png', 'icons/logo-mark.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // Musik wird gestreamt (Teilanfragen) und nicht zwischengespeichert – direkt vom Browser laden lassen
  if (u.pathname.includes('/music/') || u.pathname.includes('/data/photos/')) return;
  // Netz zuerst und am HTTP-Cache vorbei nachfragen (kein Mix aus alten und neuen Dateien nach einem Update), Cache als Rückfall ohne Verbindung
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
