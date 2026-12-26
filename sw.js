// Guarda la web en el teléfono para que las leyes y los canales de ayuda se abran sin conexión.
// Siempre intenta primero la versión de internet, así los cambios se ven al momento.
const CACHE = "evs-1";
const BASE = ["./", "css/estilos.css", "js/config.js", "js/datos.js", "js/almacen.js", "js/app.js", "js/panel.js", "js/soporte.js", "manifest.webmanifest",
  "fuentes/josefin-sans.woff2", "fuentes/hanken-grotesk.woff2", "img/logo.webp", "img/marmol.webp", "img/balanza.svg", "img/cabecera.svg", "img/cenefa.svg", "img/icono.png", "img/app-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); }
    return r;
  }).catch(async () => await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === "navigate" ? caches.match("./") : Response.error())));
});
