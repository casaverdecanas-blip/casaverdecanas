// recomendados-core.js — la cuenta de «Recomendaciones de Casa Verde». Sello: recomendados-2 (22-dic-2026).
// Puro: sin Firebase ni DOM. Lo usan recomendados.html (el sitio público), interno/recomendados.html (la carga) y el banco
// netlify/pruebas/recomendados.mjs.
//
// Mauro, 22-dic-2026: una pantalla pública con lo que Casa Verde recomienda a viajeros (huéspedes o no): lugares, experiencias,
// comentarios nuestros y enlaces. La mantiene Esteban (guía de turismo) desde el panel; lo que se publica se edita entero ahí.
//
//   recomendados/{id}  { categoria, orden, publicado, titulo:{es,pt,en}, texto:{…}, comentario:{…} ("lo que pensamos nosotros"),
//                        dato:{…} (una línea: «a 10 min en auto», «gratis»…), fotos:[https…], links:[{texto,url}], mapa:"https…" }
// recomendados-2 (Mauro, 22-dic-2026): además de lugares, gastronomía y OFERTAS DE AMIGOS que se piden y se coordinan con la casa.
//   + videos:[https…] (YouTube, Vimeo, un archivo subido o un enlace), whatsapp:"5548…" (contacto directo, sólo dígitos),
//     pedido:true (se coordina con la casa: botón al WhatsApp de Casa Verde) y pedidoTexto:{es,pt,en} («pedir un día antes»).
//   recomendados_categorias/{id} { nombre:{es,pt,en}, icono, orden, oculta } — las categorías también se editan. Las de abajo son
//   las de fábrica: un documento con el mismo id las renombra, reordena u oculta; uno con otro id agrega una nueva.
// El teléfono lo publica una persona, con permiso de su dueño; ninguno se escribe en este repositorio. Sin plata. Una lengua sin traducir cae en la primera que haya (es → pt → en).

export const IDIOMAS = ['es', 'pt', 'en'];
export const CATEGORIAS = [
  { id: 'lugares',      icono: 'place',         es: 'Lugares para visitar',   pt: 'Lugares para visitar',    en: 'Places to visit' },
  { id: 'playas',       icono: 'beach_access',  es: 'Playas',                 pt: 'Praias',                  en: 'Beaches' },
  { id: 'experiencias', icono: 'hiking',        es: 'Experiencias',           pt: 'Experiências',            en: 'Experiences' },
  { id: 'comer',        icono: 'restaurant',    es: 'Dónde comer y sabores de la región', pt: 'Onde comer e sabores da região', en: 'Where to eat and local flavours' },
  { id: 'amigos',       icono: 'volunteer_activism', es: 'De nuestros amigos, para pedir', pt: 'Dos nossos amigos, sob encomenda', en: 'From our friends, made to order' },
  { id: 'noche',        icono: 'nightlife',     es: 'De noche',               pt: 'À noite',                 en: 'At night' },
  { id: 'consejos',     icono: 'tips_and_updates', es: 'Consejos de Esteban', pt: 'Dicas do Esteban',        en: "Esteban's tips" },
].map((c, i) => ({ ...c, orden: (i + 1) * 10 }));
export const ICONOS = ['place', 'beach_access', 'hiking', 'restaurant', 'volunteer_activism', 'nightlife', 'tips_and_updates', 'bakery_dining', 'local_cafe',
  'lunch_dining', 'outdoor_grill', 'icecream', 'wine_bar', 'shopping_basket', 'storefront', 'directions_boat', 'surfing', 'kayaking', 'park', 'museum',
  'music_note', 'festival', 'family_restroom', 'spa', 'directions_bus', 'medical_services', 'star', 'favorite'];
export const MAX_CATEGORIAS = 30;
export const MAX_FOTOS = 12;
export const MAX_LINKS = 6;
export const MAX_VIDEOS = 4;

const LIM = { titulo: 100, texto: 1500, comentario: 600, dato: 120, pedidoTexto: 400, linkTexto: 60, categoria: 60 };

export const categoriaValida = (c) => typeof c === 'string' && /^[a-z0-9-]{2,40}$/.test(c);
export const nombreCategoria = (id, lang = 'es', cats = CATEGORIAS) => { const c = cats.find((x) => x.id === id); return c ? (c[lang] || c.es || c.pt || c.en) : id; };
export const urlValida = (u) => /^https?:\/\/[^\s<>"']{3,500}$/i.test(String(u ?? '').trim());

/** Un texto en tres idiomas: sólo lo escrito, recortado. */
export function trad(o, max) {
  const r = {};
  for (const l of IDIOMAS) { const v = String((o && o[l]) ?? '').trim().slice(0, max); if (v) r[l] = v; }
  return r;
}
/** El texto en el idioma pedido, o el primero que exista. */
export function textoDe(o, lang = 'es') {
  if (!o || typeof o !== 'object') return '';
  return String(o[lang] || o.es || o.pt || o.en || '').trim();
}

/** Las categorías que rigen: las de fábrica con lo que diga la base encima, más las nuevas, por orden. */
export function leerCategorias(docs, { conOcultas = false } = {}) {
  const m = new Map(CATEGORIAS.map((c) => [c.id, { ...c, oculta: false }]));
  for (const d of docs || []) {
    if (!categoriaValida(d.id)) continue;
    const base = m.get(d.id) || { id: d.id, icono: 'place', orden: 999 }, n = trad(d.nombre, LIM.categoria);
    // Con nombre propio no se mezclan las traducciones de fábrica: dirían otra cosa.
    const nombres = Object.keys(n).length ? { es: n.es, pt: n.pt, en: n.en } : { es: base.es, pt: base.pt, en: base.en };
    if (!nombres.es && !nombres.pt && !nombres.en) continue;
    m.set(d.id, { id: d.id, ...nombres, icono: /^[a-z0-9_]{2,40}$/.test(d.icono || '') ? d.icono : base.icono,
      orden: Number.isFinite(d.orden) ? d.orden : base.orden, oculta: d.oculta === true });
  }
  return [...m.values()].filter((c) => conOcultas || !c.oculta).sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id));
}
/** El id de una categoría nueva, a partir del nombre, sin pisar las que hay. */
export function idCategoria(nombre, cats = []) {
  const s = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-$/, '');
  const base = s.length >= 2 ? s : 'categoria';
  let id = base; for (let i = 2; cats.some((c) => c.id === id); i++) id = base + '-' + i;
  return id;
}

/** Sólo los dígitos de un teléfono con código de país (10 a 15), o ''. */
export const telefono = (t) => { const n = String(t ?? '').replace(/\D/g, '').replace(/^00/, ''); return n.length >= 10 && n.length <= 15 ? n : ''; };

/** Cómo se muestra un video: { tipo:'marco'|'archivo'|'enlace', src, tapa }. */
export function leerVideo(u) {
  if (!urlValida(u)) return null;
  let x; try { x = new URL(String(u).trim()); } catch (e) { return null; }
  const h = x.hostname.replace(/^(www|m)\./, '');
  let id = '';
  if (h === 'youtu.be') id = x.pathname.slice(1).split('/')[0];
  else if (h === 'youtube.com') id = x.searchParams.get('v') || (/^\/(?:shorts|embed|live)\/([^/]+)/.exec(x.pathname) || [])[1] || '';
  if (/^[\w-]{6,20}$/.test(id)) return { tipo: 'marco', src: 'https://www.youtube-nocookie.com/embed/' + id };
  const v = h === 'vimeo.com' && /^\/(\d{5,12})/.exec(x.pathname);
  if (v) return { tipo: 'marco', src: 'https://player.vimeo.com/video/' + v[1] };
  if (h === 'res.cloudinary.com' && x.pathname.includes('/video/upload/'))
    return { tipo: 'archivo', src: x.href, tapa: x.href.replace('/video/upload/', '/video/upload/so_0,w_900,q_auto/').replace(/\.[a-z0-9]+$/i, '.jpg') };
  if (/\.(mp4|webm|m4v)$/i.test(x.pathname)) return { tipo: 'archivo', src: x.href, tapa: '' };
  return { tipo: 'enlace', src: x.href };
}

/** Normaliza un documento (de la base o del formulario). */
export function leerItem(x, id) {
  const links = (Array.isArray(x?.links) ? x.links : []).map((l) => ({ texto: String(l?.texto ?? '').trim().slice(0, LIM.linkTexto), url: String(l?.url ?? '').trim() }))
    .filter((l) => urlValida(l.url)).slice(0, MAX_LINKS);
  return {
    id, categoria: categoriaValida(x?.categoria) ? x.categoria : 'lugares',
    orden: Number.isFinite(Number(x?.orden)) ? Number(x.orden) : 0,
    publicado: x?.publicado === true,
    titulo: trad(x?.titulo, LIM.titulo), texto: trad(x?.texto, LIM.texto), comentario: trad(x?.comentario, LIM.comentario), dato: trad(x?.dato, LIM.dato),
    fotos: (Array.isArray(x?.fotos) ? x.fotos : []).map((f) => String(f ?? '').trim()).filter(urlValida).slice(0, MAX_FOTOS),
    links, mapa: urlValida(x?.mapa) ? String(x.mapa).trim() : '',
    videos: (Array.isArray(x?.videos) ? x.videos : []).map((v) => String(v ?? '').trim()).filter(urlValida).slice(0, MAX_VIDEOS),
    whatsapp: telefono(x?.whatsapp), pedido: x?.pedido === true, pedidoTexto: trad(x?.pedidoTexto, LIM.pedidoTexto),
  };
}

/** Lo mínimo para publicar: un título (en algún idioma) y un texto. Devuelve el motivo o ''. */
export function validar(it) {
  if (!categoriaValida(it.categoria)) return 'Elegí una categoría.';
  if (!textoDe(it.titulo)) return 'Falta el título (en al menos un idioma).';
  if (it.publicado && !textoDe(it.texto)) return 'Para publicarlo falta el texto.';
  return '';
}

/** Lo que se guarda: sólo los campos de la regla. */
export const paraGuardar = (it) => ({
  categoria: it.categoria, orden: it.orden, publicado: !!it.publicado,
  titulo: it.titulo, texto: it.texto, comentario: it.comentario, dato: it.dato, fotos: it.fotos, links: it.links, mapa: it.mapa,
  videos: it.videos, whatsapp: it.whatsapp, pedido: !!it.pedido, pedidoTexto: it.pedidoTexto,
});

const porOrden = (a, b) => (a.orden - b.orden) || textoDe(a.titulo).localeCompare(textoDe(b.titulo));

/** Agrupa por categoría (en el orden de `cats`), cada una por su orden. `soloPublicados`: el sitio público.
 *  Lo que quedó en una categoría que ya no está cae en la primera; lo de una categoría oculta no se publica. */
export function agrupar(docs, { soloPublicados = true, lang = 'es', cats = CATEGORIAS, ocultas = [] } = {}) {
  const items = (docs || []).map((d) => leerItem(d, d.id)).filter((it) => (soloPublicados ? it.publicado && textoDe(it.titulo, lang) && !ocultas.includes(it.categoria) : true));
  const suya = (it) => (cats.some((c) => c.id === it.categoria) ? it.categoria : cats[0] && cats[0].id);
  return cats.map((cat) => ({ cat, items: items.filter((it) => suya(it) === cat.id).sort(porOrden) })).filter((g) => g.items.length || !soloPublicados);
}

/** Subir o bajar un lugar dentro de su categoría: devuelve [{id, orden}] sólo de los que cambian (renumera de 10 en 10). */
export function mover(docs, id, dir) {
  const it = (docs || []).map((d) => leerItem(d, d.id)).find((x) => x.id === id);
  if (!it) return [];
  const lista = docs.map((d) => leerItem(d, d.id)).filter((x) => x.categoria === it.categoria).sort(porOrden);
  const i = lista.findIndex((x) => x.id === id), j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= lista.length) return [];
  lista.splice(j, 0, lista.splice(i, 1)[0]);
  const antes = new Map(docs.map((d) => [d.id, leerItem(d, d.id).orden]));
  return lista.map((x, k) => ({ id: x.id, orden: (k + 1) * 10 })).filter((c) => c.orden !== antes.get(c.id));
}

/** El orden que le toca a uno nuevo: al final de su categoría. */
export function ordenNuevo(docs, categoria) {
  const o = (docs || []).map((d) => leerItem(d, d.id)).filter((x) => x.categoria === categoria).map((x) => x.orden);
  return (o.length ? Math.max(...o) : 0) + 10;
}

/** Enlace para el título del navegador y la ficha: nombre corto del dominio de un enlace. */
export function dominio(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
