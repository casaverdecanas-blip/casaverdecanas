// Netlify Function: feed-catalogo
//
// PUBLICA nuestras cabañas como un data feed CSV para el catálogo de Meta Commerce Manager
// (y de ahí, el catálogo de WhatsApp Business):
//
//   /.netlify/functions/feed-catalogo              → todas las cabañas activas
//   /.netlify/functions/feed-catalogo?dias=60      → ventana de disponibilidad (1 a 365 noches; por defecto 30)
//
// De dónde saca los datos (14-dic-2026): SÓLO de lo que ya es público —las colecciones `cabanas` y
// `disponibilidad`, de lectura sin sesión— con la misma clave pública que ical-cabana.js. No hay
// credenciales de servidor ni datos de personas: la ocupación sale sin nombres ni montos.
//
// DISPONIBILIDAD: `in stock` si la cabaña tiene al menos UNA noche libre en las próximas `dias` noches
// (por defecto 30); `out of stock` si está ocupada toda la ventana. «Ocupada» cuenta lo de Airbnb también
// (es la ocupación real: eso es lo que importa acá, a diferencia del .ics que va hacia Airbnb).
//
// PRECIO: la diaria más baja de esas mismas noches, calculada con la MISMA cuenta que el sitio
// (interno/tarifas-core.js, reglas y temporadas, sin los ajustes por ocupación). Es «desde», de referencia.
// Una cabaña sin precio (> 0) no entra al feed: Meta rechaza un artículo sin precio.
//
// El código no lleva secretos. Sin librerías externas: sólo fetch (Node 24). El banco es
// netlify/pruebas/feed-catalogo.mjs.

import { leerTarifa, precioDesde, sumarDias, deIso, iso } from '../../interno/tarifas-core.js';

const PROYECTO = 'casaverde-20';
// Identificador público por diseño (igual que en firebase-init.js e ical-cabana.js): lo que protege los datos son las reglas.
const CLAVE = 'AIzaSyDG12FsMYyGVzkodq07N1SSWQfMcTJ-3yM';
const BASE = 'https://firestore.googleapis.com/v1/projects/' + PROYECTO + '/databases/(default)/documents/';
const SITIO = 'https://casaverdecanas.com.br/';
const MARCA = 'Casa Verde Canas';

// La página de cada alojamiento (alojamiento-1). Una cabaña nueva suma su página y su línea acá; sin página, va a la portada con ?c=.
export const FICHAS = {
  c1: 'alquiler-cabana-vista-bosque.html', c2: 'alquiler-loft-terraza.html',
  c3: 'alquiler-departamento-familias.html', c4: 'alquiler-studio-tiny-house.html'
};

export const COLUMNAS = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link',
  'additional_image_link', 'brand'];

// ── Firestore REST: valores envueltos por tipo ───────────────────────────
export function val(c) {
  if (!c || typeof c !== 'object') return null;
  if (c.stringValue !== undefined) return c.stringValue;
  if (c.integerValue !== undefined) return Number(c.integerValue);
  if (c.doubleValue !== undefined) return Number(c.doubleValue);
  if (c.booleanValue !== undefined) return c.booleanValue;
  if (c.timestampValue !== undefined) return c.timestampValue;
  if (c.arrayValue) return (c.arrayValue.values || []).map(val);
  if (c.mapValue) {
    const o = {}, f = c.mapValue.fields || {};
    for (const k in f) o[k] = val(f[k]);
    return o;
  }
  return null;
}

async function leer(coleccion) {
  const out = [];
  let token = '';
  for (let i = 0; i < 20; i++) {
    const r = await fetch(BASE + coleccion + '?pageSize=300&key=' + CLAVE + (token ? '&pageToken=' + encodeURIComponent(token) : ''));
    if (!r.ok) throw new Error('Firestore ' + coleccion + ': HTTP ' + r.status);
    const d = await r.json();
    for (const doc of d.documents || []) {
      const o = { id: doc.name.split('/').pop() };
      for (const k in doc.fields || {}) o[k] = val(doc.fields[k]);
      out.push(o);
    }
    if (!d.nextPageToken) break;
    token = d.nextPageToken;
  }
  return out;
}

// ── Lo calculado (sin red: lo prueba el banco) ───────────────────────────
const esFecha = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(deIso(s)) === s;

/** Las noches ocupadas de UNA cabaña: cada reserva ocupa desde `desde` hasta la noche anterior a `hasta`. */
export function nochesOcupadas(ocupaciones, cabanaId) {
  const set = new Set();
  for (const o of ocupaciones) {
    if (o.cabanaId !== cabanaId || !esFecha(o.desde) || !esFecha(o.hasta)) continue;
    for (let d = o.desde, n = 0; d < o.hasta && n < 400; d = sumarDias(d, 1), n++) set.add(d);
  }
  return set;
}

/** ¿Queda al menos una noche libre en las próximas `dias` noches desde `hoy`? */
export function hayNocheLibre(ocupadas, hoy, dias) {
  for (let i = 0, d = hoy; i < dias; i++, d = sumarDias(d, 1)) if (!ocupadas.has(d)) return true;
  return false;
}

const texto = (m) => (m && typeof m === 'object' ? (m.es || m.pt || m.en || '') : String(m || ''));

/** Una foto de Cloudinary en JPG de 1200 px (Meta pide JPG/PNG de al menos 500 px; `f_auto` puede servir otro formato). */
export function fotoParaMeta(url) {
  if (typeof url !== 'string' || !/^https:\/\//.test(url)) return '';
  return url.replace(/\/upload\/[^/]*(f_auto|q_auto|w_\d+)[^/]*\//, '/upload/f_jpg/q_auto/w_1200/');
}

export function enlaceDe(id) {
  const limpio = String(id).replace(/[^A-Za-z0-9_-]/g, '');
  return SITIO + (FICHAS[limpio] ?? 'index.html?c=' + limpio);
}

/** Un celda CSV: comillas dobles, saltos de línea convertidos en espacio. */
export const celda = (v) => '"' + String(v ?? '').replace(/\s*[\r\n]+\s*/g, ' ').replace(/"/g, '""') + '"';

/** Las filas del feed. `cabanas` y `ocupaciones` vienen de Firestore ya leídos. */
export function filasDelFeed(cabanas, ocupaciones, hoy, dias = 30) {
  const filas = [];
  for (const c of cabanas) {
    if (c.activa === false) continue;
    const tar = leerTarifa(null, c);
    const precio = tar.base > 0 ? precioDesde(tar, hoy, dias) : 0;
    if (!(precio > 0)) continue;
    const fotos = (Array.isArray(c.fotos) ? c.fotos : []).map(fotoParaMeta).filter(Boolean);
    if (!fotos.length) continue;                       // Meta rechaza un artículo sin imagen
    const cap = c.capacidad || {};
    const desc = [texto(c.descripcion),
      cap.base ? `Capacidad: ${cap.base} personas` + (cap.max ? ` (hasta ${cap.max} con extra por persona)` : '') + '.' : '',
      'Precio por noche «desde», de referencia: varía según fechas y cantidad de personas. Consultá por WhatsApp el presupuesto exacto.']
      .filter(Boolean).join(' ');
    filas.push({
      id: c.id,
      title: texto(c.nombre) || c.id,
      description: desc.slice(0, 5000),
      availability: hayNocheLibre(nochesOcupadas(ocupaciones, c.id), hoy, dias) ? 'in stock' : 'out of stock',
      condition: 'new',
      price: precio.toFixed(2) + ' ' + (tar.moneda || 'BRL'),
      link: enlaceDe(c.id),
      image_link: fotos[0],
      additional_image_link: fotos.slice(1, 10).join(','),
      brand: MARCA,
      _orden: Number(c.orden) || 99
    });
  }
  return filas.sort((a, b) => a._orden - b._orden);
}

export function csvDelFeed(filas) {
  return [COLUMNAS.map(celda).join(',')]
    .concat(filas.map((f) => COLUMNAS.map((k) => celda(f[k])).join(','))).join('\r\n') + '\r\n';
}

/** Hoy en Florianópolis (UTC−3, sin horario de verano desde 2019). */
export const hoyLocal = (ahora = new Date()) => iso(new Date(ahora.getTime() - 3 * 3600 * 1000));

export async function handler(event) {
  const q = (event && event.queryStringParameters) || {};
  const dias = Math.min(365, Math.max(1, parseInt(q.dias, 10) || 30));
  try {
    const [cabanas, ocupaciones] = await Promise.all([leer('cabanas'), leer('disponibilidad')]);
    const csv = csvDelFeed(filasDelFeed(cabanas, ocupaciones, hoyLocal(), dias));
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'inline; filename="casaverde-catalogo.csv"',
        'Cache-Control': 'public, max-age=600',
        'Access-Control-Allow-Origin': '*'
      },
      body: csv
    };
  } catch (e) {
    // Un feed a medias hace que Meta borre artículos: mejor un error que un archivo incompleto.
    return { statusCode: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: 'No se pudo armar el feed: ' + e.message };
  }
}
