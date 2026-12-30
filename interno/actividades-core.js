// ═══════════════════════════════════════════════════════════════
//  CASAVERDE 2.0 — actividades-core.js
//  El corazón operativo: Play/Stop (sin pausa), tildes, cierre de
//  ciclo con reprogramación de recurrentes y HONORARIOS
//  PROPORCIONALES. Diseño heredado del v5.2 del sistema viejo,
//  reescrito limpio. Fuente única: /sesiones/ y /honorarios/.
//  Sello: core-9 (30-dic-2026) — también se anota a otra persona · core-8 (26-dic-2026) — encargarse: cada uno elige de qué se
//  ocupa; cualquiera puede igual hacerla o contestarla.
//  core-7 (26-dic-2026) — crear y cambiarDia: anotar una tarea del
//  equipo y moverla de día también desde Timón.
//  core-6 (23-dic-2026) — anotarCompra y anotarDetalle: lo que se
//  escribe en la flechita de cada ítem, desde acá o desde Timón.
//  core-5 (23-dic-2026) — responderDia: hecha (por mí o por otra
//  persona), no hace falta, o queda para mañana (la pantalla hoy.html).
//  core-4 (23-dic-2026) — cobra honorarios sólo la actividad que lo
//  tiene marcado (`cobraHonorario`).
//  core-3 (18-nov-2026) — las compras, en el motor (las lee Timón).
//  core-2 (8-nov-2026) — el control de salida nace ACÁ.
// ═══════════════════════════════════════════════════════════════

import {
  db, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  collection, query, where, limit, or, and,
  getAggregateFromServer, sum,
  serverTimestamp, Timestamp, arrayUnion, arrayRemove, runTransaction, deleteField
} from './firebase-init.js';

export const Core = {};

// ── Consulta de actividades visibles (ÚNICO lugar) ───────────
// Para no-admin, CADA rama del or() debe ser DEMOSTRABLE contra las
// reglas (lección v5.13): el motor de reglas rechaza consultas cuyos
// resultados posibles no pueda probar permitidos. Por eso cada rama
// fija el alcance:
//   equipo · personal+propia · asignados+me-incluye · asignados+propia
Core.consultaActividades = (u, esAdmin) => {
  const col = collection(db, 'actividades');
  if (esAdmin) return query(col);
  return query(col, or(
    where('alcance', '==', 'equipo'),
    and(where('alcance', '==', 'personal'), where('creadoPor', '==', u.uid)),
    and(where('alcance', '==', 'asignados'), where('competencias', 'array-contains', u.uid)),
    and(where('alcance', '==', 'asignados'), where('creadoPor', '==', u.uid))
  ));
};

// ── Compras (core-3, 18-nov-2026) ────────────────────────────
// Una actividad con «Es una compra» lleva su lista en la descripción, una
// cosa por línea, y lo comprado en `comprados` POR TEXTO (no por posición:
// editar una línea la destilda, que es lo predecible). Vivía sólo en
// actividades.html; pasó al motor porque Timón la muestra en su solapa
// Compras (Mauro, 18-nov: «en Timón no logro ver las compras que se
// registraron en Casa Verde») y tildar desde allá tiene que ser lo mismo
// que tildar acá.
// Una compra SIN líneas es una cosa sola: su título. Hasta core-2 quedaba
// afuera de la vista de Compras («la lista está vacía») — pasó con cinco
// compras cargadas el 18-nov con el nombre y nada más.
Core.itemsDeCompra = (it) => {
  const lineas = String(it?.detalle || '').split('\n').map((l) => l.trim()).filter((l) => l !== '');
  if (lineas.length) return lineas;
  const t = String(it?.titulo || '').trim();
  return it?.esCompra && t ? [t] : [];
};

Core.compradosDe = (it) => (Array.isArray(it?.comprados) ? it.comprados.slice() : []);

// arrayUnion/arrayRemove y no reescribir el array: dos personas tildando
// cosas distintas al mismo tiempo no se pisan.
Core.tildarCompra = (actId, txt, tildado) => updateDoc(doc(db, 'actividades', actId), {
  comprados: tildado ? arrayUnion(txt) : arrayRemove(txt),
  actualizadoEn: serverTimestamp()
});

// Lo que se aclara de una cosa para comprar (core-6): qué marca, qué medida, para qué. Vive en `notasCompra`, un MAPA por el texto de la cosa,
// como `comprados`: dos personas anotando cosas distintas no se pisan. Con `merge`, un punto en el texto no parte la clave.
Core.anotarCompra = (actId, txt, nota) => {
  const v = String(nota || '').trim().slice(0, 2000);
  return setDoc(doc(db, 'actividades', actId), { notasCompra: { [txt]: v || deleteField() }, actualizadoEn: serverTimestamp() }, { merge: true });
};
// El detalle de una actividad. En una compra la descripción es la LISTA: por acá no se toca.
Core.anotarDetalle = async (actId, texto) => {
  const ref = doc(db, 'actividades', actId), s = await getDoc(ref);
  if (!s.exists()) throw new Error('esa actividad ya no está');
  if (s.data().esCompra) throw new Error('en una compra, la descripción es la lista');
  return updateDoc(ref, { detalle: String(texto || '').trim().slice(0, 2000), actualizadoEn: serverTimestamp() });
};

// ── Anotar y mover, también desde Timón (core-7, 26-dic-2026) ─
// Mauro: «que las herramientas puedan trabajar integradas porque algunos
// prefieren sólo Casa Verde pero yo busco que en el fondo todo se integre en
// Timón». Lo que se anota allá para Casa Verde nace ACÁ, con la forma del
// formulario de actividades.html y a la vista del equipo; así lo ve también
// quien no tiene Timón. No cobra honorario: eso lo marca una persona acá.
const DIA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^\d{2}:\d{2}$/;
Core.crear = async (u, { titulo, detalle = '', dia = '', hora = '', parentId, esCompra = false, orden = 0 }) => {
  const t = String(titulo ?? '').trim();
  if (!t) throw new Error('falta el título');
  if (!parentId) throw new Error('falta en qué grupo va');
  const ref = await addDoc(collection(db, 'actividades'), {
    titulo: t.slice(0, 200), detalle: String(detalle ?? '').trim().slice(0, 2000), tipo: 'normal', parentId,
    alcance: 'equipo', competencias: [], prioridad: null, recurrenciaDias: 0, monto: 0, cobraHonorario: false,
    fechaInicio: null, fechaVencimiento: DIA.test(dia) ? dia : null, hora: HORA.test(hora) ? hora : null, duracionHoras: null,
    esCompra: !!esCompra, proveedor: null, hecho: false, estado: 'pendiente', sesionActualId: null, ultimoCierreEn: null,
    orden: Number(orden) || 0, creadoPor: u.uid, creadoNombre: u.nombre ?? '', desde: 'timon',
    creadoEn: serverTimestamp(), actualizadoEn: serverTimestamp()
  });
  return ref.id;
};
// El día de una limpieza (o un recambio) lo pone su reserva: no se mueve.
Core.sePuedeMover = (act) => !!act && !act.hecho && !act.reservaId && !act.esCompra;
Core.cambiarDia = async (actId, dia) => {
  const ref = doc(db, 'actividades', actId), s = await getDoc(ref);
  if (!s.exists()) throw new Error('esa actividad ya no está');
  const act = s.data();
  if (!Core.sePuedeMover(act)) throw new Error(act.reservaId ? 'el día lo pone la reserva' : 'esa no se puede mover');
  const repite = Number(act.recurrenciaDias) > 0;
  if (dia ? !DIA.test(dia) : repite) throw new Error('falta el día');
  return updateDoc(ref, { ...(repite ? { fechaInicio: dia } : { fechaVencimiento: dia || null, ...(act.fechaInicio ? { fechaInicio: dia || null } : {}) }),
    postergadaA: null, actualizadoEn: serverTimestamp() });
};

// «Quitar las realizadas» (core-5, Mauro, 23-dic-2026): saca de la lista lo ya
// comprado y lo guarda en `compradosAntes` (no se pierde el registro). Si no
// queda nada por comprar, la compra se da por hecha; la que se repite no
// pierde sus líneas: se destilda y vuelve en su próximo ciclo. Por texto y en
// una transacción: lo que alguien tilde o agregue a la vez no se pisa.
Core.quitarComprados = async (actId, u) => {
  const ref = doc(db, 'actividades', actId);
  const r = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists() || snap.data().hecho) return { quitadas: 0 };
    const act = snap.data(), ya = new Set(Core.compradosDe(act)), items = Core.itemsDeCompra(act);
    const van = items.filter((t) => ya.has(t)), quedan = items.filter((t) => !ya.has(t));
    if (!van.length) return { quitadas: 0 };
    const antes = { compradosAntes: arrayUnion(...van), comprados: [], actualizadoEn: serverTimestamp() };
    if (quedan.length && !(act.recurrenciaDias > 0)) { tx.update(ref, { ...antes, detalle: quedan.join('\n') }); return { quitadas: van.length }; }
    if (quedan.length) return { quitadas: 0, repite: true };
    if (act.recurrenciaDias > 0) tx.update(ref, { ...antes, fechaInicio: sumarDias(hoyLocal(), act.recurrenciaDias), estado: 'pendiente' });
    else tx.update(ref, { compradosAntes: arrayUnion(...van), hecho: true, estado: 'finalizada', hechoPor: u.uid, hechoEn: serverTimestamp(), actualizadoEn: serverTimestamp() });
    return { quitadas: van.length, terminada: true };
  });
  return r;
};

// ── Utilidades ───────────────────────────────────────────────
const hoyISO = () => new Date().toISOString().slice(0, 10);
const sumarDias = (iso, n) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const r2 = (n) => Math.round(n * 100) / 100;

// ── Limpiezas latentes ───────────────────────────────────────
// La limpieza de una reserva se CREA apenas la reserva se confirma, aunque
// falten meses. Antes nacía recién siete días antes del check-in, y eso
// dependía de que alguien abriera la app justo en esa ventana: si nadie
// entraba, la limpieza no se creaba nunca y nadie se enteraba.
//
// Para que el cambio no llene las listas de tareas de dentro de tres meses,
// la que todavía está lejos queda LATENTE: existe en la base, pero no se
// muestra hasta que faltan HORIZONTE_LIMPIEZA días. El día que aparece es
// el mismo en que aparecía antes — lo que cambia es que ahora aparece
// siempre, no solo si alguien estuvo mirando.
Core.HORIZONTE_LIMPIEZA = 7;

Core.esLimpieza = (it) => !!(it && it.reservaId && it.fase);

Core.limpiezaLatente = (it) => {
  if (!Core.esLimpieza(it) || it.hecho) return false;
  const ini = it.fechaInicio || it.fechaVencimiento;
  if (!ini) return false;
  return ini > sumarDias(hoyISO(), Core.HORIZONTE_LIMPIEZA);
};

// ── Control de salida (core-2, 8-nov-2026) ───────────────────
// Terminar la limpieza de ENTRADA de una reserva abre su control de salida,
// checkout-<reservaId>, colgando de ella. Hasta core-1 lo hacía la pantalla
// de Actividades y no el motor, así que cerrarla por otro camino —Tiempos
// usa Core.tildar y Core.finalizar— lo salteaba sin aviso: pasó con la
// reserva de Leonardo, cerrada el 2-nov sin control. Ahora vive en el
// cierre de ciclo y lo cumple cualquiera que cierre.
// Lo que NO está acá, a propósito: exigir el inventario de entrada antes
// de cerrar. Eso sigue siendo de la pantalla (faltaControlEntrada).
Core.esLimpiezaEntrada = (it) => !!(it && it.reservaId && it.fase === 'entrada');

// ═══ DATOS CONTROL DE SALIDA (puro, lo prueba netlify/pruebas/control-salida.mjs)
function datosControlDeSalida(act, actId, u, hoy) {
  const nom = act.titulo
    ? act.titulo.replace(/^Limpieza\s+/, '').replace(/\s+·\s+entrada.*$/, '')
    : (act.cabanaId || '');
  return {
    titulo: 'Check-out ' + nom,
    detalle: 'Control de salida — inventario y faltantes',
    parentId: actId,
    tipo: 'normal', alcance: 'equipo', competencias: [],
    cabanaId: act.cabanaId ?? null, reservaId: act.reservaId, fase: 'salida',
    prioridad: 'rojo', recurrenciaDias: 0, monto: 0,
    fechaInicio: hoy, fechaVencimiento: '',
    esCompra: false, hecho: false, estado: 'pendiente',
    sesionActualId: null, ultimoCierreEn: null, orden: 0,
    creadoPor: u.uid, creadoNombre: u.nombre ?? ''
  };
}
// ═══ FIN DATOS CONTROL DE SALIDA
Core.datosControlDeSalida = datosControlDeSalida;

// ── ¿Cobra honorarios? (23-dic-2026) ─────────────────────────
// Mauro: «no estamos contando honorarios, se queda como algo a marcar en la
// actividad si cobra honorarios o no». Tener precio ya no alcanza: el cobro
// nace sólo si la actividad está marcada. Las limpiezas siguen llevando la
// tarifa de la cabaña como referencia, sin generar nada.
// ═══ MONTO QUE SE COBRA (puro, lo prueba netlify/pruebas/control-salida.mjs)
function montoQueSeCobra(act) {
  return act?.cobraHonorario === true ? Math.max(0, Number(act.monto) || 0) : 0;
}
// ═══ FIN MONTO QUE SE COBRA
Core.montoQueSeCobra = montoQueSeCobra;

const hoyLocal = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
    + '-' + String(d.getDate()).padStart(2, '0');
};

Core.abrirControlDeSalida = async (act, actId, u) => {
  if (!Core.esLimpiezaEntrada(act)) return false;
  await setDoc(doc(db, 'actividades', 'checkout-' + act.reservaId), {
    ...datosControlDeSalida(act, actId, u, hoyLocal()),
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp()
  }, { merge: true });
  return true;
};

// ── Sesión activa del usuario (en cualquier actividad) ───────
Core.sesionActiva = async (uid) => {
  const s = await getDocs(query(
    collection(db, 'sesiones'),
    where('uid', '==', uid),
    where('estado', '==', 'en_curso'),
    limit(1)
  ));
  return s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() };
};

// ── ▶ Play ───────────────────────────────────────────────────
Core.iniciar = async (actId, u) => {
  const ya = await Core.sesionActiva(u.uid);
  if (ya) {
    const err = new Error(`Ya tenés el cronómetro corriendo en "${ya.actividadTitulo || 'otra actividad'}". Frenalo primero.`);
    err.code = 'crono-ocupado';
    throw err;
  }
  const actSnap = await getDoc(doc(db, 'actividades', actId));
  if (!actSnap.exists()) throw new Error('La actividad no existe.');
  const act = actSnap.data();
  const ahora = Timestamp.now();

  const ref = await addDoc(collection(db, 'sesiones'), {
    actividadId: actId,
    actividadTitulo: act.titulo ?? '',
    uid: u.uid,
    nombre: u.nombre ?? '',
    inicio: ahora,
    fin: null,
    horas: 0,
    estado: 'en_curso',
    tipo: 'cronometro',
    notas: '',
    creadoEn: ahora,
    creadoPor: u.uid,
    actualizadoEn: ahora
  });
  await updateDoc(doc(db, 'actividades', actId), {
    estado: 'en_curso',
    sesionActualId: ref.id,
    actualizadoEn: serverTimestamp()
  });
  return { sesionId: ref.id, inicioMs: ahora.toMillis() };
};

// ── ⏹ Stop ───────────────────────────────────────────────────
// El tiempo se registra SIEMPRE. terminada decide si además se
// cierra el ciclo (reprogramar recurrente / tachar única) y se
// reparten honorarios.
Core.finalizar = async (actId, u, terminada = true) => {
  const ahora = Timestamp.now();

  const s = await getDocs(query(
    collection(db, 'sesiones'),
    where('uid', '==', u.uid),
    where('actividadId', '==', actId),
    where('estado', '==', 'en_curso'),
    limit(1)
  ));

  let horas = 0;
  if (!s.empty) {
    const ses = s.docs[0];
    horas = r2(Math.max(0, (ahora.toMillis() - ses.data().inicio.toMillis()) / 3600000));
    await updateDoc(ses.ref, {
      fin: ahora,
      horas,
      estado: 'finalizada',
      actualizadoEn: ahora
    });
  } else {
    // La sesión no existe: casi seguro otra persona terminó la
    // actividad y el cierre frenó este cronómetro. NO se vuelve a
    // cerrar el ciclo (evita honorarios duplicados).
    const err = new Error('Este cronómetro ya fue frenado: la actividad se dio por terminada y tus horas quedaron registradas.');
    err.code = 'sin-sesion';
    throw err;
  }

  const actRef = doc(db, 'actividades', actId);
  const actSnap = await getDoc(actRef);
  if (!actSnap.exists()) return { horas, terminada };

  let controlSalida = false;
  if (terminada) {
    controlSalida = await _cerrarCiclo(actId, actSnap.data(), u, true);
  } else {
    await updateDoc(actRef, {
      estado: 'pendiente',
      sesionActualId: null,
      actualizadoEn: serverTimestamp()
    });
  }
  return { horas, terminada, controlSalida };
};

// ── ✔ Tildar (realizada sin cronómetro) ──────────────────────
// Deja una sesión de 0 horas (tipo 'tilde') para que TODO el
// registro de realizaciones viva en /sesiones/, y cierra el ciclo.
Core.tildar = async (actId, u) => {
  const actSnap = await getDoc(doc(db, 'actividades', actId));
  if (!actSnap.exists()) throw new Error('La actividad no existe.');
  const act = actSnap.data();
  const ahora = Timestamp.now();

  await addDoc(collection(db, 'sesiones'), {
    actividadId: actId,
    actividadTitulo: act.titulo ?? '',
    uid: u.uid,
    nombre: u.nombre ?? '',
    inicio: ahora,
    fin: ahora,
    horas: 0,
    estado: 'finalizada',
    tipo: 'tilde',
    notas: '',
    creadoEn: ahora,
    creadoPor: u.uid,
    actualizadoEn: ahora
  });

  const controlSalida = await _cerrarCiclo(actId, act, u, false);
  const ciclo = act.recurrenciaDias ?? 0;
  return { recurrente: ciclo > 0, proxima: ciclo > 0 ? sumarDias(hoyISO(), ciclo) : null, controlSalida };
};

// ── De qué se encarga cada uno (core-8, 26-dic-2026) ─────────
// `u` es la persona que se encarga: uno mismo o alguien del equipo (30-dic,
// Mauro: «cualquiera puede asumir cualquier tarea y decir que se encarga él y
// otra persona»). Pueden ser varias. No cambia quién la ve ni quién puede contestarla (hoy-core.js).
Core.encargarse = async (actId, u, si = true) => {
  const nombre = String(u.nombre || '').trim();
  if (si && !nombre) throw new Error('falta tu nombre en la ficha');
  return updateDoc(doc(db, 'actividades', actId), { ['seEncarga.' + u.uid]: si ? nombre : deleteField(), actualizadoEn: serverTimestamp() });
};

// ── La respuesta del día (core-5, 23-dic-2026) ───────────────
// Mauro: «mínimamente alguien debe dejar un comentario de no es necesaria,
// de ya lo hizo tal o yo. O queda para mañana». Una sola función para las
// cuatro respuestas; `r` = { estado:'hecha'|'no-hace-falta'|'manana',
// quien:{uid,nombre}|null, texto }. Lo contestado queda en la actividad.
Core.responderDia = async (actId, u, r) => {
  const ref = doc(db, 'actividades', actId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('La actividad ya no existe.');
  const act = snap.data();
  if (act.hecho) throw new Error('Alguien ya la dio por terminada.');
  const hoy = hoyLocal(), quien = r.quien || { uid: u.uid, nombre: u.nombre ?? '' };
  const resp = { dia: hoy, estado: r.estado, uid: u.uid, nombre: u.nombre ?? '', en: Timestamp.now(),
    quien: r.estado === 'hecha' ? quien.nombre : null, texto: String(r.texto ?? '').trim().slice(0, 200) };
  const anotar = { respuestaDia: resp, respuestasDia: [...(act.respuestasDia ?? []), resp].slice(-20), actualizadoEn: serverTimestamp() };
  const ciclo = act.recurrenciaDias ?? 0;

  if (r.estado === 'hecha') {
    // Como tildar: una sesión de 0 horas y el cierre del ciclo, a nombre de
    // quien la hizo. La sesión la firma quien responde (la regla lo pide así).
    const ahora = Timestamp.now(), otra = quien.uid !== u.uid;
    await addDoc(collection(db, 'sesiones'), {
      actividadId: actId, actividadTitulo: act.titulo ?? '', uid: u.uid, nombre: quien.nombre ?? '',
      inicio: ahora, fin: ahora, horas: 0, estado: 'finalizada', tipo: 'tilde',
      notas: [otra ? 'La hizo ' + quien.nombre + '; lo anotó ' + (u.nombre ?? '') : '', resp.texto].filter(Boolean).join(' · '),
      creadoEn: ahora, creadoPor: u.uid, actualizadoEn: ahora
    });
    const controlSalida = await _cerrarCiclo(actId, act, { uid: quien.uid, nombre: quien.nombre }, false);
    await updateDoc(ref, anotar);
    return { controlSalida };
  }
  if (r.estado === 'no-hace-falta') {
    // Sin sesión ni honorario: no se trabajó. La que se repite vuelve en su
    // próximo ciclo; la única se cierra diciendo que no hizo falta.
    if (ciclo > 0) { await updateDoc(ref, { ...anotar, fechaInicio: sumarDias(hoy, ciclo), estado: 'pendiente', seEncarga: null }); return {}; }
    await updateDoc(ref, { ...anotar, hecho: true, estado: 'finalizada', noHizoFalta: true, hechoPor: u.uid, hechoEn: Timestamp.now(), sesionActualId: null });
    return { controlSalida: await Core.abrirControlDeSalida(act, actId, u) };
  }
  if (r.estado === 'manana') {
    // La que se repite cambia de día; una con fecha de la reserva o vencimiento
    // conserva la suya (la reserva la vuelve a escribir) y anota `postergadaA`.
    await updateDoc(ref, { ...anotar, ...(ciclo > 0 ? { fechaInicio: sumarDias(hoy, 1) } : { postergadaA: sumarDias(hoy, 1) }) });
    return {};
  }
  throw new Error('Esa respuesta no existe.');
};

// ── Cierre de ciclo (interno) ────────────────────────────────
async function _cerrarCiclo(actId, act, u, conCrono) {
  const ahora = Timestamp.now();

  // 0) TERMINADA = se frenan TODOS los cronómetros corriendo en la
  //    actividad, de cualquier usuario: su tiempo queda registrado
  //    y entra en el reparto de ESTE ciclo. (Si el Stop fue "todavía
  //    no", este cierre no ocurre y los demás relojes siguen.)
  const abiertas = await getDocs(query(
    collection(db, 'sesiones'),
    where('actividadId', '==', actId),
    where('estado', '==', 'en_curso')
  ));
  for (const d of abiertas.docs) {
    const horas = r2(Math.max(0, (ahora.toMillis() - d.data().inicio.toMillis()) / 3600000));
    await updateDoc(d.ref, {
      fin: ahora, horas, estado: 'finalizada',
      cerradoPorCierreDeActividad: true,
      cerradoPorNombre: u.nombre ?? '',
      actualizadoEn: ahora
    });
  }

  // 1) Honorarios proporcionales del ciclo que se cierra
  const monto = montoQueSeCobra(act);   // 0 si no está marcada
  if (monto > 0) {
    const prevMs = act.ultimoCierreEn?.toMillis?.() ?? 0;
    const porUid = {};
    let totalHoras = 0;

    const sSnap = await getDocs(query(
      collection(db, 'sesiones'),
      where('actividadId', '==', actId)
    ));
    sSnap.forEach((d) => {
      const s = d.data();
      if (s.estado !== 'finalizada' || !s.uid) return;
      const finMs = s.fin?.toMillis?.() ?? 0;
      if (!finMs || finMs <= prevMs) return;   // pertenece a un ciclo ya cerrado
      const h = Number(s.horas) || 0;
      (porUid[s.uid] ??= { nombre: s.nombre ?? '', horas: 0 }).horas += h;
      totalHoras += h;
    });

    const base = {
      actividadId: actId,
      concepto: act.titulo ?? 'Actividad',
      estado: 'pendiente',
      cicloCerradoEn: ahora,
      cerradoPor: u.uid,
      cerradoNombre: u.nombre ?? '',
      pagadoEn: null,
      movimientoId: null,
      creadoEn: serverTimestamp()
    };

    if (totalHoras > 0.001) {
      // Reparto proporcional a las horas de cada persona en el ciclo
      for (const [uid, reg] of Object.entries(porUid)) {
        const parte = r2(monto * (reg.horas / totalHoras));
        if (parte <= 0) continue;
        await addDoc(collection(db, 'honorarios'), {
          ...base, uid, nombre: reg.nombre, horas: r2(reg.horas), monto: parte
        });
      }
    } else {
      // Tilde puro sin horas en el ciclo: todo a quien cierra
      await addDoc(collection(db, 'honorarios'), {
        ...base, uid: u.uid, nombre: u.nombre ?? '', horas: 0, monto: r2(monto)
      });
    }
  }

  // 2) Reprogramar (recurrente) o tachar (única)
  const ciclo = act.recurrenciaDias ?? 0;
  const comun = {
    sesionActualId: null,
    ultimaRealizacion: hoyISO(),
    ultimaRealizacionNombre: u.nombre ?? '',
    ultimaRealizacionConCrono: !!conCrono,
    ultimoCierreEn: ahora,
    actualizadoEn: serverTimestamp()
  };
  if (ciclo > 0) {
    await updateDoc(doc(db, 'actividades', actId), {
      ...comun,
      estado: 'pendiente',
      hecho: false,
      hechoPor: null,
      hechoEn: null,
      seEncarga: null,   // la próxima vez se elige de nuevo
      fechaInicio: sumarDias(hoyISO(), ciclo)
    });
  } else {
    await updateDoc(doc(db, 'actividades', actId), {
      ...comun,
      estado: 'finalizada',
      hecho: true,
      hechoPor: u.uid,
      hechoEn: ahora
    });
  }

  // 3) La limpieza de entrada abre su control de salida (core-2).
  //    Devuelve true si lo abrió, para que la pantalla lo diga.
  return Core.abrirControlDeSalida(act, actId, u);
}

// ── Recalcular honorarios tras editar/borrar sesiones ────────
// El Gestor de Sesiones GOBIERNA cobros y estadísticas: si el admin
// altera sesiones, los honorarios de los ciclos afectados se rehacen.
// Regla de seguridad: un ciclo con algún honorario PAGADO no se toca
// (el dinero ya salió) — se informa para ajuste manual en Cobros.
// El "pozo" de cada ciclo se conserva (suma de sus honorarios): solo
// cambia el reparto según las horas que quedaron.
Core.recalcularCiclos = async (actividadId) => {
  const hs = await getDocs(query(
    collection(db, 'honorarios'), where('actividadId', '==', actividadId)));
  if (hs.empty) return { recalculados: 0, conPagos: 0 };

  // Agrupar honorarios por cierre de ciclo
  const ciclos = {};
  hs.forEach((d) => {
    const x = d.data();
    const k = x.cicloCerradoEn?.toMillis?.() ?? 0;
    (ciclos[k] ??= []).push({ id: d.id, ...x });
  });
  const cortes = Object.keys(ciclos).map(Number).sort((a, b) => a - b);

  // Sesiones finalizadas de la actividad (estado actual, post-edición)
  const ss = await getDocs(query(
    collection(db, 'sesiones'), where('actividadId', '==', actividadId)));
  const sesiones = [];
  ss.forEach((d) => { const x = d.data(); if (x.estado === 'finalizada') sesiones.push(x); });

  let recalculados = 0, conPagos = 0;

  for (let i = 0; i < cortes.length; i++) {
    const hasta = cortes[i];
    const desde = i > 0 ? cortes[i - 1] : 0;
    const grupo = ciclos[hasta];

    if (grupo.some((h) => h.estado === 'pagado')) { conPagos++; continue; }

    const pozo = r2(grupo.reduce((a, h) => a + (Number(h.monto) || 0), 0));

    // Horas por persona dentro del ciclo (desde < fin <= hasta)
    const porUid = {};
    let tot = 0;
    for (const s of sesiones) {
      const f = s.fin?.toMillis?.() ?? 0;
      if (f > desde && f <= hasta && s.uid) {
        const h = Number(s.horas) || 0;
        (porUid[s.uid] ??= { nombre: s.nombre ?? '', horas: 0 }).horas += h;
        tot += h;
      }
    }

    // Nuevo reparto del mismo pozo
    const meta = grupo[0];
    const nuevos = [];
    if (tot > 0.001) {
      for (const [uid, reg] of Object.entries(porUid)) {
        const parte = r2(pozo * (reg.horas / tot));
        if (parte > 0) nuevos.push({ uid, nombre: reg.nombre, horas: r2(reg.horas), monto: parte });
      }
    } else {
      nuevos.push({ uid: meta.cerradoPor ?? meta.uid, nombre: meta.cerradoNombre ?? meta.nombre ?? '', horas: 0, monto: pozo });
    }

    for (const h of grupo) await deleteDoc(doc(db, 'honorarios', h.id));
    for (const n of nuevos) {
      await addDoc(collection(db, 'honorarios'), {
        ...n,
        actividadId,
        concepto: meta.concepto ?? '',
        estado: 'pendiente',
        cicloCerradoEn: meta.cicloCerradoEn ?? null,
        cerradoPor: meta.cerradoPor ?? null,
        cerradoNombre: meta.cerradoNombre ?? '',
        pagadoEn: null,
        movimientoId: null,
        nota: 'Recalculado por edición de sesiones',
        creadoEn: serverTimestamp()
      });
    }
    recalculados++;
  }

  return { recalculados, conPagos };
};

// ── Horas acumuladas de una actividad (agregación del servidor) ──
// Suma en Firestore sin bajar documentos. Las sesiones en curso y
// los tildes tienen horas 0, así que el filtro por actividad basta.
Core.horasDeActividad = async (actId) => {
  const r = await getAggregateFromServer(
    query(collection(db, 'sesiones'), where('actividadId', '==', actId)),
    { total: sum('horas') }
  );
  return r2(r.data().total ?? 0);
};
