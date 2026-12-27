// Garde la page ouvrable hors connexion. Ne met jamais en cache les données du projet.
const CACHE = 'p13-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((c) => c !== CACHE).map((c) => caches.delete(c)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // La page elle-même est toujours redemandée au serveur, pour ne jamais rester sur une ancienne version
  const demande = e.request.mode === 'navigate' ? fetch(u.href, { cache: 'no-cache' }) : fetch(e.request);
  e.respondWith(demande.then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(CACHE).then((k) => k.put(e.request, c))); } return r; }).catch(() => caches.match(e.request).then((r) => r || Response.error())));
});
