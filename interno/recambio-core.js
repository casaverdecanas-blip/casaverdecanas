// recambio-core.js — cuándo toca cambiar la ropa blanca durante una estadía. Sello: recambio-1 (23-dic-2026).
// Puro: sin Firebase ni DOM (lo usan reservas-core.js y el banco netlify/pruebas/recambio.mjs).
//
// Mauro, 23-dic-2026: «el juego de recambio es algo que nosotros le tenemos que proveer en medio de la estadía… En principio cada 4 días
// a definir… es simplemente un recordatorio que se tiene que tildar, si no queda como pendiente». Y: «la persona puede optar por hacerlo
// ella misma, lavar y tender».
//
// Cada recordatorio es una actividad `recambio-<reservaId>-<n>` (fase 'recambio'), así aparece sola en «Tareas de hoy», en los avisos del
// teléfono y en Timón, y sigue sin responder hasta que alguien conteste. Los días se eligen por cabaña: `cabanas/{id}.recambioDias`
// (Datos de cabañas; 0 = no recordar). LA MISMA CUENTA está en datos-taller, herramientas/reservas.mjs (la ronda): si cambia una, cambia la otra.

export const DIAS_RECAMBIO = 4;
export const NOCHES_QUE_QUEDAN = 2;     // con una sola noche por delante no se cambia: se va al otro día
export const LO_LAVA = 'El huésped lava y tiende por su cuenta';

const esISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''));
const sumar = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const corta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);

export function cadaCuanto(cabana) {
  const n = cabana?.recambioDias;
  return n === undefined || n === null || n === '' || !(Number(n) >= 0) ? DIAS_RECAMBIO : Math.min(60, Math.floor(Number(n)));
}

/** Los recordatorios que le corresponden a una reserva: [{ id, datos }]. */
export function recambiosDe(r, cabana, nombreCab) {
  const cada = cadaCuanto(cabana);
  if (!r || r.estado !== 'confirmada' || !esISO(r.checkIn) || !esISO(r.checkOut) || !cada) return [];
  const out = [], tope = sumar(r.checkOut, -NOCHES_QUE_QUEDAN);
  for (let n = 1, d = sumar(r.checkIn, cada); d <= tope && n < 100; n++, d = sumar(d, cada)) {
    out.push({ id: 'recambio-' + r.id + '-' + n, datos: {
      titulo: 'Recambio de ropa blanca ' + nombreCab + ' · ' + corta(d),
      detalle: 'Llevar sábanas y toallas limpias a ' + (r.clienteNombre || 'los huéspedes') + '. Día ' + (n * cada) + ' de la estadía (' + corta(r.checkIn)
        + ' al ' + corta(r.checkOut) + '). Si prefieren lavar y tender ellos, respondé «Lo lava el huésped» o «No hace falta».',
      cabanaId: r.cabanaId, reservaId: r.id, fase: 'recambio', fechaInicio: d, fechaVencimiento: d } });
  }
  return out;
}

/** Qué hay que escribir para que los recordatorios coincidan con las reservas. Lo hecho, lo borrado a mano y lo ya pasado no se tocan;
    `existentes` son las actividades de fase 'recambio'. Devuelve { crear, corregir, borrar }. */
export function planRecambios(reservas, existentes, cabanas, nombreDe, hoy) {
  const plan = { crear: [], corregir: [], borrar: [] };
  for (const r of reservas || []) {
    const debe = new Map(recambiosDe(r, (cabanas || []).find((c) => c.id === r.cabanaId), nombreDe(r.cabanaId)).map((x) => [x.id, x.datos]));
    const suyas = (existentes || []).filter((a) => a.reservaId === r.id && a.fase === 'recambio');
    for (const [id, datos] of debe) {
      const a = suyas.find((x) => x.id === id);
      if (!a) { if (datos.fechaInicio >= hoy) plan.crear.push({ id, datos }); }
      else if (!a.hecho && !a.eliminado && Object.keys(datos).some((k) => a[k] !== datos[k])) plan.corregir.push({ id, datos });
    }
    for (const a of suyas) {
      if (a.hecho || a.eliminado || debe.has(a.id)) continue;
      if (r.estado === 'anulada' || String(a.fechaInicio) >= hoy) plan.borrar.push(a.id);
    }
  }
  return plan;
}
