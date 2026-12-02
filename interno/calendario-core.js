// ═══════════════════════════════════════════════════════════════════
//  calendario-core.js — el color y el RENGLÓN de cada cabaña en el calendario de ocupación. Sello: calendario-1 (2-dic-2026).
//  Sin Firebase, sin DOM: lo importan calendario.html, cabanas.html y su banco (netlify/pruebas/calendario.mjs).
//
//  Flor y Mauro, 2-dic-2026: «cuando se pone un color para cada una de las cabañas, además del color también guardar la posición y
//  respetar siempre en la visualización, estén o no ocupadas, cada cabaña en su línea, en su mismo nivel».
//
//  DÓNDE VIVE: `cabanas/{id}.calendario = { color: '#rrggbb', fila: 1..N }`. Se edita en «Datos de cabañas».
//   · `fila` es el renglón que ESA cabaña ocupa dentro de la casilla de cada día, siempre el mismo, esté ocupada o no (si no lo
//     está, queda el hueco). Dos cabañas no comparten renglón.
//   · Si una cabaña no tiene lo guardado (cabañas viejas o nuevas), el color y el renglón salen de su lugar en la lista
//     (`orden`), que es como se pintaba hasta hoy: nada cambia de golpe, y al guardar se vuelve explícito.
// ═══════════════════════════════════════════════════════════════════

export const SELLO_CALENDARIO = 'calendario-1';
/** Los colores de siempre, en el orden de siempre: bosque, loft, departamento, Tiny… */
export const PALETA = ['#2a9d8f', '#e76f51', '#4361ee', '#b8860b', '#7209b7', '#2b9348', '#d62828', '#6c757d'];

export const colorValido = (c) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.trim()) ? c.trim().toLowerCase() : null);
const filaValida = (f) => { const n = Number(f); return Number.isInteger(n) && n >= 1 && n <= 24 ? n : null; };

/**
 * Para cada cabaña (todas, también las desactivadas: su lugar no lo ocupa otra): { color, fila }.
 * 1) lo guardado manda; 2) si dos cabañas piden el mismo renglón, gana la de menor `orden` y la otra pasa al primer renglón libre;
 * 3) las que no tienen nada guardado toman el primer renglón libre, en el orden de la lista; 4) el color que falta sale de la paleta
 * según el renglón (así color y lugar van juntos).
 */
export function lugaresDelCalendario(cabanas) {
  const orden = [...(cabanas || [])].sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0) || String(a.id).localeCompare(String(b.id)));
  const res = {}, tomadas = new Set();
  for (const c of orden) {
    const f = filaValida(c.calendario && c.calendario.fila);
    if (f && !tomadas.has(f)) { res[c.id] = { fila: f }; tomadas.add(f); }
  }
  let n = 1;
  for (const c of orden) if (!res[c.id]) { while (tomadas.has(n)) n++; res[c.id] = { fila: n }; tomadas.add(n); }
  for (const c of orden) res[c.id].color = colorValido(c.calendario && c.calendario.color) || PALETA[(res[c.id].fila - 1) % PALETA.length];
  return res;
}

/** Cuántos renglones tiene cada casilla: el mayor renglón de las cabañas (mínimo, tantos como cabañas). */
export const cantidadDeFilas = (lugares) => Math.max(0, ...Object.values(lugares || {}).map((l) => l.fila));

/**
 * Los renglones de UN día: un arreglo de largo `filas` (más los de reservas de una cabaña que ya no existe, al final).
 * Cada lugar es null (hueco: la cabaña no está ocupada) o { color, entrada, doble }:
 *  · entrada: ese día entra una reserva de esa cabaña; doble: hay más de una reserva activa en la misma cabaña (un choque: se marca).
 * `reservasDelDia` = las reservas confirmadas que ocupan ese día.
 */
export function renglonesDelDia(reservasDelDia, lugares, fecha) {
  const filas = cantidadDeFilas(lugares);
  const out = Array.from({ length: filas }, () => null);
  let extra = filas;
  const sueltas = {};
  for (const r of reservasDelDia || []) {
    const l = lugares[r.cabanaId];
    let i;
    if (l) i = l.fila - 1;
    else { if (sueltas[r.cabanaId] === undefined) sueltas[r.cabanaId] = extra++; i = sueltas[r.cabanaId]; }
    const color = l ? l.color : PALETA[PALETA.length - 1];
    const entra = r.checkIn === fecha;
    if (!out[i]) out[i] = { color, entrada: entra, doble: false };
    else { out[i].doble = true; out[i].entrada = out[i].entrada || entra; }
  }
  for (let k = 0; k < out.length; k++) if (out[k] === undefined) out[k] = null;
  return out;
}
