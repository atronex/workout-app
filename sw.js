/* Offline-Speicher: Jede Version liegt vollständig in ihrem eigenen Speicher.
   Ändert sich die Nummer, lädt der Browser alles neu und die App zeigt "Neue Version". */
const VERSION = '27.1.2ad', CACHE = 'workout-' + VERSION;
importScripts('images.js');
const FILES = ['./', 'index.html', 'style.css', 'version.js', 'i18n.js', 'news.js', 'logic.js', 'data.js', 'moves.js', 'images.js', 'store.js', 'config.js', 'cloud.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
const PICS = [...IMAGES.ex.flatMap(k => [k, k + '-m']), ...Object.entries(IMAGES.anim || {}).flatMap(([k, [n]]) => Array.from({ length: Math.ceil(n / 24) }, (_, i) => [k + '-a' + i, k + '-am' + i]).flat()), ...Object.keys(IMAGES.gear).map(k => 'g-' + k), 'm-f', 'm-b', ...IMAGES.maps].map(n => 'img/' + n + '.webp');
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))).then(() => Promise.allSettled(PICS.map(p => c.add(p))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('workout-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// Eigene Dateien aus dem Speicher der Version, Schriften und Firebase-Code dauerhaft; Datenbank und Anmeldung nie
const EXT = 'extern', HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin;
  if (e.request.method !== 'GET' || !(own || HOSTS.includes(u.hostname))) return;
  e.respondWith(caches.open(own ? CACHE : EXT).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: own });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
    return r;
  }));
});
