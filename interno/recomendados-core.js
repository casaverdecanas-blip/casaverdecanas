// recomendados-core.js — la cuenta de «Visitas recomendadas». Sello: recomendados-1 (22-dic-2026).
// Puro: sin Firebase ni DOM. Lo usan recomendados.html (el sitio público), interno/recomendados.html (la carga) y el banco
// netlify/pruebas/recomendados.mjs.
//
// Mauro, 22-dic-2026: una pantalla pública con lo que Casa Verde recomienda a viajeros (huéspedes o no): lugares, experiencias,
// comentarios nuestros y enlaces. La mantiene Esteban (guía de turismo) desde el panel; lo que se publica se edita entero ahí.
//
//   recomendados/{id}  { categoria, orden, publicado, titulo:{es,pt,en}, texto:{…}, comentario:{…} ("lo que pensamos nosotros"),
//                        dato:{…} (una línea: «a 10 min en auto», «gratis»…), fotos:[https…], links:[{texto,url}], mapa:"https…" }
// Sin datos de personas ni de plata. Una lengua sin traducir cae en la primera que haya (es → pt → en).

export const IDIOMAS = ['es', 'pt', 'en'];
export const CATEGORIAS = [
  { id: 'playas',       icono: 'beach_access',  es: 'Playas',                 pt: 'Praias',                  en: 'Beaches' },
  { id: 'lugares',      icono: 'place',         es: 'Lugares para visitar',   pt: 'Lugares para visitar',    en: 'Places to visit' },
  { id: 'experiencias', icono: 'hiking',        es: 'Experiencias',           pt: 'Experiências',            en: 'Experiences' },
  { id: 'comer',        icono: 'restaurant',    es: 'Dónde comer',            pt: 'Onde comer',              en: 'Where to eat' },
  { id: 'noche',        icono: 'nightlife',     es: 'De noche',               pt: 'À noite',                 en: 'At night' },
  { id: 'consejos',     icono: 'tips_and_updates', es: 'Consejos de Esteban', pt: 'Dicas do Esteban',        en: "Esteban's tips" },
];
export const MAX_FOTOS = 12;
export const MAX_LINKS = 6;

const LIM = { titulo: 100, texto: 1500, comentario: 600, dato: 120, linkTexto: 60 };

export const categoriaValida = (c) => CATEGORIAS.some((x) => x.id === c);
export const nombreCategoria = (id, lang = 'es') => { const c = CATEGORIAS.find((x) => x.id === id); return c ? (c[lang] || c.es) : id; };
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
});

const porOrden = (a, b) => (a.orden - b.orden) || textoDe(a.titulo).localeCompare(textoDe(b.titulo));

/** Agrupa por categoría (en el orden de CATEGORIAS), cada una por su orden. `soloPublicados`: el sitio público. */
export function agrupar(docs, { soloPublicados = true, lang = 'es' } = {}) {
  const items = (docs || []).map((d) => leerItem(d, d.id)).filter((it) => (soloPublicados ? it.publicado && textoDe(it.titulo, lang) : true));
  return CATEGORIAS.map((cat) => ({ cat, items: items.filter((it) => it.categoria === cat.id).sort(porOrden) })).filter((g) => g.items.length || !soloPublicados);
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
