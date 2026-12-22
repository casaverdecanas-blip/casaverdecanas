// recorridos-core.js — la cuenta de «Recorridos y pedidos». Sello: recorridos-1 (22-dic-2026).
// Puro: sin Firebase ni DOM (lo usan interno/recorridos.html, interno/avisos-app.js, el Inicio y el banco netlify/pruebas/recorridos.mjs).
//
// Mauro, 22-dic-2026: «que casa verde sea una APK… que si permite las notificaciones le pueda hacer llegar recorridos o pedidos a cada
// uno de los usuarios o a todos en general, eso le dará también sentido al chat». Esteban sólo tiene Casa Verde (no la Pizarra), así
// que no hay push con la app cerrada: los RECORRIDOS (avisos fijos con hora y días) se bajan a la app como alarmas del teléfono
// (CasaNativa.agendar) y los PEDIDOS (de una persona a otra, o a todos) se avisan cuando se abre la app.
//
//   recorridos/{id}  { titulo, texto, hora:"HH:MM", dias:[1..7] (1=lunes … 7=domingo; vacío = todos), para:'todos'|'personas',
//                      paraUids:[uid], activo, ruta }                  — los crea el administrador
//   pedidos/{id}     { titulo, texto, ruta, para:'todos'|'personas', paraUids:[uid], creadoPor, creadoNombre, creadoEn,
//                      vence:"AAAA-MM-DD"|"", respuestas:{ uid:{ estado:'visto'|'hecho', en } } } — los crea cualquiera del equipo
// Todo es del equipo: nada de datos de clientes ni de plata acá.

export const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
export const MAX_AGENDA = 40;
const RUTA = /^[A-Za-z0-9_./?=&#%-]{0,100}$/;

export const rutaValida = (r) => RUTA.test(String(r ?? '')) && !String(r ?? '').includes('//') && !String(r ?? '').includes('..');
const lista = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x) : []);

/** Normaliza un documento de recorridos/. */
export function leerRecorrido(x, id) {
  const hora = /^([01]?\d|2[0-3]):([0-5]\d)$/.test(String(x?.hora ?? '')) ? String(x.hora).padStart(5, '0') : '';
  const dias = (Array.isArray(x?.dias) ? x.dias : []).map(Number).filter((d) => d >= 1 && d <= 7);
  return {
    id, titulo: String(x?.titulo ?? '').trim().slice(0, 80), texto: String(x?.texto ?? '').trim().slice(0, 240),
    hora, dias: [...new Set(dias)].sort((a, b) => a - b),
    para: x?.para === 'personas' ? 'personas' : 'todos', paraUids: lista(x?.paraUids),
    activo: x?.activo !== false, ruta: rutaValida(x?.ruta) ? String(x?.ruta ?? '') : '',
  };
}

export function validarRecorrido(r) {
  if (!r.titulo) return 'Falta el título.';
  if (!r.hora) return 'Falta la hora (HH:MM).';
  if (r.para === 'personas' && !r.paraUids.length) return 'Elegí a quién va, o ponelo para todos.';
  if (r.ruta && !rutaValida(r.ruta)) return 'La pantalla de destino no es válida.';
  return '';
}

export const esParaMi = (x, uid) => x?.para === 'todos' || lista(x?.paraUids).includes(uid);

/** La agenda de avisos fijos de UNA persona, lista para CasaNativa.agendar(JSON.stringify(...)). */
export function agendaPara(recorridos, uid) {
  return (recorridos || []).map((x) => leerRecorrido(x, x.id))
    .filter((r) => r.activo && r.hora && r.titulo && esParaMi(r, uid))
    .sort((a, b) => a.hora.localeCompare(b.hora) || a.titulo.localeCompare(b.titulo))
    .slice(0, MAX_AGENDA)
    .map((r) => ({ id: r.id, h: Number(r.hora.slice(0, 2)), m: Number(r.hora.slice(3)), dias: r.dias, titulo: r.titulo, texto: r.texto, ruta: r.ruta }));
}

export function textoDias(dias) {
  const d = [...new Set((dias || []).map(Number))].sort((a, b) => a - b);
  if (!d.length || d.length === 7) return 'todos los días';
  if (d.join() === '1,2,3,4,5') return 'de lunes a viernes';
  if (d.join() === '6,7') return 'sábados y domingos';
  return d.map((x) => DIAS[x - 1]).join(', ');
}

export function validarPedido(p) {
  if (!String(p?.titulo ?? '').trim()) return 'Falta el título.';
  if (String(p.titulo).length > 120) return 'El título es muy largo (120 letras).';
  if (String(p.texto ?? '').length > 600) return 'El texto es muy largo (600 letras).';
  if (p.para === 'personas' && !lista(p.paraUids).length) return 'Elegí a quién va, o mandalo a todos.';
  if (p.ruta && !rutaValida(p.ruta)) return 'La pantalla de destino no es válida.';
  return '';
}

/** Lo que se guarda al crear un pedido (campos exactos: la regla de Firestore los exige). */
export function paraGuardarPedido(p, quien) {
  return {
    titulo: String(p.titulo).trim().slice(0, 120), texto: String(p.texto ?? '').trim().slice(0, 600), ruta: p.ruta || '',
    para: p.para === 'personas' ? 'personas' : 'todos', paraUids: p.para === 'personas' ? lista(p.paraUids) : [],
    vence: /^\d{4}-\d{2}-\d{2}$/.test(String(p.vence ?? '')) ? p.vence : '',
    creadoPor: quien.uid, creadoNombre: String(quien.nombre ?? '').slice(0, 60), respuestas: {},
  };
}

export const estadoMio = (p, uid) => p?.respuestas?.[uid]?.estado || 'nuevo';
const vencido = (p, hoy) => !!p.vence && p.vence < hoy;

/** Los pedidos que me tocan (no los que mandé yo), vigentes: primero los sin hacer. */
export function pedidosParaMi(pedidos, uid, hoy) {
  return (pedidos || []).filter((p) => p.creadoPor !== uid && esParaMi(p, uid) && !vencido(p, hoy))
    .sort((a, b) => (Number(estadoMio(a, uid) === 'hecho') - Number(estadoMio(b, uid) === 'hecho')) || ms(b.creadoEn) - ms(a.creadoEn));
}
export const pendientesMios = (pedidos, uid, hoy) => pedidosParaMi(pedidos, uid, hoy).filter((p) => estadoMio(p, uid) !== 'hecho');

/** Los que todavía no se le avisaron en el teléfono (`avisados`: Set de ids ya avisados). */
export const porAvisar = (pedidos, uid, hoy, avisados) => pendientesMios(pedidos, uid, hoy).filter((p) => estadoMio(p, uid) === 'nuevo' && !avisados.has(p.id));

export function ms(t) { return t?.toMillis ? t.toMillis() : (typeof t === 'number' ? t : 0); }

/** El aviso del teléfono para un pedido. */
export function avisoDePedido(p) {
  return { titulo: (p.creadoNombre ? p.creadoNombre + ' te pide' : 'Pedido para vos'), texto: p.titulo + (p.texto ? ' — ' + p.texto : ''), ruta: p.ruta || 'recorridos.html?ver=pedidos' };
}

/** Un número estable para el id del aviso del teléfono. */
export function idNumerico(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }
