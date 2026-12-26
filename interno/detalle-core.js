// detalle-core.js — Qué se cuenta de un ítem cuando se despliega su flechita. Sello: detalle-3 (26-dic-2026): quién se encarga.
// Puro: sin Firebase ni DOM. Lo usan las listas de Casa Verde (detalle-vista.js) y Timón (conector-1.js, grupo `Detalle`): lo que se sabe de
// una actividad, de una cosa para comprar o de una reserva se arma ACÁ una sola vez, y las dos apps muestran lo mismo.
//
// Mauro, 23-dic-2026: «Es una necesidad general para aclarar qué es lo que está pasando con ese ítem… si el recordatorio del título alcanza
// a la persona no lo precisa ver, pero quizás esa información se tiene que ampliar momentáneamente… Es un protocolo para todas las
// actividades y tareas» (PROTOCOLO-INTERFAZ § 16). Cada dato es { k, v }: un rótulo corto y lo que dice. Lo vacío no sale.
// Sin montos, teléfonos ni correos: eso vive en su pantalla, con su permiso.

import { textoRespuesta, encargados } from './hoy-core.js';

const esISO = (s) => /^\d{4}-\d{2}-\d{2}/.test(String(s ?? ''));
const isoDe = (t) => { if (esISO(t)) return String(t).slice(0, 10); const ms = t?.toMillis ? t.toMillis() : Number(t) || 0; if (!ms) return ''; const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const distancia = (iso, hoy) => Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse(hoy + 'T12:00:00Z')) / 864e5);

/** «hoy», «mañana», «lunes 28/12», «3/2/2027»: como lo dice una persona. */
export function fechaDicha(t, hoy) {
  const iso = isoDe(t); if (!iso) return '';
  const n = hoy ? distancia(iso, hoy) : 99, dm = Number(iso.slice(8)) + '/' + Number(iso.slice(5, 7));
  if (n === 0) return 'hoy'; if (n === 1) return 'mañana'; if (n === -1) return 'ayer';
  if (hoy && Math.abs(n) < 14) return DIAS[new Date(iso + 'T12:00:00Z').getUTCDay()] + ' ' + dm;
  return dm + (hoy && iso.slice(0, 4) === hoy.slice(0, 4) ? '' : '/' + iso.slice(0, 4));
}
const madres = (it, porId) => { const r = []; for (let p = porId[it?.parentId], n = 0; p && n < 12 && !r.includes(p); p = porId[p.parentId], n++) r.push(p); return r; };
export const rutaDe = (it, porId = {}) => madres(it, porId).reverse().map((p) => p.titulo).filter(Boolean).join(' › ');
/** Lo escrito en la actividad. En una compra la descripción ES la lista, así que no hay texto aparte. */
export const textoDe = (it) => (it?.esCompra ? '' : String(it?.detalle || '').trim());
/** Si la actividad no dice nada, lo que dice la más cercana de las que la contienen: aclara de qué viene. */
function deQueSeTrata(it, porId) { const p = madres(it, porId).find((x) => textoDe(x)); return p ? { k: 'Viene de «' + String(p.titulo || '').trim() + '»:', v: textoDe(p).slice(0, 400) } : null; }
const limpio = (l) => l.filter((x) => x && x.v);
const quien = (it, nombres) => { if (it.alcance === 'personal') return 'sólo quien la anotó'; const l = it.alcance === 'asignados' ? it.competencias || [] : []; if (!l.length) return ''; const n = l.map((u) => nombres[u]).filter(Boolean); return n.length ? n.join(', ') : l.length === 1 ? 'tiene una persona asignada' : 'tiene ' + l.length + ' personas asignadas'; };
const anoto = (it, hoy) => [it.creadoNombre, fechaDicha(it.creadoEn, hoy)].filter(Boolean).join(', ');
/** El nombre de una cabaña: en la base está en tres idiomas ({ es, pt, en }); acá se lee en español. */
export const nombreDeCabana = (cabanas, id) => { const n = (cabanas[id] || {}).nombre; return typeof n === 'string' ? n : String(n?.es || n?.pt || n?.en || ''); };
const donde = (it, cabanas) => nombreDeCabana(cabanas, it.cabanaId) || it.ubicacion || '';

/** Lo que se sabe de una actividad. */
export function datosDe(it, { porId = {}, cabanas = {}, nombres = {}, hoy = '' } = {}) {
  if (!it) return [];
  const ciclo = Number(it.recurrenciaDias) || 0, dia = ciclo ? it.fechaInicio : it.fechaVencimiento || (it.hora ? it.fechaInicio : ''), corrida = esISO(it.postergadaA) && it.postergadaA > String(dia || '');
  const pasos = Object.values(porId).filter((x) => x.parentId === it.id && !x.hecho && !x.eliminado);
  return limpio([
    !textoDe(it) && deQueSeTrata(it, porId),
    { k: corrida ? 'Quedó para' : 'Para', v: [fechaDicha(corrida ? it.postergadaA : dia, hoy), it.hora].filter(Boolean).join(', ') },
    { k: 'Se repite', v: ciclo ? (ciclo === 1 ? 'todos los días' : 'cada ' + ciclo + ' días') : '' },
    { k: 'Dónde:', v: donde(it, cabanas) },
    { k: 'Quién:', v: quien(it, nombres) },
    { k: encargados(it).length > 1 ? 'Se encargan' : 'Se encarga', v: it.hecho ? '' : encargados(it).map((x) => x.nombre).join(' y ') },
    { k: 'Es parte de', v: rutaDe(it, porId) },
    { k: 'Adentro tiene', v: pasos.map((x) => x.titulo).filter(Boolean).slice(0, 6).join(', ') + (pasos.length > 6 ? ' y ' + (pasos.length - 6) + ' más' : '') },
    { k: 'La última vez:', v: [fechaDicha(it.ultimaRealizacion, hoy), it.ultimaRealizacionNombre].filter(Boolean).join(', ') },
    { k: 'Lo último que se contestó:', v: it.respuestaDia ? textoRespuesta(it.respuestaDia) + (it.respuestaDia.dia ? ' (' + fechaDicha(it.respuestaDia.dia, hoy) + ')' : '') : '' },
    { k: 'La anotó', v: anoto(it, hoy) }
  ]);
}

/** Lo escrito sobre una cosa para comprar: qué marca, qué medida, para qué. Va por texto, como `comprados`. */
export const notaDeCompra = (it, txt) => String((it?.notasCompra || {})[txt] || '');
/** Lo que se sabe de una cosa para comprar: de qué compra es, con qué va, dónde y para qué. `items`: Core.itemsDeCompra(it). */
export function datosDeCompra(it, txt, items = [], { porId = {}, cabanas = {}, nombres = {}, hoy = '' } = {}) {
  if (!it) return [];
  const titulo = String(it.titulo || '').trim(), otras = items.filter((x) => x !== txt), viene = deQueSeTrata(it, porId), ruta = rutaDe(it, porId);
  return limpio([
    { k: 'Es de la compra', v: titulo !== txt ? titulo : '' },
    { k: 'Va con', v: otras.slice(0, 6).join(', ') + (otras.length > 6 ? ' y ' + (otras.length - 6) + ' más' : '') },
    { k: 'Se compra en', v: it.proveedor },
    { k: 'Para', v: fechaDicha(it.fechaVencimiento, hoy) },
    { k: 'Es para', v: donde(it, cabanas) },
    viene,
    { k: 'Es parte de', v: viene && viene.k === 'Viene de «' + ruta + '»:' ? '' : ruta },
    { k: 'Quién:', v: quien(it, nombres) },
    { k: 'La anotó', v: anoto(it, hoy) }
  ]);
}

/** Lo que hace falta saber de una reserva para recibirla. */
export function datosDeReserva(r, { cabanas = {}, hoy = '' } = {}) {
  if (!r) return [];
  const n = (x, una, varias) => (Number(x) ? Number(x) + ' ' + (Number(x) === 1 ? una : varias) : ''), noches = esISO(r.checkIn) && esISO(r.checkOut) ? distancia(r.checkOut, r.checkIn) : 0;
  return limpio([
    { k: 'Quién:', v: r.clienteNombre },
    { k: 'Dónde:', v: nombreDeCabana(cabanas, r.cabanaId) },
    { k: 'Entra', v: r.checkIn ? fechaDicha(r.checkIn, hoy) + ', ' + (r.horaEntrada || '14:00') : '' },
    { k: 'Sale', v: r.checkOut ? fechaDicha(r.checkOut, hoy) + ', ' + (r.horaSalida || '10:00') + (noches > 0 ? ' (' + n(noches, 'noche', 'noches') + ')' : '') : '' },
    { k: 'Son', v: [n(r.adultos, 'adulto', 'adultos'), n(r.ninos, 'chico', 'chicos'), n(r.bebes, 'bebé', 'bebés')].filter(Boolean).join(', ') },
    { k: 'Traen', v: typeof r.mascotas === 'string' ? r.mascotas : r.mascotas ? 'mascota' : '' },
    { k: 'Llegan cerca de las', v: r.llegadaEstimada },
    { k: 'Pidieron:', v: (Array.isArray(r.pedidos) ? r.pedidos : []).filter((x) => x && x.estado !== 'resuelto').map((x) => x.texto).filter(Boolean).join(' · ') },
    { k: 'Reservaron por', v: { airbnb: 'Airbnb', directa: 'la casa, sin plataforma' }[String(r.origen || '').toLowerCase()] || r.origen },
    { k: 'Está', v: r.estado === 'confirmada' ? '' : r.estado }
  ]);
}

// ── Lo demás que se lista en Casa Verde (detalle-2) ──────────
// Cada función recibe el documento tal como está en la base y devuelve los mismos { k, v }. Los montos van sólo donde la pantalla ya los
// muestra con su permiso, y los formatea ella (`plata`).

const cargo = (d, hoy) => ({ k: 'Lo cargó', v: [d.creadoNombre, fechaDicha(d.creadoEn, hoy)].filter(Boolean).join(', ') });

/** Un pedido entre el equipo (`pedidos/`): quién lo pidió, a quién y qué contestó cada uno. */
export function datosDePedido(p, { nombres = {}, hoy = '' } = {}) {
  const resp = Object.entries(p.respuestas || {}).map(([u, x]) => (nombres[u] || 'alguien') + (x?.estado === 'hecho' ? ' lo hizo' : ' lo vio') + (x?.en ? ' (' + fechaDicha(x.en, hoy) + ')' : ''));
  const faltan = p.para === 'personas' ? (p.paraUids || []).filter((u) => p.respuestas?.[u]?.estado !== 'hecho').map((u) => nombres[u]).filter(Boolean) : [];
  return limpio([
    { k: 'Lo pidió', v: [p.creadoNombre, fechaDicha(p.creadoEn, hoy)].filter(Boolean).join(', ') },
    { k: 'Para', v: p.para === 'todos' ? 'todos' : (p.paraUids || []).map((u) => nombres[u]).filter(Boolean).join(', ') },
    { k: 'Vence', v: fechaDicha(p.vence, hoy) },
    { k: 'Respuestas:', v: resp.join(', ') },
    { k: 'Falta que lo haga', v: faltan.join(', ') }
  ]);
}
/** Un movimiento de Dinero. */
export function datosDeMovimiento(m, { hoy = '' } = {}) {
  const p = m.pendiente;
  return limpio([
    { k: m.tipo === 'entro' ? 'Entró' : 'Salió', v: fechaDicha(m.fecha, hoy) },
    { k: 'Categoría:', v: m.categoria },
    { k: 'Cuenta:', v: m.cuenta || 'sin definir' },
    { k: 'Quién:', v: m.nombre },
    { k: 'Viene de', v: { honorario: 'un honorario', pago: 'el pago de una reserva', liquidacion: 'un cobro de Airbnb', por_pagar: '«Por pagar»', faltante: 'algo que faltaba al controlar una salida' }[m.refTipo] },
    { k: 'Está', v: m.cierreId ? 'dentro de un balance cerrado: ya no se cambia' : !p ? '' : p.saldado ? 'saldado' : p.clase === 'cobrar' ? 'por cobrar: todavía no cuenta como ingreso' : 'por reponer a ' + (m.nombre || 'quien lo pagó') },
    { k: 'Comprobante:', v: m.comprobanteUrl },
    cargo(m, hoy),
    { k: 'Lo corrigió', v: m.editadoEn ? [m.editadoNombre, fechaDicha(m.editadoEn, hoy)].filter(Boolean).join(', ') : '' }
  ]);
}
/** Un pago de «Por pagar», cargado a mano. */
export function datosDePago(p, { hoy = '', repite = '' } = {}) {
  return limpio([
    { k: 'A quién:', v: p.a },
    { k: 'Vence', v: fechaDicha(p.vence, hoy) },
    { k: 'Se repite:', v: repite },
    { k: 'Se pagó', v: fechaDicha(p.pagadoFecha, hoy) },
    { k: 'Quedó anotado en', v: p.movimientoId ? 'Dinero' : '' },
    cargo(p, hoy)
  ]);
}
/** Un honorario: de qué trabajo salió. `act`: la actividad, si se la puede leer. */
export function datosDeHonorario(h, { hoy = '', horas = '', porId = {} } = {}) {
  const act = porId[h.actividadId];
  return limpio([
    { k: 'Para', v: h.nombre },
    { k: 'Por', v: h.concepto },
    { k: 'Es parte de', v: act ? rutaDe(act, porId) : '' },
    { k: 'Se terminó', v: fechaDicha(h.cicloCerradoEn, hoy) },
    { k: 'Tiempo:', v: horas },
    { k: 'Se pagó', v: fechaDicha(h.pagadoFecha || h.pagadoEn, hoy) },
    { k: 'Quedó anotado en', v: h.movimientoId ? 'Dinero' : '' }
  ]);
}
const horaDe = (t) => { const ms = t?.toMillis ? t.toMillis() : 0; if (!ms) return ''; const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
/** Un rato de trabajo. */
export function datosDeSesion(s, { hoy = '', porId = {} } = {}) {
  const act = porId[s.actividadId], de = horaDe(s.inicio), a = horaDe(s.fin);
  return limpio([
    { k: 'Quién:', v: s.nombre },
    { k: 'Cuándo:', v: [fechaDicha(s.fin ?? s.inicio, hoy), s.tipo !== 'tilde' && de && a && de !== a ? 'de ' + de + ' a ' + a : ''].filter(Boolean).join(', ') },
    { k: 'Se anotó', v: { manual: 'a mano', tilde: 'al marcarla como hecha', crono: 'con el cronómetro', cronometro: 'con el cronómetro' }[s.tipo] || '' },
    { k: 'Es parte de', v: act ? rutaDe(act, porId) : '' }
  ]);
}
/** Una consulta de Seguimiento. Sin teléfono ni mail: están en su ficha. */
export function datosDeConsulta(c, { hoy = '', canal = '', estado = '', reservas = [], cabanas = {} } = {}) {
  const i = c.interes || {};
  return limpio([
    { k: 'Quiere', v: [i.desde && i.hasta ? fechaDicha(i.desde, hoy) + ' a ' + fechaDicha(i.hasta, hoy) : '', i.personas ? i.personas + (Number(i.personas) === 1 ? ' persona' : ' personas') : ''].filter(Boolean).join(', ') },
    { k: 'Está', v: estado },
    { k: 'Escribió por', v: canal },
    { k: 'Lo último que se dijo:', v: c.ultimoTexto },
    { k: 'El último mensaje:', v: fechaDicha(c.ultimoMensaje, hoy) },
    { k: 'Hay que seguirla', v: fechaDicha(c.proximoSeguimiento, hoy) },
    { k: 'Ya reservó:', v: reservas.map((r) => fechaDicha(r.checkIn, hoy) + ' a ' + fechaDicha(r.checkOut, hoy) + (nombreDeCabana(cabanas, r.cabanaId) ? ', ' + nombreDeCabana(cabanas, r.cabanaId) : '')).join(' · ') },
    { k: 'Novedades:', v: c.novedades ? 'aceptó recibirlas' : '' }
  ]);
}
/** Una cosa del inventario. */
export function datosDeInventario(x, { hoy = '', estado = '', lugar = '' } = {}) {
  return limpio([
    { k: 'Está', v: estado },
    { k: 'Hay', v: String(x.cantidad ?? '') },
    { k: 'Dónde:', v: [lugar, x.seccion].filter(Boolean).join(', ') },
    { k: 'Se revisó', v: fechaDicha(x.revisado, hoy) },
    ...(x.mantenimiento || []).slice(0, 5).map((m) => ({ k: m.hecho ? 'Se arregló' : 'Falta:', v: [m.texto, fechaDicha(m.hecho ? m.hechoEn || m.fecha : m.fecha, hoy)].filter(Boolean).join(', ') }))
  ]);
}
