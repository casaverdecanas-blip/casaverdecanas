// hoy-core.js — «Tareas de hoy»: qué se espera para hoy y qué se contestó. Sello: hoy-core-5 (30-dic-2026): lo mío primero y lo que ya tomó otra persona, al final. hoy-core-4 (27-dic-2026): cada aviso dice su día y no se repite. hoy-core-3 (27-dic-2026): por lugar y lo hecho antes de tiempo. hoy-core-2 (26-dic-2026): quién se encarga.
// Puro: sin Firebase ni DOM (lo usan interno/hoy.html, interno/avisos-app.js, el Inicio y el banco netlify/pruebas/hoy.mjs).
//
// Mauro, 23-dic-2026: «Tiene que haber un recordatorio para las tareas que se esperan ser realizadas ese día. Se hace la notificación en
// el teléfono de cada uno que tenga la apk de casaverde para que chequee si alguien se ha encargado de hacer la tarea. Mínimamente alguien
// debe dejar un comentario de no es necesaria, de ya lo hizo tal o yo. O queda para mañana».
//
// Una tarea del día queda SIN RESPUESTA hasta que alguien dice una de cuatro cosas: la hice yo, la hizo otra persona, no hace falta o
// queda para mañana. Lo contestado vive en la misma actividad: `respuestaDia` (la última) y `respuestasDia` (las últimas 20). Lo que se
// escribe en la base lo hace el motor (Core.responderDia, actividades-core.js); acá sólo está la cuenta.

// hoy-core-2 (26-dic-2026, Mauro: «que cada uno pueda elegir de qué tareas quiere hacerse cargo… pero cualquiera en cualquier momento puede
// realizarla o puede decir si alguien más la hizo»). Encargarse es un AVISO al equipo, no un permiso: `seEncarga` es un mapa uid → nombre en la
// actividad (dos personas anotándose a la vez no se pisan), y contestar sigue abierto a todos. No es `competencias` (eso decide quién la VE).
/** Quiénes se anotaron: [{ uid, nombre }], por nombre. */
export const encargados = (it) => Object.entries(it?.seEncarga || {}).filter(([, n]) => n).map(([uid, nombre]) => ({ uid, nombre: String(nombre) })).sort((a, b) => a.nombre.localeCompare(b.nombre));
export const meEncargo = (it, uid) => !!(it?.seEncarga || {})[uid];
/** «Te encargás vos», «Se encarga Flor», «Se encargan Flor y vos» o ''. */
export function textoEncargados(it, uid = '') {
  const l = encargados(it), otros = l.filter((x) => x.uid !== uid).map((x) => x.nombre.trim().split(/\s+/)[0]), yo = otros.length < l.length;
  if (!l.length) return '';
  if (yo && !otros.length) return 'Te encargás vos';
  const n = yo ? [...otros, 'vos'] : otros;
  return (n.length > 1 ? 'Se encargan ' : 'Se encarga ') + (n.length > 1 ? n.slice(0, -1).join(', ') + ' y ' + n[n.length - 1] : n[0]);
}
/** Primero lo mío, después lo que nadie tomó y al final lo que ya tomó otra persona. */
export const turnoDe = (it, uid) => (meEncargo(it, uid) ? 0 : encargados(it).length ? 2 : 1);

export const RESPUESTAS = { hecha: 'Hecha', 'no-hace-falta': 'No hace falta', manana: 'Queda para mañana' };
export const HORAS = [[9, 0], [18, 0]];          // a la mañana, qué hay; a la tarde, qué quedó sin contestar
export const DIAS_AGENDA = 7;

const esISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s ?? ''));
export const sumar = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const diaSemana = (iso) => new Date(iso + 'T12:00:00Z').getUTCDay() || 7;   // 1 = lunes … 7 = domingo, como la app

/** El día en que se espera una actividad, o '' si no tiene día (un pendiente suelto no es «de hoy»). */
export function diaEsperado(it) {
  if (!it || it.esCompra) return '';
  let d = '';
  if (Number(it.recurrenciaDias) > 0) d = it.fechaInicio;
  else if (it.reservaId && it.fase) d = it.fechaInicio || it.fechaVencimiento;
  else d = it.fechaVencimiento || (it.hora ? it.fechaInicio : '');
  if (!esISO(d)) return '';
  return esISO(it.postergadaA) && it.postergadaA > d ? it.postergadaA : d;
}

/** Las que están a la vista: ni hechas ni borradas, ni colgando de algo hecho o borrado, ni de otra persona. */
export function vivas(actividades, uid) {
  const by = new Map((actividades || []).map((a) => [a.id, a]));
  const viva = (a) => { for (let g = 0, x = a; x && g < 25; g++, x = by.get(x.parentId)) if (x.eliminado || (x.hecho && x !== a && !(a.fase === 'salida'))) return false; return !a.hecho; };
  const mia = (a) => (a.alcance ?? 'equipo') === 'equipo' || a.creadoPor === uid || (a.alcance === 'asignados' && (a.competencias || []).includes(uid));
  return (actividades || []).filter((a) => viva(a) && mia(a));
}

// hoy-core-3 (27-dic-2026, Mauro: «que sean más claras para Florencia… ¿dónde se abre el listado de tareas a hacer para marcar?»).
/** Lo que tiene día: [{ a, dia }]. Una carpeta con tareas adentro que esperan respuesta no se pregunta: se contestan las de adentro. */
export function esperadas(actividades, uid) {
  const l = vivas(actividades, uid).map((a) => ({ a, dia: diaEsperado(a) })).filter((x) => x.dia), padres = new Set(l.map((x) => x.a.parentId).filter(Boolean));
  return l.filter((x) => !padres.has(x.a.id));
}

/** ¿Tiene adentro algo sin terminar? Cerrarla sacaría todo eso de la vista. */
export const tieneAdentro = (id, actividades) => (actividades || []).some((a) => a.parentId === id && !a.hecho && !a.eliminado);

// hoy-core-5 (30-dic-2026, Mauro: «si alguien se encarga, para esa persona aparece con prioridad como pendiente; para el resto se muestra la tarea pero
// en menor prioridad y un poco desvanecida con la indicación de quién se encarga»). Nada se esconde: cambia el orden y cómo se ve.
/** ¿Ya la tomó otra persona (y yo no)? Es lo que se dibuja desvanecido. */
export const esAjena = (it, uid) => turnoDe(it, uid) === 2;
/** Lo mío, lo libre y lo de otra persona, sin mover nada más. */
export const porTurno = (l, uid, de = (x) => x) => l.map((x, i) => [turnoDe(de(x), uid), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);

/** Las tareas por lugar, en el orden de la casa: lo que se repite, las limpiezas de reservas y el resto. [{ id, nombre, tareas }]
    Con `uid`, primero un grupo con lo que tomó esa persona y al final otro con lo que ya tomaron los demás. */
export function porLugar(tareas, actividades, uid = '') {
  if (uid) {
    const de = (n) => tareas.filter((t) => turnoDe(t, uid) === n), mias = de(0), ajenas = de(2);
    return [...(mias.length ? [{ id: 'mias', nombre: 'Te encargás vos', tareas: mias }] : []), ...porLugar(de(1), actividades), ...(ajenas.length ? [{ id: 'ajenas', nombre: 'Ya tienen quien se encarga', tareas: ajenas }] : [])];
  }
  const by = new Map((actividades || []).map((a) => [a.id, a])), g = new Map();
  for (const t of tareas) {
    const deReserva = !!(t.reservaId && t.fase), id = deReserva ? 'reservas' : t.parentId && by.has(t.parentId) ? t.parentId : 'otras';
    if (!g.has(id)) g.set(id, { id, nombre: id === 'reservas' ? 'Cabañas y huéspedes' : id === 'otras' ? 'Otras' : String(by.get(id).titulo || 'Otras'), tareas: [] });
    g.get(id).tareas.push(t);
  }
  const peso = (x) => (x.id === 'reservas' ? 1 : x.tareas.some((t) => Number(t.recurrenciaDias) > 0) ? 0 : 2);
  return [...g.values()].sort((a, b) => peso(a) - peso(b) || a.nombre.localeCompare(b.nombre));
}

/** Lo que se repite y todavía no tocaba, por si alguien lo hizo antes: se marca igual y la próxima vez se cuenta desde hoy. */
export const antesDeTiempo = (actividades, uid, hoy) => esperadas(actividades, uid)
  .filter(({ a, dia }) => dia > hoy && Number(a.recurrenciaDias) > 0 && a.respuestaDia?.dia !== hoy).map(({ a, dia }) => ({ ...a, dia }))
  .sort((x, y) => String(x.titulo).localeCompare(String(y.titulo)));

/** El primer renglón del detalle que explica algo (los títulos en mayúsculas no). */
export function enUnaLinea(it, tope = 110) {
  const l = String(it?.detalle || '').split('\n').map((x) => x.trim()).find((x) => x && x !== x.toUpperCase()) || '';
  return l.length > tope ? l.slice(0, tope).replace(/\s+\S*$/, '') + '…' : l;
}

/** Lo que se espera para `hoy` y nadie contestó todavía (lo atrasado sigue apareciendo hasta que alguien conteste). */
export function sinResponder(actividades, uid, hoy) {
  return esperadas(actividades, uid).filter((x) => x.dia <= hoy)
    .sort((x, y) => x.dia.localeCompare(y.dia) || String(x.a.titulo).localeCompare(String(y.a.titulo)))
    .map(({ a, dia }) => ({ ...a, dia, atraso: Math.round((Date.parse(hoy) - Date.parse(dia)) / 864e5) }));
}

/** Lo contestado hoy, lo más nuevo primero. */
export function respondidas(actividades, uid, hoy) {
  const ms = (t) => (t?.toMillis ? t.toMillis() : Number(t) || 0);
  return (actividades || []).filter((a) => !a.eliminado && a.respuestaDia?.dia === hoy
      && ((a.alcance ?? 'equipo') === 'equipo' || a.creadoPor === uid || (a.competencias || []).includes(uid)))
    .sort((x, y) => ms(y.respuestaDia.en) - ms(x.respuestaDia.en));
}

/** «La hizo Flor», «No hace falta», «Queda para mañana» + quién lo dijo y el comentario. */
export function textoRespuesta(r) {
  if (!r) return '';
  const que = r.estado === 'hecha' ? 'La hizo ' + (r.quien || r.nombre || 'alguien') : RESPUESTAS[r.estado] || '';
  const dijo = r.estado === 'hecha' && (r.quien || r.nombre) === r.nombre ? '' : r.nombre ? ' · lo dijo ' + r.nombre : '';
  return que + dijo + (r.texto ? ' · «' + r.texto + '»' : '');
}

/** ¿Puede quedar para mañana? La limpieza de una cabaña a la que entran hoy, no. */
export const puedeEsperar = (it, hoy) => !(it.fase === 'entrada' && it.fechaVencimiento && it.fechaVencimiento <= hoy);

const titulos = (l) => { const t = l.slice(0, 4).map((x) => String(x.titulo || '').trim()).filter(Boolean).join(', '); return l.length > 4 ? t + ' y ' + (l.length - 4) + ' más' : t; };

/** Los avisos del teléfono para los próximos 7 días (CasaNativa.agendar): uno a la mañana y uno a la tarde, sólo los días con algo.
    La agenda se rehace entera cada vez que se abre la app. Con `dia` suena ese día y nunca más (hoy-core-4, 27-dic-2026); una APK de antes
    no lo mira y repite por día de la semana. */
export function agendaDelDia(actividades, uid, hoy) {
  const out = [], hoySin = sinResponder(actividades, uid, hoy), todas = esperadas(actividades, uid);
  for (let i = 0; i < DIAS_AGENDA; i++) {
    const d = sumar(hoy, i);
    const l = i === 0 ? hoySin : todas.filter((x) => x.dia === d).map((x) => x.a);
    if (!l.length) continue;
    // A la mañana no suena lo que ya tomó otra persona; a la tarde sí, si nadie lo contestó.
    const lm = l.filter((x) => turnoDe(x, uid) < 2), cuantas = lm.length === 1 ? '1 tarea' : lm.length + ' tareas';
    if (lm.length) out.push({ id: 'dia-' + d + '-m', h: HORAS[0][0], m: HORAS[0][1], dias: [diaSemana(d)], dia: d, titulo: 'Para hoy: ' + cuantas,
      texto: (titulos(lm) + '. Elegí de cuál te encargás o dejá tu respuesta.').slice(0, 240), ruta: 'hoy.html' });
    out.push({ id: 'dia-' + d + '-t', h: HORAS[1][0], m: HORAS[1][1], dias: [diaSemana(d)], dia: d, titulo: '¿Quedó algo sin responder?',
      texto: ('Hoy tocaba: ' + titulos(l) + '. Si falta una respuesta, dejala: hecha, no hace falta o queda para mañana.').slice(0, 240), ruta: 'hoy.html' });
  }
  return out;
}
