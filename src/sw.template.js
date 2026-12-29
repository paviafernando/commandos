// Comando Sigilo sin internet: guarda TODOS los archivos del juego al abrirlo la primera vez.
const C = 'comando-sigilo-__VERSION__';
const FILES = __FILES__;
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(C);
  for (let i = 0; i < FILES.length; i += 12) await Promise.all(FILES.slice(i, i + 12).map((u) => c.add(new Request(u, { cache: 'reload' }))));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('comando-sigilo-') && k !== C) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  // La página: primero internet (hasta 3 s) para tener lo último; si no, lo guardado.
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try { const r = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('lento')), 3000))]); if (r.ok) return r; } catch (x) { /* sin conexión */ }
      return (await caches.match('/', { ignoreVary: true })) || fetch(req);
    })());
    return;
  }
  e.respondWith((async () => (await caches.match(req, { ignoreSearch: true, ignoreVary: true })) || fetch(req))());
});
