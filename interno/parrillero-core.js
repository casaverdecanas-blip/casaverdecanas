// parrillero-core.js — las reservas del parrillero contadas en palabras, para el aviso, el Inicio y Timón. Sello: parrillero-core-1 (28-dic-2026).
// Mauro: «tiene que dar un aviso por WhatsApp ya que es un asunto importante a coordinar y también generar un aviso en la página de administradores».
// Sin Firebase ni DOM. Lo usan parrillero.html, index.html y pendientes.js; banco: netlify/pruebas/parrillero.mjs.
const sumar = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const diaCorto = (iso) => { const x = new Date(iso + 'T12:00:00Z'); return ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][x.getUTCDay()] + ' ' + x.getUTCDate() + '/' + (x.getUTCMonth() + 1); };

/** Los turnos seguidos del mismo alojamiento son UNA reserva: [{ cabanaId, origen, desde, hasta, dias, franjas: ['mediodia','noche'], creado }]. */
export function tramos(turnos) {
  const dias = new Map();
  for (const t of turnos || []) {
    const origen = t.origen === 'equipo' ? 'equipo' : 'huesped', k = [t.cabanaId, origen, t.fecha].join('|');
    const d = dias.get(k) || dias.set(k, { cabanaId: t.cabanaId, origen, fecha: t.fecha, franjas: [], creado: 0 }).get(k);
    d.franjas.push(t.franja); d.creado = Math.max(d.creado, t.creadoEn?.toMillis?.() || 0);
  }
  const out = [];
  for (const d of [...dias.values()].sort((a, b) => (a.cabanaId + a.origen + a.fecha).localeCompare(b.cabanaId + b.origen + b.fecha))) {
    d.franjas.sort();
    const u = out[out.length - 1];
    if (u && u.cabanaId === d.cabanaId && u.origen === d.origen && sumar(u.hasta, 1) === d.fecha && u.franjas.join() === d.franjas.join()) { u.hasta = d.fecha; u.dias++; u.creado = Math.max(u.creado, d.creado); }
    else out.push({ cabanaId: d.cabanaId, origen: d.origen, desde: d.fecha, hasta: d.fecha, dias: 1, franjas: d.franjas, creado: d.creado });
  }
  return out.sort((a, b) => a.desde.localeCompare(b.desde) || a.franjas[0].localeCompare(b.franjas[0]));
}

const turno = (f) => (f.length > 1 ? 'todo el día' : f[0] === 'noche' ? 'a la noche' : 'al mediodía');
/** «HOY a la noche», «vie 1/1 a la noche», «del vie 1/1 al dom 3/1, a la noche (3 días)». */
export function cuandoDe(t, hoy = '') {
  if (t.dias > 1) return `del ${diaCorto(t.desde)} al ${diaCorto(t.hasta)}, ${turno(t.franjas)} (${t.dias} días)`;
  return (t.desde === hoy ? 'HOY' : hoy && t.desde === sumar(hoy, 1) ? 'MAÑANA' : diaCorto(t.desde)) + ' ' + turno(t.franjas);
}
/** ¿Está encima? Hoy o mañana (o ya empezó). */
export const apura = (t, hoy) => t.desde <= sumar(hoy, 1) && t.hasta >= hoy;

/** El texto del WhatsApp y del mail: sin el nombre del huésped, sin teléfonos. `nombre(cabanaId)` dice el alojamiento. */
export const textoDelAviso = (turnos, nombre, quien, liberado = false) => (liberado ? '↩️ Parrillero liberado' : '🔥 Parrillero reservado') + '\n'
  + tramos(turnos).map((t) => nombre(t.cabanaId) + ' · ' + cuandoDe(t)).join('\n') + '\n' + (liberado ? 'Lo liberó ' : 'Lo anotó ') + (quien || 'el equipo') + '. Se ve en el panel: Reservas parrillero.';
