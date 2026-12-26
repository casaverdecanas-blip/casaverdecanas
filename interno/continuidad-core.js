// continuidad-core.js — cuándo una reserva es la CONTINUACIÓN de la que estaba antes. Sello: continuidad-1 (26-dic-2026).
// Puro: sin Firebase ni DOM (lo usan reservas-core.js, reservas.html, calendario.html, index.html y el banco netlify/pruebas/continuidad.mjs).
//
// Mauro, 26-dic-2026: «no es propiamente un checkout porque es la misma familia… es un intercambio interno» y «que tenga la forma de marcar
// que es una continuidad de la reserva que estaba antes, con un acuerdo nuevo quizás».
//
// Dos reservas seguidas en el mismo alojamiento (una termina el día en que empieza la otra) son una continuidad si:
//   · la segunda está MARCADA (`reservas/{id}.continuaDe` = la anterior), aunque el acuerdo sea otro; o
//   · nadie dijo nada y son del mismo acuerdo o del mismo cliente.
// `continuaDe: ''` dice que NO lo es. Entre una y otra no hay control de salida ni limpieza de entrada: queda una tarea (`interno-<id>`), y
// el control de salida es el de la última. La plata no se toca. LA MISMA CUENTA está en datos-taller (herramientas/continuidad.mjs) y en
// Timón (`continuacionDe`, nucleo.js): si cambia una, cambian las tres.

const viva = (r) => !!r && (r.estado === 'confirmada' || r.estado === 'finalizada');
const corta = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const sumar = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const gente = (r) => (Number(r.adultos) || 0) + (Number(r.ninos) || 0) + (Number(r.bebes) || 0);
export const DIAS_ANTES = 7;   // el control de salida de una continuidad se crea recién cuando está cerca

/** La reserva que termina en ese alojamiento justo el día en que empieza ésta, sea o no la misma gente. */
export const pegadaAntes = (r, todas) => (r && r.checkIn && (todas || []).find((x) => x.id !== r.id && viva(x) && x.cabanaId === r.cabanaId && x.checkOut === r.checkIn)) || null;

/** La reserva de la que ésta es continuación, o null. */
export function anteriorDe(r, todas) {
  if (!viva(r) || r.continuaDe === '') return null;
  const p = pegadaAntes(r, todas); if (!p) return null;
  if (r.continuaDe) return p.id === r.continuaDe ? p : null;
  return (p.grupoId && p.grupoId === r.grupoId) || (p.clienteId && p.clienteId === r.clienteId) ? p : null;
}
/** La reserva que continúa a ésta, o null. */
export const siguienteDe = (r, todas) => (viva(r) && (todas || []).find((x) => x.id !== r.id && x.checkIn === r.checkOut && x.cabanaId === r.cabanaId && anteriorDe(x, todas)?.id === r.id)) || null;

/** Qué hay que escribir para que las actividades coincidan: { crear, corregir, borrar }. Lo hecho y lo borrado a mano no se tocan;
    de una tarea que ya existe sólo se corrigen la fecha y el alojamiento, nunca el texto. */
export function planContinuidad(reservas, actividades, nombreDe, hoy) {
  const plan = { crear: [], corregir: [], borrar: [] }, act = Object.fromEntries((actividades || []).map((a) => [a.id, a]));
  const abierta = (a) => !!a && !a.hecho && !a.eliminado, quitar = (id) => { if (abierta(act[id])) plan.borrar.push(id); };
  const poner = (id, datos) => {
    const a = act[id]; if (!a) plan.crear.push({ id, datos });
    else if (abierta(a)) { const c = Object.fromEntries(['cabanaId', 'fechaInicio', 'fechaVencimiento'].filter((k) => a[k] !== datos[k]).map((k) => [k, datos[k]])); if (Object.keys(c).length) plan.corregir.push({ id, datos: c }); }
  };
  for (const r of reservas || []) {
    if (!r.checkIn || !r.checkOut) continue;
    const ant = anteriorDe(r, reservas), sig = siguienteDe(r, reservas), cab = nombreDe(r.cabanaId);
    if (r.checkOut < hoy && !sig) continue;
    if (!ant) quitar('interno-' + r.id);
    if (sig) quitar('checkout-' + r.id);
    const salida = { titulo: 'Check-out ' + cab, detalle: 'Control de salida — inventario y faltantes.', cabanaId: r.cabanaId, reservaId: r.id, fase: 'salida', prioridad: 'rojo', fechaInicio: r.checkOut, fechaVencimiento: r.checkOut };
    if (ant) {
      quitar('limp-' + r.id);
      if (r.checkIn >= hoy) {
        const son = gente(r), eran = gente(ant);
        poner('interno-' + r.id, { titulo: 'Sigue la misma gente en ' + cab + ' · ' + corta(r.checkIn), cabanaId: r.cabanaId, reservaId: r.id, fase: 'interno', fechaInicio: r.checkIn, fechaVencimiento: r.checkIn,
          detalle: 'No es check-out ni entrada: ' + (r.clienteNombre || 'los huéspedes') + ' sigue hasta el ' + corta(r.checkOut) + '. Ese día, llevar sábanas y toallas limpias.'
            + (son !== eran ? ' Pasan de ' + eran + ' a ' + son + ' personas: revisar las camas.' : '') });
      }
      if (!sig && r.checkOut >= hoy && r.checkIn <= sumar(hoy, DIAS_ANTES)) poner('checkout-' + r.id, salida);
    } else if (!sig && r.estado === 'confirmada' && r.checkOut >= hoy && act['limp-' + r.id]?.hecho && !act['checkout-' + r.id]) {
      plan.crear.push({ id: 'checkout-' + r.id, datos: salida });   // dejó de haber continuación: vuelve su control de salida
    }
  }
  return plan;
}
