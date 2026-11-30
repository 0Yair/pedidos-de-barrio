// Copia local de la app para que abra sin internet. Los pedidos ya viven en el teléfono (localStorage).
const CACHE = 'cuadra-v10';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // La API y el panel privado nunca se guardan: siempre van a la red.
  if (url.pathname.includes('/api/') || url.pathname.endsWith('/admin.html')) return;
  if (req.mode === 'navigate') {
    // Primero la red (para tener la versión nueva); sin red, la copia guardada.
    const isShell = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
    e.respondWith(
      fetch(req).then((res) => {
        if (isShell && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); }
        return res;
      }).catch(() => caches.match('./index.html')),
    );
    return;
  }
  // Archivos de la app: primero la copia guardada, y se guarda lo nuevo.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
