// ingresos-core.js — la cuenta del análisis de ingresos por franja de fechas. Sello: ingresos-2 (21-dic-2026: filtro por origen).
// Puro: sin Firebase ni DOM (lo usan interno/ingresos.html y el banco netlify/pruebas/ingresos.mjs).
//
// Mauro: «actualizá en la página de Casa Verde las herramientas del artefacto para visualizar el análisis de ingresos
// estimados por franja temporal seleccionada, usando la información que se guarda en las reservas».
//
// De dónde sale cada número (todo es lo que YA está guardado; esta pantalla lee y no escribe):
//  · una RESERVA da cabaña, llegada y salida; su GRUPO (`grupos/{grupoId}`) da el total y la moneda;
//  · un grupo con varias cabañas reparte su total entre ellas según las noches de cada una;
//  · las anuladas y canceladas no cuentan; las reservas de Airbnb traen el NETO («Tú ganas»), las directas lo pactado;
//  · cada moneda se deja como se pactó y sólo se convierte reales → dólares para el subtotal (cambio editable);
//  · «por llegada»: la reserva cuenta entera si llega dentro de la franja; «por noches»: se prorratea por las noches
//    que caen dentro (útil para un mes cortado por una estadía larga).
// Es lo pactado, no lo cobrado: lo cobrado (pagos/) se muestra aparte.

export const CAMBIO_BASE = { fecha: '2026-12-18', brlPorUsd: 5.6807, fuente: 'BCB PTAX venta' };
export const NO_CUENTAN = ['cancelada', 'anulada'];

const MS_DIA = 864e5;
const dia = (s) => Date.parse(String(s).slice(0, 10) + 'T00:00:00Z');
export const noches = (r) => Math.max(1, Math.round((dia(r.checkOut) - dia(r.checkIn)) / MS_DIA));
const redondear = (n) => Math.round(n * 100) / 100;
const numero = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };

/** Nombre corto de una cabaña (`nombre` puede ser texto o {es, pt, en}). */
export function nombreDe(c) {
  if (!c) return '';
  const n = c.nombre;
  return (n && typeof n === 'object' ? (n.es || n.pt || n.en) : n) || c.id || '';
}

/** Las reservas que cuentan (no anuladas/canceladas), con su grupo. */
export function activas(reservas) {
  return (reservas || []).filter((r) => r && r.checkIn && r.checkOut && !NO_CUENTAN.includes(r.estado));
}

/**
 * Reparte el total de cada grupo entre sus reservas por noches y devuelve una línea por reserva:
 *   { id, grupoId, cabanaId, checkIn, checkOut, noches, moneda, monto, origen, conPrecio }
 * Un grupo que no está en `grupos` cae a la suma de los totales de sus reservas (formato viejo).
 */
export function lineas(reservas, grupos) {
  const g = new Map((grupos || []).map((x) => [x.id, x]));
  const porGrupo = new Map();
  for (const r of activas(reservas)) {
    const k = r.grupoId || r.id;
    if (!porGrupo.has(k)) porGrupo.set(k, []);
    porGrupo.get(k).push(r);
  }
  const out = [];
  for (const [k, rs] of porGrupo) {
    const gr = g.get(k);
    const total = gr && gr.total != null ? numero(gr.total) : rs.reduce((s, r) => s + numero(r.total ?? r.totalBRL), 0);
    const moneda = (gr && gr.moneda) || rs[0].moneda || rs[0].monedaReserva || 'BRL';
    const nt = rs.reduce((s, r) => s + noches(r), 0);
    for (const r of rs) {
      out.push({ id: r.id, grupoId: k, cabanaId: r.cabanaId, checkIn: String(r.checkIn).slice(0, 10), checkOut: String(r.checkOut).slice(0, 10),
        noches: noches(r), moneda, monto: redondear(total * noches(r) / nt), origen: r.origen || 'directa', conPrecio: total > 0 });
    }
  }
  return out;
}

/** ¿La línea pasa el filtro de origen? 'todos' (o vacío), 'airbnb' o 'directa' (todo lo que no es de Airbnb). */
export const pasaOrigen = (l, origen) => !origen || origen === 'todos' || (origen === 'airbnb' ? l.origen === 'airbnb' : l.origen !== 'airbnb');

/** Noches de [ini, fin) que caen dentro de [desde, hasta] (ambas incluidas, AAAA-MM-DD). */
export function nochesDentro(ini, fin, desde, hasta) {
  const a = Math.max(dia(ini), dia(desde));
  const b = Math.min(dia(fin), dia(hasta) + MS_DIA);
  return Math.max(0, Math.round((b - a) / MS_DIA));
}

/**
 * El análisis de una franja.
 *   opciones: { desde, hasta (AAAA-MM-DD), modo: 'llegada' | 'noches', cambio (R$ por US$), cabanas }
 * Devuelve { filas, suma, cambio, modo, avisos } con una fila por cabaña (aunque no tenga reservas, si viene en `cabanas`).
 */
export function analizar(reservas, grupos, opciones) {
  const { desde, hasta, modo = 'llegada', cabanas = [] } = opciones;
  const cambio = numero(opciones.cambio) > 0 ? numero(opciones.cambio) : CAMBIO_BASE.brlPorUsd;
  const porCab = new Map();
  const ordenCab = [];
  for (const c of cabanas) { if (c.activa === false) continue; ordenCab.push(c.id); porCab.set(c.id, { id: c.id, nombre: nombreDe(c), reservas: 0, noches: 0, usd: 0, brl: 0, otras: 0, sinPrecio: 0, airbnb: 0 }); }
  for (const l of lineas(reservas, grupos)) {
    if (!pasaOrigen(l, opciones.origen)) continue;
    let parte = 1, n = l.noches;
    if (modo === 'noches') {
      n = nochesDentro(l.checkIn, l.checkOut, desde, hasta);
      if (!n) continue;
      parte = n / l.noches;
    } else if (l.checkIn < desde || l.checkIn > hasta) continue;
    if (!porCab.has(l.cabanaId)) { ordenCab.push(l.cabanaId); porCab.set(l.cabanaId, { id: l.cabanaId, nombre: l.cabanaId, reservas: 0, noches: 0, usd: 0, brl: 0, otras: 0, sinPrecio: 0, airbnb: 0 }); }
    const f = porCab.get(l.cabanaId);
    const m = l.monto * parte;
    f.reservas++; f.noches += n;
    if (l.moneda === 'USD') f.usd += m; else if (l.moneda === 'BRL') f.brl += m; else f.otras += m;
    if (!l.conPrecio) f.sinPrecio++;
    if (l.origen === 'airbnb') f.airbnb += m * (l.moneda === 'USD' ? 1 : 0) + (l.moneda === 'BRL' ? m / cambio : 0);
  }
  const filas = ordenCab.map((id) => porCab.get(id)).map((f) => {
    const brlUsd = f.brl / cambio;
    return { ...f, usd: redondear(f.usd), brl: redondear(f.brl), brlUsd: redondear(brlUsd), total: redondear(f.usd + brlUsd), airbnb: redondear(f.airbnb) };
  });
  const suma = filas.reduce((s, f) => ({ reservas: s.reservas + f.reservas, noches: s.noches + f.noches, usd: s.usd + f.usd, brl: s.brl + f.brl,
    brlUsd: s.brlUsd + f.brlUsd, total: s.total + f.total, sinPrecio: s.sinPrecio + f.sinPrecio, airbnb: s.airbnb + f.airbnb, otras: s.otras + f.otras }),
    { reservas: 0, noches: 0, usd: 0, brl: 0, brlUsd: 0, total: 0, sinPrecio: 0, airbnb: 0, otras: 0 });
  for (const k of ['usd', 'brl', 'brlUsd', 'total', 'airbnb', 'otras']) suma[k] = redondear(suma[k]);
  const avisos = [];
  if (suma.sinPrecio) avisos.push(suma.sinPrecio + ' reserva' + (suma.sinPrecio > 1 ? 's' : '') + ' sin precio cargado: figuran en cero y el total queda corto.');
  if (suma.otras) avisos.push('Hay montos en otra moneda que no se convierten: ' + suma.otras + '.');
  return { filas, suma, cambio, modo, desde, hasta, avisos };
}

/** Lo cobrado (pagos/) de los grupos de la franja, por moneda de la reserva. */
export function cobrado(pagos, reservas, grupos, opciones) {
  const ids = new Set(lineas(reservas, grupos)
    .filter((l) => pasaOrigen(l, opciones.origen))
    .filter((l) => opciones.modo === 'noches' ? nochesDentro(l.checkIn, l.checkOut, opciones.desde, opciones.hasta) > 0 : l.checkIn >= opciones.desde && l.checkIn <= opciones.hasta)
    .map((l) => l.grupoId));
  const por = { USD: 0, BRL: 0 };
  for (const p of pagos || []) {
    if (!p || !ids.has(p.grupoId)) continue;
    const mon = p.monedaReserva || p.moneda || 'BRL';
    if (mon in por) por[mon] += numero(p.monto);
  }
  return { USD: redondear(por.USD), BRL: redondear(por.BRL) };
}

/** Meses AAAA-MM entre dos fechas (para las barras por mes). */
export function mesesEntre(desde, hasta) {
  const out = []; let [a, m] = desde.slice(0, 7).split('-').map(Number);
  const fin = hasta.slice(0, 7);
  while (`${a}-${String(m).padStart(2, '0')}` <= fin && out.length < 60) { out.push(`${a}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; a++; } }
  return out;
}
export const ultimoDia = (mes) => { const [a, m] = mes.split('-').map(Number); return `${mes}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0')}`; };

/** Ingreso por mes (modo de la franja), en dólares, con la misma cuenta que `analizar`. */
export function porMes(reservas, grupos, opciones) {
  return mesesEntre(opciones.desde, opciones.hasta).map((mes) => {
    const d = mes + '-01' > opciones.desde ? mes + '-01' : opciones.desde;
    const h = ultimoDia(mes) < opciones.hasta ? ultimoDia(mes) : opciones.hasta;
    const a = analizar(reservas, grupos, { ...opciones, desde: d, hasta: h });
    return { mes, total: a.suma.total, reservas: a.suma.reservas };
  });
}

/**
 * La revisión de las reservas: lo que huele mal en lo guardado (no lo corrige).
 * Devuelve [{ tipo, id, texto }]. No lleva nombres ni teléfonos: sólo ids, cabañas y fechas.
 */
export function revisar(reservas, grupos) {
  const g = new Map((grupos || []).map((x) => [x.id, x]));
  const act = activas(reservas);
  const out = [];
  for (const r of act) {
    const donde = (r.cabanaId || '?') + ' ' + String(r.checkIn).slice(0, 10);
    if (!(dia(r.checkOut) > dia(r.checkIn))) out.push({ tipo: 'fechas', id: r.id, texto: 'La salida no es posterior a la llegada (' + donde + ').' });
    if (!r.grupoId || !g.has(r.grupoId)) out.push({ tipo: 'sin-grupo', id: r.id, texto: 'No tiene grupo con el importe (' + donde + ').' });
    else {
      const gr = g.get(r.grupoId);
      if (!(numero(gr.total) > 0)) out.push({ tipo: 'sin-precio', id: r.id, texto: 'El importe está en cero (' + donde + ', ' + (r.origen || 'directa') + ').' });
      if (gr.moneda && !['BRL', 'USD'].includes(gr.moneda)) out.push({ tipo: 'moneda', id: r.id, texto: 'Moneda ' + gr.moneda + ' que el análisis no convierte (' + donde + ').' });
    }
  }
  const porCab = new Map();
  for (const r of act) { if (!porCab.has(r.cabanaId)) porCab.set(r.cabanaId, []); porCab.get(r.cabanaId).push(r); }
  for (const [c, rs] of porCab) {
    rs.sort((a, b) => (a.checkIn < b.checkIn ? -1 : 1));
    for (let i = 1; i < rs.length; i++) {
      if (rs[i].checkIn < rs[i - 1].checkOut) out.push({ tipo: 'solape', id: rs[i].id, texto: 'Se pisa con otra reserva en ' + c + ' (' + String(rs[i].checkIn).slice(0, 10) + ' contra ' + String(rs[i - 1].checkIn).slice(0, 10) + ' → ' + String(rs[i - 1].checkOut).slice(0, 10) + ').' });
    }
  }
  const usados = new Set(act.map((r) => r.grupoId));
  for (const gr of grupos || []) if (!usados.has(gr.id) && numero(gr.total) > 0) out.push({ tipo: 'grupo-huerfano', id: gr.id, texto: 'Un grupo con importe no tiene reservas vigentes (puede ser de una anulada).' });
  return out;
}
