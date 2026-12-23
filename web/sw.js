/* Split sin conexión. Lo monta herramientas/web.js: rellena la versión y la
   lista de archivos. Todo sale de la copia guardada y nada cambia a medias:
   la versión nueva se baja entera y entra cuando la app lo dice. */
const VERSION = "__VERSION__";
const ARCHIVOS = __ARCHIVOS__;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: "reload" })))));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== VERSION && k.startsWith("split-")).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "ya") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  /* Lo de fuera y lo de entrar con Google (/__/) va directo a la red. */
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/__/")) return;
  /* La app vive en la raíz. Lo demás, como /descargar, no es suyo. */
  const pag = e.request.mode === "navigate";
  if (pag && !/^\/(index\.html)?$/.test(u.pathname)) return;
  const que = pag ? "index.html" : e.request;
  e.respondWith(caches.open(VERSION).then((c) => c.match(que, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
