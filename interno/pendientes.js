// pendientes.js — Lo que en Casa Verde espera a alguien, para mostrarlo en Timón. Sello: pendientes-4 (29-dic-2026, los mensajes sin leer); pendientes-3 (28-dic-2026, el parrillero); pendientes-2 (23-dic-2026): `lista`, cuáles son.
// pendientes-1 (23-dic-2026).
// Mauro, 23-dic-2026: «Timón tiene que coordinar y levantar todas las informaciones de Casa Verde también. Para el caso de los que tenemos la
// aplicación de Timón, la aplicación de Casa Verde es un accesorio».
//
// Se entrega por conector-1.js (Dia.pendientes). Cada renglón es { id, titulo, detalle, href, urgente, lista } (`lista`: cuáles son,
// para la flechita) y se resuelve en SU pantalla: acá no se
// escribe nada. Sólo se pregunta lo que la persona puede leer (las mismas llaves que el menú) y si una lectura falla, las demás salen igual.
// Las cuentas no se copian: el hueco libre es CV2.huecoDelPedido y el vencimiento, CV2.estadoDelPago. Sin montos, teléfonos ni correos.

import { tramos, cuandoDe, apura } from './parrillero-core.js';

const corto = (t, n = 110) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const dm = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso ?? '')) ? Number(iso.slice(8, 10)) + '/' + Number(iso.slice(5, 7)) : '');
const CAMPO = { checkIn: 'la entrada', checkOut: 'la salida', cabanaId: 'la cabaña', estado: 'el estado', adultos: 'cuántos son', ninos: 'los chicos', bebes: 'los bebés', horaEntrada: 'la hora de entrada', horaSalida: 'la hora de salida', llegadaEstimada: 'a qué hora llegan' };
const cuantas = (n, una, varias) => (n === 1 ? '1 ' + una : n + ' ' + varias);

export async function pendientes({ mod, CV2 }, quien, hoy) {
  const { db, collection, getDocs, query, where } = mod;
  const puede = (...ps) => quien.rol === 'admin' || ps.some((p) => quien.permisos?.[p] === true);
  const leer = async (col, campo, valor) => {
    try { return (await getDocs(campo ? query(collection(db, col), where(campo, '==', valor)) : collection(db, col))).docs.map((d) => ({ ...d.data(), id: d.id })); }
    catch (e) { console.warn('pendientes', col, e?.code || e?.message); return []; }
  };
  const nada = Promise.resolve([]), plata = puede('finanzas');
  const [resp, suger, pedidos, cambios, presup, recuerdos, pagar, hon, liq, msjs] = await Promise.all([
    puede('huespedes', 'reservas', 'contenido') ? leer('respuestas', 'estado', 'nuevo') : nada,
    puede('huespedes', 'reservas', 'contenido') ? leer('sugerencias', 'estado', 'nueva') : nada,
    leer('pedidos_alquiler', 'estado', 'nuevo'),
    puede('reservas') ? leer('cambios_reserva', 'estado', 'pendiente') : nada,
    puede('reservas') ? leer('reservas', 'estado', 'presupuesto') : nada,
    puede('contenido') ? leer('recuerdos', 'estado', 'pendiente') : nada,
    plata ? leer('por_pagar') : nada,
    plata ? leer('honorarios', 'estado', 'pendiente') : leer('honorarios', 'uid', quien.uid),
    plata ? leer('liquidaciones') : nada,
    leer('avisos', 'uid', quien.uid),
  ]);
  const out = [], poner = (id, titulo, href, detalle = '', urgente = false, lista = []) => out.push({ id, titulo, detalle, href, urgente, lista: lista.filter(Boolean).slice(0, 8) });

  const sinLeer = msjs.filter((m) => !m.leido);
  if (sinLeer.length) poner('mensajes', cuantas(sinLeer.length, 'mensaje de Casa Verde sin leer', 'mensajes de Casa Verde sin leer'), 'mensajes.html', '', false, sinLeer.map((m) => corto(m.texto, 160)));

  const vence = pagar.filter((p) => p.estado !== 'pagado').map((p) => ({ p, est: CV2 ? CV2.estadoDelPago(p.vence, hoy) : '' })).filter((x) => x.est === 'vencido' || x.est === 'pronto')
    .sort((a, b) => String(a.p.vence).localeCompare(String(b.p.vence)));
  for (const { p, est } of vence) poner('pagar:' + p.id, 'Pagar ' + (p.concepto || 'una cuenta'), 'por-pagar.html', (est === 'vencido' ? 'Venció el ' : 'Vence el ') + Number(p.vence.slice(8)) + '/' + Number(p.vence.slice(5, 7)), est === 'vencido', [corto(p.nota || p.detalle)]);
  const darf = liq.filter((l) => !l.darf?.pagado && !l.regimen);
  if (darf.length) poner('darf', cuantas(darf.length, 'impuesto de Airbnb sin pagar', 'impuestos de Airbnb sin pagar'), 'fiscal.html', '', darf.some((l) => (l.fecha ?? '') < hoy), darf.map((l) => (l.fecha ? 'Pago del ' + dm(l.fecha) : '')));
  if (resp.length) poner('respuestas', cuantas(resp.length, 'consulta por contestar', 'consultas por contestar'), 'respuestas.html', 'Con la respuesta ya escrita', true, resp.map((r) => corto([r.para, r.consulta].filter(Boolean).join(': '))));
  if (suger.length) poner('sugerencias', cuantas(suger.length, 'sugerencia de un huésped sin leer', 'sugerencias de huéspedes sin leer'), 'recuerdos.html', '', false, suger.map((s) => corto([s.nombre, s.texto].filter(Boolean).join(': '))));
  if (cambios.length) poner('cambios', cuantas(cambios.length, 'cambio de reserva por confirmar', 'cambios de reservas por confirmar'), 'reservas.html', '', false, cambios.map((c) => corto([[c.clienteNombre, dm(c.checkIn)].filter(Boolean).join(', '), 'cambia ' + (Object.keys(c.cambios || {}).map((k) => CAMPO[k] || k).join(', ') || 'algo') + (c.motivo ? ' (' + c.motivo + ')' : '')].filter(Boolean).join(': '), 200)));
  // El parrillero: lo de hoy y mañana, y lo que se pidió en las últimas 24 horas (28-dic, Mauro: «es un asunto importante a coordinar»).
  if (puede('huespedes', 'reservas', 'contenido')) {
    let ts = []; try { ts = (await getDocs(query(collection(db, 'parrillero'), where('fecha', '>=', hoy)))).docs.map((d) => d.data()); } catch (e) { console.warn('pendientes parrillero', e?.code || e?.message); }
    const l = tramos(ts).filter((t) => apura(t, hoy) || Date.now() - t.creado < 864e5);
    if (l.length) { const cs = await leer('cabanas'), nom = (id) => { const n = cs.find((c) => c.id === id)?.nombre; return id === 'casa' ? 'Uso de la casa' : n?.es || n?.pt || id; };
      poner('parrillero', cuantas(l.length, 'reserva del parrillero para coordinar', 'reservas del parrillero para coordinar'), 'parrillero.html', nom(l[0].cabanaId) + ' · ' + cuandoDe(l[0], hoy), l.some((t) => apura(t, hoy)), l.map((t) => corto(nom(t.cabanaId) + ' · ' + cuandoDe(t, hoy)))); }
  }
  const acuerdos = new Set(presup.map((r) => r.grupoId || r.id)).size;   // un acuerdo con tres cabañas es UN presupuesto
  if (acuerdos) poner('presupuestos', cuantas(acuerdos, 'presupuesto sin confirmar', 'presupuestos sin confirmar'), 'reservas.html', '', false, [...new Map(presup.map((r) => [r.grupoId || r.id, r])).values()].map((r) => corto([r.clienteNombre, r.checkIn ? 'del ' + dm(r.checkIn) + ' al ' + dm(r.checkOut) : ''].filter(Boolean).join(', '))));
  if (pedidos.length && CV2) {
    const [ocup, cabs] = await Promise.all([leer('disponibilidad'), leer('cabanas')]);
    const con = pedidos.filter((p) => CV2.huecoDelPedido(p, ocup, cabs, hoy));
    if (con.length) poner('alquiler', cuantas(con.length, 'pedido de alquiler con lugar libre', 'pedidos de alquiler con lugar libre'), 'pedidos-alquiler.html', 'De Facebook', false, con.map((p) => corto(p.texto, 160)));
  }
  if (recuerdos.length) poner('recuerdos', cuantas(recuerdos.length, 'recuerdo por revisar', 'recuerdos por revisar'), 'recuerdos.html', '', false, recuerdos.map((r) => corto([r.nombre, r.texto].filter(Boolean).join(': '))));
  const deben = hon.filter((h) => h.estado !== 'pagado');
  if (deben.length) poner('honorarios', plata ? cuantas(deben.length, 'cobro del equipo por pagar', 'cobros del equipo por pagar') : cuantas(deben.length, 'cobro tuyo pendiente', 'cobros tuyos pendientes'), 'honorarios.html', '', false, deben.map((h) => corto([plata ? h.nombre : '', h.concepto].filter(Boolean).join(': '))));
  return out;
}

/** ¿Los avisos de esta persona ya salen por Timón? Timón lo deja dicho en su `estado_usuario/{uid}.timon.hasta` (el último día que dejó programado).
    Si nadie abre Timón por una semana, la fecha pasa y la app de Casa Verde vuelve a avisar sola. */
export const avisaTimon = (estado, hoy) => /^\d{4}-\d{2}-\d{2}$/.test(String(estado?.timon?.hasta ?? '')) && estado.timon.hasta >= hoy;

/** Las dos cosas que Timón escribe acá, con la sesión de la persona: lo que contestó a un pedido y hasta qué día deja programados sus avisos. */
export const marcarPedido = ({ db, doc, updateDoc }, id, uid, estado) => updateDoc(doc(db, 'pedidos', id), { ['respuestas.' + uid]: { estado: estado === 'hecho' ? 'hecho' : 'visto', en: Date.now() } });
export const avisosPorTimon = ({ db, doc, setDoc }, uid, hasta) => setDoc(doc(db, 'estado_usuario', uid), { timon: { hasta } }, { merge: true });
