/* Offline-Speicher: Jede Version liegt vollständig in ihrem eigenen Speicher.
   Ändert sich die Nummer, lädt der Browser alles neu und die App zeigt "Neue Version". */
const VERSION = '2027.1.2.2', CACHE = 'workout-' + VERSION;
importScripts('images.js');
const FILES = ['./', 'index.html', 'style.css', 'version.js', 'logic.js', 'data.js', 'images.js', 'store.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
const PICS = [...IMAGES.ex, ...IMAGES.maps.flatMap(m => [m + '-f', m + '-b'])].map(n => 'img/' + n + '.webp');
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))).then(() => Promise.allSettled(PICS.map(p => c.add(p))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('workout-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); // z. B. Schriften
    return r;
  }));
});
