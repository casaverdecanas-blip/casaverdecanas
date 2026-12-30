// ═══════════════════════════════════════════════════════════
//  CASAVERDE 2.0 — service worker
//  Estrategia: shell precacheado (cache-first) · navegación
//  network-first con fallback al shell · el resto pasa directo
//  (los DATOS van por la caché persistente de Firestore, no
//  por acá — regla del anexo técnico).
//  Al cambiar cualquier archivo del shell: subir la VERSION.
// ═══════════════════════════════════════════════════════════

// La historia de cada versión vive en el repo privado de documentación
// (casaverde/SW-HISTORIA.md), desde el 20-dic-2026 (privacidad).
// v172 (20-dic-2026) — documentación al repo privado; sólo comentarios.
// v175 (20-dic-2026) — respuestas.html al shell (respuestas-1). La v174 fue de recuerdos-5 (recuerdo en un solo paso + enlace opcional).
const VERSION = 'cv2-shell-v239';

const SHELL = [
  './',
  './index.html',
  './login.html',
  './actividades.html',
  './actividades-core.js',
  './inventario.html',
  './tarifas.html',
  './informes-airbnb.html',
  './calendario-core.js',
  './mei.html',
  './mei-core.js',
  './para-timon.js',
  './tarifas-core.js',
  './inventario-core.js',
  './honorarios.html',
  './gestion-sesiones.html',
  './avisos.html',
  './mensajes.html',
  './pedidos-alquiler.html',
  './respuestas.html',
  './ingresos.html',
  './recomendados.html',
  './recomendados-core.js',
  './instagram.html',
  './instagram-core.js',
  './recorridos.html',
  './hoy.html',
  './hoy-core.js',
  './recambio-core.js',
  './continuidad-core.js',
  './detalle-core.js',
  './detalle-vista.js',
  './recorridos-core.js',
  './avisos-app.js',
  './pendientes.js',
  './ingresos-core.js',
  './seguimiento.html',
  './seguimiento-core.js',
  './usuarios.html',
  './manual.html',
  './reservas.html',
  './cabanas.html',
  './editar.html',
  './traducir.html',
  './fotos.html',
  './espacios.html',
  './calendario.html',
  './agenda.html',
  './clientes.html',
  './llegada.html',
  './comprobante.html',
  './dinero.html',
  './balance.html',
  './fiscal.html',
  './por-pagar.html',
  './obras.html',
  './obras-core.js',
  './reservas-core.js',
  './horas-stats.html',
  './recuerdos.html',
  './parrillero.html',
  './parrillero-core.js',
  './carteles-qr.html',
  './opiniones.html',
  './nucleo.js',
  './textos-sitio.js',
  './firebase-init.js',
  './design-system.css',
  './manifest.json',
  './img/logo-barra.png',
  './icono-192.png',
  './icono-512.png',
  './apple-touch-icon.png'
];

// OJO (lección jul-2026): 'addAll' es todo o nada — si UN archivo de la
// lista falta o da 404, la instalación entera falla y el service worker
// nuevo nunca se activa. La app queda servida por el viejo y parece que
// el deploy "no hizo nada". Se guarda de a uno, tolerando faltantes: lo
// que no esté, se buscará por red igual (la estrategia es red-primero).
self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(VERSION)
      .then((c) => Promise.all(SHELL.map((u) =>
        c.add(u).catch((e) => console.warn('SW: no se pudo precachear', u, e))
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET') return;

  // Navegación (abrir/recargar páginas): red primero, caché si no hay señal
  if (ev.request.mode === 'navigate') {
    ev.respondWith(
      fetch(ev.request)
        .then((r) => {
          const copia = r.clone();
          caches.open(VERSION).then((c) => c.put(ev.request, copia));
          return r;
        })
        .catch(() =>
          caches.match(ev.request).then((r) => r ?? caches.match('./index.html'))
        )
    );
    return;
  }

  // Estáticos del mismo origen: RED PRIMERO con respaldo en caché.
  // (v14 — lección: con HTML red-primero y JS caché-primero, un deploy
  // podía mezclar página nueva con módulos viejos y romper en silencio.
  // Red-primero en todo el mismo origen elimina el desfase; sin señal,
  // la caché responde igual y la app sigue funcionando offline.)
  if (url.origin === location.origin) {
    ev.respondWith(
      fetch(ev.request)
        .then((r) => {
          const copia = r.clone();
          caches.open(VERSION).then((c) => c.put(ev.request, copia));
          return r;
        })
        .catch(() => caches.match(ev.request))
    );
  }
  // Todo lo demás (gstatic, fonts, Firestore) sigue su camino normal.
});
