// Funciona sin conexión: guarda la app y las fuentes en caché.
const VERSION = "riff-v9.0.0";
const FILES = [
  "./", "index.html", "css/app.css", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
  "js/main.js", "js/detect.js", "js/store.js", "js/audio.js", "js/soundfont.js", "js/desktop.js", "js/chords.js", "js/plan.js", "js/coach.js", "js/courses.js",
  "js/views/hoy.js", "js/views/practicar.js", "js/views/cambios.js", "js/ui/highway.js", "js/ui/calib.js", "js/ui/chordscan.js", "js/ui/quickjump.js", "js/ui/slowdowner.js", "js/ui/pedalboard.js", "js/ui/mastery.js", "js/ui/looper.js", "js/ui/composer.js", "js/ui/licks.js", "js/ui/studiohub.js", "js/views/secuencias.js", "js/views/rasgueo.js", "js/views/oido.js", "js/views/afinador.js", "js/views/acordes.js", "js/views/progreso.js",
  "js/views/tabs.js", "js/tabs/biblioteca.js", "js/tabs/banda.js", "js/tabs/extractor.js", "js/tabs/texto.js", "js/tabs/gp.js", "js/tabs/formas.js", "js/tabs/pistas.js", "js/ui/tabstaff.js", "js/ui/bigchord.js", "js/recorder.js", "js/views/mastil.js", "js/customchords.js", "js/ui/chordeditor.js",
];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) return;
  if (url.origin === location.origin) {
    // Red primero, preguntando siempre al servidor si hay versión nueva (sin usar la copia del navegador);
    // la caché propia solo se usa sin conexión.
    e.respondWith(fetch(req, { cache: "no-cache" }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return r; }).catch(() => caches.match(req, { ignoreSearch: true })));
  } else if (url.host.includes("fonts.g") || (url.host === "cdn.jsdelivr.net" && url.pathname.includes("/@coderline/alphatab@")) || (url.host === "surikov.github.io" && url.pathname.includes("/webaudiofontdata/"))) {
    // Fuentes, alphaTab y SoundFonts reales: se guardan la primera vez para usarse sin conexión
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return r; })));
  }
});
