// interno/instagram-core.js — instagram-2 (26-dic-2026). La cuenta de los posteos de Instagram, sin red ni pantalla.
// Mauro: «ambos podemos aprobar o mandar contenido para generar el posteo de ig» y «en ese mismo lugar se devolverá el artículo a
// subir. El contenido audiovisual pasará por un retoque en chat antes de ser propuesto para salir».
//
//   material  → lo mandó alguien del equipo; espera el retoque, que se hace en un chat con Claude
//   aprobar   → volvió terminado (fotos o video retocados + texto): lo mira Flor o Mauro
//   aprobado  → uno de los dos dijo que sí: una PERSONA lo publica en Instagram
//   publicado / descartado
//
// La regla de la base repite estos pasos (interno/firestore.rules, [INSTAGRAM]): el agente propone y NO puede aprobar.
export const ESTADOS = ['material', 'aprobar', 'aprobado', 'publicado', 'descartado'];
export const MAX_MEDIOS = 10, MAX_TEXTO = 2200, MAX_IDEA = 1000, MAX_CAMBIOS = 500, MAX_HASHTAGS = 5;
export const FORMAS = { '4:5': 'Vertical', '1:1': 'Cuadrada', '3:2': 'Apaisada' };
const NUBE = 'https://res.cloudinary.com/dnwfu8ffn/';

const s = (v, n) => String(v == null ? '' : v).slice(0, n);
export const medioValido = (u) => typeof u === 'string' && u.startsWith(NUBE) && u.length <= 900 && !/["'<>\s]/.test(u);
export const esVideo = (u) => String(u).includes('/video/upload/');
const limpios = (l) => (Array.isArray(l) ? l : []).filter(medioValido).slice(0, MAX_MEDIOS);

export function leerPosteo(d, id) {
  const x = d || {};
  return { id, estado: ESTADOS.includes(x.estado) ? x.estado : 'material', titulo: s(x.titulo, 80), idea: s(x.idea, MAX_IDEA), texto: s(x.texto, MAX_TEXTO),
    cambios: s(x.cambios, MAX_CAMBIOS), medios: limpios(x.medios), originales: limpios(x.originales), forma: FORMAS[x.forma] ? x.forma : '4:5',
    creadoPor: s(x.creadoPor, 128), creadoNombre: s(x.creadoNombre, 80), atendidoPor: s(x.atendidoPor, 80), creadoEn: x.creadoEn, atendidoEn: x.atendidoEn };
}

/* EL TEXTO SOBRE LA FOTO (instagram-2; Mauro: «que se pueda editar en ese lugar para terminar de corregir detalles. Por ejemplo, si tiene
   textos»). Viaja pegado a la dirección de su foto (`…/x.jpg#abajo:Texto`): así la sigue cuando se cambia el orden y no hace falta otro campo
   en la base. Lo escribe Cloudinary al servir la foto, encima del original, que no se toca: por eso se corrige las veces que haga falta. */
export const LUGARES = { arriba: 'north', medio: 'center', abajo: 'south' };
export const MAX_ROTULO = 70;
const codificar = (t) => encodeURIComponent(t).replace(/['()*!]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
export function rotuloDe(u) {
  const i = String(u).indexOf('#'); if (i < 0) return { url: String(u), texto: '', lugar: 'abajo' };
  const [, lugar, cod] = /^([a-z]+):(.*)$/.exec(u.slice(i + 1)) || []; let texto = '';
  try { texto = decodeURIComponent(cod || ''); } catch { /* roto: sin texto */ }
  return { url: u.slice(0, i), texto: texto.slice(0, MAX_ROTULO), lugar: LUGARES[lugar] ? lugar : 'abajo' };
}
/** La misma foto con otro texto (vacío = sin texto). Los emojis se sacan: la letra con que se escribe no los tiene. */
export function conRotulo(u, texto, lugar = 'abajo') {
  const t = String(texto || '').replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_ROTULO), { url } = rotuloDe(u);
  return t && !esVideo(u) ? `${url}#${LUGARES[lugar] ? lugar : 'abajo'}:${codificar(t)}` : url;
}
function capa(u) {
  const { texto, lugar } = rotuloDe(u); if (!texto) return '';
  // Va codificado dos veces: si no, una coma o una barra del texto cortan la dirección.
  return `l_text:Montserrat_66_bold_center:${encodeURIComponent(codificar(texto))},co_white,b_rgb:1f3d1bd9,bo_30px_solid_rgb:1f3d1bd9,w_860,c_fit/fl_layer_apply,g_${LUGARES[lugar]}${lugar === 'medio' ? '' : ',y_80'}/`;
}

/** La dirección sin transformaciones: `upload/f_auto,q_auto/v12/x.jpg` → [antes, `v12/x.jpg`]. */
function partir(v) {
  const u = rotuloDe(v).url;
  const i = u.indexOf('/upload/') + 8;
  return [u.slice(0, i), u.slice(i).replace(/^(?:[a-z]{1,4}_[^/]+\/)+(?=v\d+\/)/, '')];
}
/** Lo que sale: la foto recortada a la forma del posteo y en JPG (Instagram no toma WebP). El video, como está. */
export function paraPublicar(u, forma = '4:5') {
  if (!medioValido(u) || esVideo(u)) return u;
  const [a, b] = partir(u);
  return `${a}c_fill,g_auto,ar_${FORMAS[forma] ? forma : '4:5'},w_1080/${capa(u)}q_90,f_jpg/${b}`;
}
/** La miniatura; de un video, un cuadro. */
export function miniatura(u, forma = '4:5') {
  if (!medioValido(u)) return '';
  const [a, b] = partir(u);
  return esVideo(u) ? `${a}so_1,c_limit,w_500,q_auto/${b.replace(/\.[a-z0-9]+$/i, '.jpg')}` : `${a}c_fill,g_auto,ar_${FORMAS[forma] ? forma : '4:5'},w_1080/${capa(u)}c_scale,w_720,q_auto,f_auto/${b}`;
}
/** Para bajarlo con un toque aunque el navegador no comparta archivos. */
export const paraBajar = (u, forma) => { const p = paraPublicar(u, forma), i = p.indexOf('/upload/') + 8; return p.slice(0, i) + 'fl_attachment/' + p.slice(i); };
export const nombreArchivo = (u, i) => `casaverde-${i + 1}.${esVideo(u) ? 'mp4' : 'jpg'}`;

export const hashtags = (t) => (String(t || '').match(/#[\p{L}\p{N}_]+/gu) || []);
/** El texto como se ve en Instagram: cortado con «más» hasta que se toca. */
export function recortado(t, max = 125) {
  const uno = String(t || '').trim(), i = uno.indexOf('\n\n'), corte = Math.min(i > 0 ? i : Infinity, max);
  if (uno.length <= corte) return { texto: uno, sigue: false };
  const c = uno.slice(0, corte); return { texto: (i === corte ? c : c.replace(/\s+\S*$/, '')), sigue: true };
}
/** Lo que impide que salga; '' si está bien. */
export function porQueNo(p) {
  if (!p.medios.length) return 'Falta una foto o un video.';
  if (!p.texto.trim()) return 'Falta el texto.';
  if (hashtags(p.texto).length > MAX_HASHTAGS) return 'Instagram admite hasta ' + MAX_HASHTAGS + ' hashtags.';
  return '';
}
/** ¿Puede esta persona pasarlo a ese estado? `admin` = Flor o Mauro. Lo mismo dice la regla. */
export function puedePasar(de, a, admin) {
  if (de === a) return true;
  if (admin) return ESTADOS.includes(a);
  return a === 'material' && de === 'aprobar';
}
const ms = (v) => (v && v.toMillis ? v.toMillis() : v instanceof Date ? v.getTime() : typeof v === 'string' ? Date.parse(v) || 0 : Number(v) || 0);
/** Los de un estado: lo que espera, primero lo más viejo; lo publicado, primero lo último. */
export function deEstado(lista, estado) {
  const alReves = estado === 'publicado' || estado === 'descartado';
  const c = (p) => ms(alReves ? p.atendidoEn || p.creadoEn : p.creadoEn) || (alReves ? 0 : Infinity);
  return lista.filter((p) => p.estado === estado).sort((a, b) => (c(a) === c(b) ? 0 : alReves ? c(b) - c(a) : c(a) - c(b)));
}
