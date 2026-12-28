// ════════════════════════════════════════════════════════════
//  CASAVERDE 2.0 — tarifas-core.js
//  Lo que sabe la pantalla «Tarifas» (tarifas.html), sin Firebase ni DOM:
//  así lo prueba `node netlify/pruebas/tarifas.mjs`.
//  Sello: tarifas-4 (28-dic-2026: elegir un rango en el calendario; `agruparNoches` y `lugarAlrededor`) · tarifas-2 (30-nov-2026: todo lo de precios en UN lugar, público, y el sitio calcula por fecha)
//  tarifas-1 (30-nov-2026)
//
//  Mauro, 30-nov-2026: «un punto que nos está faltando es el establecimiento
//  automático de tarifa de diarias sugeridas en la temporada para esta región…
//  calibrá con mis reservas de otros años y avanzá con la propuesta».
//
//  EL MODELO (tomado de cómo lo resuelven los demás, sin copiar código: ver
//  «Tarifas por temporada y sugeridas» en CASAVERDEDOCUMENTACION.md):
//    · un PRECIO BASE por cabaña = la diaria de BAJA temporada (la que ya
//      publica el sitio como referencia, `cabanas/{id}.tarifas.noche`);
//    · REGLAS que lo mueven por fechas: una TEMPORADA (rango) o una FECHA
//      puntual —gana una sola por noche: la fecha puntual antes que el rango, y
//      entre dos rangos el más corto (Réveillon le gana a «Diciembre»)— más los
//      MODIFICADORES por día de la semana, que se suman encima (el sábado de
//      enero es enero Y sábado);
//    · cada regla puede pedir un MÍNIMO de noches;
//    · PISO y TECHO: lo sugerido nunca sale de ese rango (el piso cubre la
//      limpieza y los costos; el techo frena un error de tipeo);
//    · la SUGERENCIA mira además la ocupación propia: una noche libre que se
//      acerca baja un poco; una noche en que el resto de la casa ya está
//      ocupado sube un poco. Siempre dice POR QUÉ.
//  DÓNDE VIVE (tarifas-2, Mauro: «centralicemos todo lo relativo a tarifas, limpiezas, bases y
//  temporada dentro de la misma ventana, y que el sitio muestre y cargue a partir de esa información
//  el precio que se sugiere automáticamente dependiendo del momento del año»):
//    · `cabanas/{id}.tarifas` (PÚBLICO, lo lee el sitio sin sesión): { noche (la base), limpieza,
//      extraPersona, moneda, piso, techo, reglas[] } — se edita SÓLO en «Tarifas»;
//    · `tarifas/{id}` (privado): { ajustes, calibracion } — lo que depende de la ocupación propia y
//      del historial de Airbnb, que no es para el sitio.
//  El sitio usa `precioDesde` y `cotizar` con las reglas, SIN los ajustes por ocupación.
//  La CALIBRACIÓN sale del historial de Airbnb (CSV exportado de «Ganancias»):
//  se lee en el navegador y se guardan sólo los factores por mes, nunca las
//  filas (llevan nombres de huéspedes).
// ════════════════════════════════════════════════════════════

export const SELLO_TARIFAS = 'tarifas-4';

const DIA = 86400000;
const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const deIso = (s) => { const [a, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
export const sumarDias = (s, n) => iso(new Date(deIso(s).getTime() + n * DIA));
export const diasEntre = (a, b) => Math.round((deIso(b) - deIso(a)) / DIA);
export const esFecha = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(deIso(s)) === s;
const num = (v, def = 0) => { const n = Number(v); return Number.isFinite(n) ? n : def; };
const redondear = (n) => Math.round(n / 5) * 5;          // diarias de a R$ 5
export const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const MODOS = { porc: '% sobre la base', monto: 'R$ más o menos', fijo: 'precio fijo' };

export const idNuevo = () => 'r' + Math.random().toString(36).slice(2, 9);

// ── Normalizar lo que llega de la base ───────────────────────
export function leerTarifa(doc, cabana) {
  const d = doc || {};
  const t = (cabana && cabana.tarifas) || {};
  // Lo público manda (cabanas/{id}.tarifas); lo de `tarifas/{id}` sólo si allá todavía no hay (tarifas-1).
  const pub = (k) => (t[k] !== undefined && t[k] !== null ? t[k] : d[k]);
  const reglas = (Array.isArray(pub('reglas')) ? pub('reglas') : []).map(leerRegla).filter(Boolean);
  return {
    base: num(t.noche, num(d.base, 0)),
    piso: num(pub('piso'), 0),
    techo: num(pub('techo'), 0),                           // 0 = sin techo
    moneda: t.moneda || d.moneda || 'BRL',
    limpieza: num(t.limpieza, num(d.limpieza, 0)),
    extraPersona: num(t.extraPersona, num(d.extraPersona, 0)),
    personasBase: num(cabana && cabana.capacidad && cabana.capacidad.base, num(d.personasBase, 0)),
    reglas,
    ajustes: {
      ultimoMinuto: { dias: num(d.ajustes?.ultimoMinuto?.dias, 7), porc: num(d.ajustes?.ultimoMinuto?.porc, 10) },
      demanda: { umbral: num(d.ajustes?.demanda?.umbral, 0.66), porc: num(d.ajustes?.demanda?.porc, 10) },
    },
    calibracion: d.calibracion && typeof d.calibracion === 'object' ? d.calibracion : null,
  };
}
export function leerRegla(r) {
  if (!r || typeof r !== 'object') return null;
  const tipo = ['rango', 'fecha', 'dias'].includes(r.tipo) ? r.tipo : 'rango';
  const desde = esFecha(r.desde) ? r.desde : '';
  const hasta = tipo === 'fecha' ? desde : (esFecha(r.hasta) ? r.hasta : '');
  if (tipo !== 'dias' && (!desde || !hasta || hasta < desde)) return null;
  if (tipo === 'dias' && desde && hasta && hasta < desde) return null;
  const dias = Array.isArray(r.dias) ? [...new Set(r.dias.map(Number).filter((n) => n >= 0 && n <= 6))].sort() : [];
  if (tipo === 'dias' && !dias.length) return null;
  const modo = MODOS[r.modo] ? r.modo : 'porc';
  return {
    id: String(r.id || idNuevo()),
    nombre: String(r.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Sin nombre',
    tipo, desde, hasta, dias, modo,
    valor: num(r.valor, 0),
    minNoches: Math.max(0, Math.round(num(r.minNoches, 0))),
    activa: r.activa !== false,
    ...(r.provisoria ? { provisoria: true } : {}),
    ...(r.origen ? { origen: String(r.origen).slice(0, 40) } : {}),
  };
}
const entero0 = (v) => Math.max(0, Math.round(num(v, 0)));
/** Lo PÚBLICO, que va a `cabanas/{id}.tarifas` y lee el sitio: base, limpieza, extra, piso, techo y reglas. */
export const paraGuardarPublico = (t) => ({
  noche: entero0(t.base), limpieza: entero0(t.limpieza), extraPersona: entero0(t.extraPersona), moneda: t.moneda || 'BRL',
  piso: entero0(t.piso), techo: entero0(t.techo),
  reglas: t.reglas.map(leerRegla).filter(Boolean),
});
/** Lo PRIVADO, que va a `tarifas/{id}`: los ajustes por ocupación y el resumen de la calibración. */
export const paraGuardarPrivado = (t) => ({
  ajustes: t.ajustes,
  ...(t.calibracion ? { calibracion: t.calibracion } : {}),
});

/** Para el SITIO: la diaria más baja de las próximas `dias` noches (sólo reglas, sin la ocupación). */
export function precioDesde(t, hoy, dias = 7) {
  let min = Infinity, dia = hoy;
  for (let i = 0; i < dias; i++, dia = sumarDias(dia, 1)) min = Math.min(min, precioDelDia(t, dia).precio);
  return Number.isFinite(min) ? min : 0;
}

// ── El precio de una noche ───────────────────────────────────
const aplica = (r, dia) => r.activa && (r.tipo === 'dias'
  ? r.dias.includes(deIso(dia).getUTCDay()) && (!r.desde || dia >= r.desde) && (!r.hasta || dia <= r.hasta)
  : dia >= r.desde && dia <= r.hasta);
const impacto = (precio, base, r) => r.modo === 'fijo' ? r.valor
  : r.modo === 'monto' ? precio + r.valor
  : precio + base * (r.valor / 100);

/** La temporada que manda en esa noche (o null): la fecha puntual antes que el rango; entre rangos, el más corto; empate, el último. */
export function reglaQueManda(t, dia) {
  let mejor = null;
  t.reglas.forEach((r, i) => {
    if (r.tipo === 'dias' || !aplica(r, dia)) return;
    const k = [r.tipo === 'fecha' ? 0 : 1, diasEntre(r.desde, r.hasta), -i];
    if (!mejor || k[0] < mejor.k[0] || (k[0] === mejor.k[0] && (k[1] < mejor.k[1] || (k[1] === mejor.k[1] && k[2] < mejor.k[2])))) mejor = { r, k };
  });
  return mejor ? mejor.r : null;
}

/** { precio, sinTope, temporada, ajustes[], minNoches, tope: 'piso'|'techo'|null } */
export function precioDelDia(t, dia) {
  const temp = reglaQueManda(t, dia);
  let p = t.base;
  if (temp) p = impacto(p, t.base, temp);
  const ajustes = [];
  // Un PRECIO FIJO de temporada es el precio: el fin de semana no lo mueve (el Réveillon a R$ 1.500 vale 1.500 el viernes).
  if (!(temp && temp.modo === 'fijo'))
    for (const r of t.reglas) if (r.tipo === 'dias' && aplica(r, dia)) { p = r.modo === 'fijo' ? r.valor : impacto(p, p, r); ajustes.push(r.nombre); }
  const sinTope = redondear(p);
  let precio = sinTope, tope = null;
  if (t.piso > 0 && precio < t.piso) { precio = t.piso; tope = 'piso'; }
  if (t.techo > 0 && precio > t.techo) { precio = t.techo; tope = 'techo'; }
  const minNoches = Math.max(1, temp ? temp.minNoches : 0, ...t.reglas.filter((r) => r.tipo === 'dias' && aplica(r, dia)).map((r) => r.minNoches));
  return { precio, sinTope, temporada: temp ? temp.nombre : null, provisoria: !!(temp && temp.provisoria), ajustes, minNoches, tope };
}

/**
 * La SUGERENCIA de una noche: el precio de las reglas, más lo que dice la casa.
 * ctx = { hoy, ocupada (esta cabaña), otrasOcupadas (0..1: qué parte del resto de la casa ya está ocupada esa noche) }.
 */
export function sugerencia(t, dia, ctx = {}) {
  const p = precioDelDia(t, dia);
  const motivos = [];
  if (p.temporada) motivos.push(p.temporada + (p.provisoria ? ' (valor provisorio)' : ''));
  motivos.push(...p.ajustes);
  let precio = p.sinTope;
  if (!ctx.ocupada) {
    const faltan = ctx.hoy ? diasEntre(ctx.hoy, dia) : Infinity;
    if ((ctx.otrasOcupadas || 0) >= t.ajustes.demanda.umbral && t.ajustes.demanda.porc) {
      precio = redondear(precio * (1 + t.ajustes.demanda.porc / 100));
      motivos.push(`el resto de la casa está ocupado (+${t.ajustes.demanda.porc}%)`);
    } else if (faltan >= 0 && faltan <= t.ajustes.ultimoMinuto.dias && t.ajustes.ultimoMinuto.porc) {
      precio = redondear(precio * (1 - t.ajustes.ultimoMinuto.porc / 100));
      motivos.push(`noche libre a ${faltan} día${faltan === 1 ? '' : 's'} (−${t.ajustes.ultimoMinuto.porc}%)`);
    }
  }
  let tope = null;
  if (t.piso > 0 && precio < t.piso) { precio = t.piso; tope = 'piso'; motivos.push('sube al piso'); }
  if (t.techo > 0 && precio > t.techo) { precio = t.techo; tope = 'techo'; motivos.push('baja al techo'); }
  if (!motivos.length) motivos.push('precio base (baja temporada)');
  return { precio, minNoches: p.minNoches, temporada: p.temporada, provisoria: p.provisoria, motivos, tope };
}

/** Cotizar una estadía: noche a noche, más limpieza y personas extra. */
export function cotizar(t, desde, hasta, personas = 0, ctx = {}) {
  if (!esFecha(desde) || !esFecha(hasta) || hasta <= desde) return null;
  const noches = [];
  for (let d = desde; d < hasta; d = sumarDias(d, 1)) noches.push({ dia: d, ...sugerencia(t, d, ctx[d] || {}) });
  const subtotal = noches.reduce((s, n) => s + n.precio, 0);
  const extras = Math.max(0, Math.round(num(personas)) - (t.personasBase || 0));
  const extra = t.personasBase && t.extraPersona ? extras * t.extraPersona * noches.length : 0;
  const minNoches = Math.max(...noches.map((n) => n.minNoches));
  return { noches, cantidad: noches.length, subtotal, limpieza: t.limpieza, extra, total: subtotal + t.limpieza + extra,
    minNoches, cumpleMinimo: noches.length >= minNoches, moneda: t.moneda };
}

/** Las noches de una cotización juntas por precio y motivo, en el orden en que aparecen: [{ precio, noches, subtotal, motivo }]. */
export function agruparNoches(noches) {
  const g = new Map();
  for (const n of noches) {
    const motivo = n.motivos.join(' + '), k = n.precio + '|' + motivo, x = g.get(k) || { precio: n.precio, noches: 0, subtotal: 0, motivo };
    x.noches++; x.subtotal += n.precio; g.set(k, x);
  }
  return [...g.values()];
}

/** Cuántas noches libres quedan pegadas antes de la entrada y desde la salida, hasta la reserva vecina: { antes, despues }. null = más de `tope`, o no hay reserva cerca.
 *  `ocupada(dia)` dice si esa noche está tomada; antes de `hoy` no se mira. */
export function lugarAlrededor(ocupada, desde, hasta, hoy, tope = 14) {
  let antes = null, despues = null;
  for (let i = 0; i <= tope; i++) { const d = sumarDias(desde, -1 - i); if (d < hoy) break; if (ocupada(d)) { antes = i; break; } }
  for (let i = 0; i <= tope; i++) if (ocupada(sumarDias(hasta, i))) { despues = i; break; }
  return { antes, despues };
}

// ── Las temporadas de Florianópolis (punto de partida) ───────
/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher), como aaaa-mm-dd. */
export function pascua(anio) {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anio}-${pad(mes)}-${pad(dia)}`;
}

/**
 * Las temporadas del verano que arranca en diciembre de `anio` (y lo que sigue del
 * año siguiente), PROVISORIAS: salen de fuentes públicas sobre Florianópolis (nov-2026),
 * no de nuestras reservas, y se reemplazan al calibrar. Factores sobre la BAJA.
 */
export function temporadasIniciales(anio) {
  const sig = anio + 1;
  const p = pascua(sig);
  const carnavalSab = sumarDias(p, -50), cenizas = sumarDias(p, -46);
  const r = (nombre, desde, hasta, valor, minNoches) => ({ id: idNuevo(), nombre, tipo: 'rango', desde, hasta, modo: 'porc', valor, minNoches, activa: true, provisoria: true, origen: 'inicial' });
  return [
    r('Diciembre, antes de las fiestas', `${anio}-12-15`, `${anio}-12-26`, 60, 3),
    r('Réveillon', `${anio}-12-27`, `${sig}-01-02`, 300, 5),
    r('Enero', `${sig}-01-03`, `${sig}-01-31`, 150, 5),
    r('Febrero', `${sig}-02-01`, `${sig}-02-28`, 100, 4),
    r('Carnaval', carnavalSab, cenizas, 200, 4),
    r('Marzo', `${sig}-03-01`, `${sig}-03-20`, 30, 2),
    r('Semana Santa', sumarDias(p, -3), p, 50, 3),
    r('Vacaciones de invierno', `${sig}-07-06`, `${sig}-07-31`, 10, 2),
    { id: idNuevo(), nombre: 'Fin de semana', tipo: 'dias', desde: '', hasta: '', dias: [5, 6], modo: 'porc', valor: 10, minNoches: 0, activa: true, provisoria: true, origen: 'inicial' },
  ];
}

// ── La calibración con el historial de Airbnb ────────────────
const sinAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const COLUMNAS = {
  tipo: ['type', 'tipo'],
  inicio: ['start date', 'data de inicio', 'fecha de inicio', 'check-in', 'checkin'],
  noches: ['nights', 'noites', 'noches'],
  anuncio: ['listing', 'anuncio'],
  bruto: ['gross earnings', 'ganhos brutos', 'ganancias brutas', 'ingresos brutos'],
  monto: ['amount', 'valor', 'monto', 'importe'],
  limpieza: ['cleaning fee', 'taxa de limpeza', 'tarifa de limpieza', 'gastos de limpieza'],
};
/** Parte una línea de CSV respetando las comillas. */
function partirCsv(linea, sep) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (q) { if (c === '"' && linea[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}
/** «1.234,56», «1,234.56», «R$ 1234» → número. */
export function numeroDe(s) {
  let t = String(s || '').replace(/[^\d.,-]/g, '');
  if (!t) return NaN;
  const ultC = t.lastIndexOf(','), ultP = t.lastIndexOf('.');
  if (ultC > ultP) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, '');
  return Number(t);
}
/** mm/dd/aaaa (inglés) o dd/mm/aaaa (pt/es) o aaaa-mm-dd → aaaa-mm-dd. */
export function fechaDe(s, diaPrimero) {
  const t = String(s || '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (!m) return '';
  let [a, b, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 100) y += 2000;
  let dia = diaPrimero ? a : b, mes = diaPrimero ? b : a;
  if (mes > 12 && dia <= 12) [dia, mes] = [mes, dia];
  const f = `${y}-${pad(mes)}-${pad(dia)}`;
  return esFecha(f) ? f : '';
}

/**
 * Lee el CSV de «Ganancias» de Airbnb (en inglés, portugués o castellano). Devuelve
 * { filas: [{ anuncio, inicio, noches, porNoche }], anuncios: [nombres], descartadas }.
 * `porNoche` es lo que pagó el huésped por noche SIN la limpieza. No guarda nombres de huéspedes.
 */
export function leerCsvAirbnb(texto) {
  const lineas = String(texto || '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lineas.length < 2) return { filas: [], anuncios: [], descartadas: 0, error: 'El archivo está vacío.' };
  const sep = (lineas[0].match(/;/g) || []).length > (lineas[0].match(/,/g) || []).length ? ';' : ',';
  const cab = partirCsv(lineas[0], sep).map(sinAcento);
  const col = {};
  for (const [k, nombres] of Object.entries(COLUMNAS)) col[k] = cab.findIndex((h) => nombres.includes(h));
  if (col.inicio < 0 || col.noches < 0 || (col.bruto < 0 && col.monto < 0))
    return { filas: [], anuncios: [], descartadas: 0, error: 'No reconozco las columnas: hacen falta la fecha de inicio, las noches y el monto.' };
  const diaPrimero = cab.some((h) => /data de inicio|fecha de inicio/.test(h));
  const filas = []; let descartadas = 0;
  for (const l of lineas.slice(1)) {
    const c = partirCsv(l, sep);
    const tipo = col.tipo >= 0 ? sinAcento(c[col.tipo]) : 'reservation';
    if (!/^(reservation|reserva)$/.test(tipo)) { descartadas++; continue; }
    const inicio = fechaDe(c[col.inicio], diaPrimero), noches = Math.round(numeroDe(c[col.noches]));
    let monto = numeroDe(c[col.bruto >= 0 ? col.bruto : col.monto]);
    const limp = col.limpieza >= 0 ? numeroDe(c[col.limpieza]) : 0;
    if (Number.isFinite(limp) && limp > 0 && limp < monto) monto -= limp;
    if (!inicio || !(noches > 0) || !(monto > 0)) { descartadas++; continue; }
    filas.push({ anuncio: col.anuncio >= 0 ? String(c[col.anuncio] || '').slice(0, 80) : '', inicio, noches, porNoche: monto / noches });
  }
  return { filas, anuncios: [...new Set(filas.map((f) => f.anuncio))].sort(), descartadas, error: filas.length ? '' : 'No encontré reservas en el archivo.' };
}

/**
 * Factor por MES a partir del historial: la diaria media de cada mes (noche a noche,
 * repartiendo cada estadía en los meses que toca) dividida la de REFERENCIA (la base
 * de la cabaña o, si no hay, la mediana de los tres meses más baratos).
 * Un mes con menos de `minimo` noches no da factor (no se inventa con dos reservas).
 */
export function calibrar(filas, base = 0, minimo = 5) {
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, noches: 0, suma: 0 }));
  for (const f of filas) for (let i = 0; i < f.noches; i++) {
    const m = deIso(sumarDias(f.inicio, i)).getUTCMonth();
    meses[m].noches++; meses[m].suma += f.porNoche;
  }
  for (const m of meses) m.adr = m.noches ? m.suma / m.noches : 0;
  const conDatos = meses.filter((m) => m.noches >= minimo);
  const baratos = [...conDatos].sort((a, b) => a.adr - b.adr).slice(0, 3).map((m) => m.adr).sort((a, b) => a - b);
  const ref = base > 0 ? base : (baratos.length ? baratos[Math.floor((baratos.length - 1) / 2)] : 0);
  return {
    referencia: ref, reservas: filas.length, noches: filas.reduce((s, f) => s + f.noches, 0),
    meses: meses.map((m) => ({ mes: m.mes, noches: m.noches, adr: Math.round(m.adr), factor: m.noches >= minimo && ref ? Math.round((m.adr / ref) * 100) / 100 : null })),
  };
}

const NOMBRE_MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombreMes = (m) => NOMBRE_MES[m - 1];

/**
 * Las reglas que deja la calibración para un año: una por mes con factor (redondeado a 5 %),
 * salvo los meses que quedan en la base. Reemplazan a las «iniciales» del mismo mes; las
 * puestas a mano no se tocan. Réveillon, Carnaval y Semana Santa quedan como estaban:
 * con tan pocas noches por año, el historial no alcanza para calibrarlas solas.
 */
export function reglasDeCalibracion(cal, anio) {
  const out = [];
  for (const m of cal.meses) {
    if (m.factor == null) continue;
    const porc = Math.round(((m.factor - 1) * 100) / 5) * 5;
    if (Math.abs(porc) < 5) continue;
    const y = m.mes >= 12 ? anio : anio + 1;
    const desde = `${y}-${pad(m.mes)}-01`;
    const hasta = sumarDias(`${m.mes === 12 ? y + 1 : y}-${pad(m.mes === 12 ? 1 : m.mes + 1)}-01`, -1);
    out.push({ id: idNuevo(), nombre: `${nombreMes(m.mes)[0].toUpperCase() + nombreMes(m.mes).slice(1)} (calibrado)`, tipo: 'rango', desde, hasta,
      modo: 'porc', valor: porc, minNoches: 0, activa: true, origen: 'calibracion' });
  }
  return out;
}
/** Junta: saca las iniciales PROVISORIAS de los meses que ahora tienen dato, deja todo lo demás.
 *  El MÍNIMO DE NOCHES no sale del historial: se hereda de la regla que se reemplaza (enero sigue pidiendo 5). */
export function aplicarCalibracion(reglas, nuevas) {
  const tapados = new Set(nuevas.map((r) => r.desde.slice(0, 7)));
  const mesesDe = (r) => { const s = new Set(); for (let d = r.desde; d <= r.hasta; d = sumarDias(d, 1)) s.add(d.slice(0, 7)); return s; };
  for (const n of nuevas) {
    if (n.minNoches) continue;
    const previa = reglas.find((r) => r.tipo === 'rango' && (r.origen === 'inicial' || r.origen === 'calibracion')
      && !/r[ée]veillon|carnaval|semana santa/i.test(r.nombre) && mesesDe(r).has(n.desde.slice(0, 7)));
    if (previa && previa.minNoches) n.minNoches = previa.minNoches;
  }
  const quedan = reglas.filter((r) => {
    if (r.origen === 'calibracion') return false;                       // la calibración anterior se reemplaza
    if (r.origen !== 'inicial' || r.tipo !== 'rango') return true;
    if (/r[ée]veillon|carnaval|semana santa/i.test(r.nombre)) return true;
    return ![...mesesDe(r)].every((m) => tapados.has(m));
  });
  return [...quedan, ...nuevas];
}
