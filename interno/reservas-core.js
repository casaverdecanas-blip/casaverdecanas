// ═══════════════════════════════════════════════════════════════
//  CASAVERDE 2.0 — reservas-core.js
//  Integración reservas ↔ actividades: generación automática de
//  LIMPIEZAS por reserva confirmada, con IDs deterministas
//  (limp-<reservaId>) → upserts idempotentes. La limpieza toma el
//  precio de la ficha de la cabaña (referencia; cobra sólo si se marca: core-4).
// ═══════════════════════════════════════════════════════════════

import {
  db, doc, getDoc, setDoc, deleteDoc, updateDoc, addDoc, collection,
  serverTimestamp, Timestamp, getDocs, query, where
} from './firebase-init.js';
import { planRecambios } from './recambio-core.js';
import { anteriorDe, planContinuidad } from './continuidad-core.js';

export const RCore = {};

// Las funciones de servidor. Misma dirección que usa nucleo.js: si algún día
// cambia el proyecto de Netlify, se cambia en los dos lados (CONVENCIONES §2.1).
RCore.NETLIFY = 'https://serene-scone-76bd4e.netlify.app/.netlify/functions';

// ── Las direcciones .ics de Airbnb ───────────────────────
// Viven en config/airbnb como { cabanaId: 'https://…ics' } y NO en la cabaña.
//
// POR QUÉ NO EN /cabanas/, por dos motivos y en este orden:
//  1. Esa colección es la FUENTE DEL SITIO PÚBLICO y la baja cada visitante.
//     Una dirección de integración no tiene nada que hacer ahí: son dos tipos
//     de dato distintos y se descargaría en cada visita para nada.
//  2. Se lee sin sesión, y el .ics de Airbnb trae —además de las fechas, que
//     no son secretas y ya se ven en Airbnb y en el sitio— el CÓDIGO DE
//     RESERVA y los últimos 4 dígitos del teléfono del huésped. Es poco, pero
//     no es nada, y guardarlo donde entra solo el equipo no cuesta nada.
// Detectado en agosto de 2026, antes de que hubiera ninguna cargada.
RCore.leerIcsAirbnb = async () => {
  try {
    const s = await getDoc(doc(db, 'config', 'airbnb'));
    return s.exists() ? (s.data().ics || {}) : {};
  } catch (e) { console.warn('config/airbnb', e); return {}; }
};

// Se guarda de a una, con el ID de la cabaña como clave. Con merge, para que
// dos personas cargando cabañas distintas no se pisen.
RCore.guardarIcsAirbnb = async (cabanaId, url) => {
  await setDoc(doc(db, 'config', 'airbnb'), {
    ics: { [cabanaId]: url || null }
  }, { merge: true });
};

// La dirección que hay que pegar EN AIRBNB para que importe nuestra
// ocupación. Sin cabaña, devuelve el calendario unificado.
RCore.urlIcsPropio = (cabanaId) => RCore.NETLIFY + '/ical-cabana'
  + (cabanaId ? '?c=' + encodeURIComponent(cabanaId) : '');

// La fecha LOCAL, no la de UTC. toISOString() da el día en UTC y Brasil está
// tres horas atrás: desde las 21:00 de cada noche devolvía MAÑANA, y con eso
// la ventana de siete días de las limpiezas se corría un día entero.
// No se importa de nucleo.js a propósito: este módulo no depende de CV2 y
// hacerlo depender por una función de tres líneas es peor que repetirla.
const hoyISO = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
    + '-' + String(d.getDate()).padStart(2, '0');
};

const nomCab = (cabanas, id) => {
  const c = cabanas.find((x) => x.id === id);
  const n = c?.nombre;
  return typeof n === 'object' ? (n.es ?? n.pt ?? n.en ?? id) : (n ?? id);
};
const tarifaLimpieza = (cabanas, id) =>
  Number(cabanas.find((x) => x.id === id)?.tarifas?.limpieza) || 0;

// Proyecto raíz "Limpiezas" (id determinista, se crea una sola vez)
async function asegurarProyecto(u) {
  const ref = doc(db, 'actividades', 'proj-limpiezas');
  const s = await getDoc(ref);
  if (s.exists()) return;
  await setDoc(ref, {
    titulo: 'Limpiezas',
    detalle: 'Generadas automáticamente por las reservas confirmadas',
    tipo: 'normal', parentId: null, color: '#2a9d8f',
    alcance: 'equipo', competencias: [], prioridad: null,
    recurrenciaDias: 0, monto: 0,
    fechaInicio: null, fechaVencimiento: null,
    esCompra: false, proveedor: null,
    hecho: false, estado: 'pendiente', sesionActualId: null,
    ultimoCierreEn: null, orden: 0,
    creadoEn: serverTimestamp(), creadoPor: u.uid, creadoNombre: u.nombre ?? ''
  });
}

/**
 * Sincroniza las limpiezas de un conjunto de reservas (una o todas).
 * - confirmada con salida hoy o futura → upsert limp-<id> (título, fecha
 *   y monto se actualizan; hecho/sesiones NO se tocan: merge parcial)
 * - anulada → borra su limpieza si todavía no se hizo
 * Idempotente: correrla dos veces no duplica ni pisa trabajo hecho.
 */
// ═══ SYNC AIRBNB (T2.4) ══════════════════════════════════════
// Cada cabaña tiene un Google Calendar (público) que recibe el iCal
// de Airbnb; se lee con la API de Calendar v3 y una API key guardada
// en config/integraciones.googleApiKey (solo admin la ve/carga).
//  · evento nuevo  → reserva confirmada origen 'airbnb' (icalUid)
//  · fechas cambiadas → se actualizan (+historial)
//  · evento desaparecido con entrada futura → reserva ANULADA
//  · "Not available" (bloqueos) se ignoran
// Después de sincronizar, llamar a sincronizarLimpiezas con las tocadas.

// (Acá vivían 'apiKeyGoogle' y 'guardarApiKeyGoogle'. Se retiraron en agosto
//  de 2026: la sincronización dejó de pasar por Google Calendar y lee el .ics
//  de Airbnb directo. Pedir una clave que ya nadie usa es mandar a configurar
//  algo para nada — y peor, deja creer que hace falta cuando falla otra cosa.
//  El documento config/integraciones queda; si alguna otra pantalla guarda
//  ahí la clave de Google, no se toca.)

// ── Leer un calendario iCal ──────────────────────────────
// Un .ics es texto plano con bloques VEVENT. Se parsea a mano porque son
// treinta líneas y traer una librería para esto sería agregar una dependencia
// —y un punto de falla— a un sistema que hoy no tiene ninguna.
//
// Lo primero es DESPLEGAR las líneas: el formato parte todo lo que pase de 75
// caracteres y continúa en la siguiente con un espacio adelante. Sin esto, una
// descripción larga se lee cortada y el código de reserva se pierde.
function desplegar(texto) {
  return String(texto || '').replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');
}

function leerICS(texto) {
  const eventos = [];
  let ev = null;
  desplegar(texto).split('\n').forEach((linea) => {
    if (linea.startsWith('BEGIN:VEVENT')) { ev = {}; return; }
    if (linea.startsWith('END:VEVENT')) { if (ev) eventos.push(ev); ev = null; return; }
    if (!ev) return;
    const i = linea.indexOf(':');
    if (i < 0) return;
    // La clave puede traer parámetros: 'DTSTART;VALUE=DATE'
    const clave = linea.slice(0, i).split(';')[0].toUpperCase();
    const valor = linea.slice(i + 1);
    if (clave === 'UID') ev.uid = valor.trim();
    else if (clave === 'SUMMARY') ev.summary = valor;
    else if (clave === 'DESCRIPTION') ev.description = valor;
    // '20260811' o '20260811T140000Z' → '2026-08-11'
    else if (clave === 'DTSTART') ev.desde = valor.slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
    else if (clave === 'DTEND') ev.hasta = valor.slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3');
  });
  return eventos.filter((e) => e.uid && /^\d{4}-\d{2}-\d{2}$/.test(e.desde || ''));
}

RCore.sincronizarAirbnb = async (reservas, cabanas, u) => {
  const hoy = new Date();
  const timeMin = new Date(hoy.getTime() - 30 * 86400000).toISOString();
  const stats = { nuevas: 0, actualizadas: 0, anuladas: 0, cabanasSinCalendario: 0 };
  const tocadas = [];
  const icsPorCabana = await RCore.leerIcsAirbnb();

  for (const cab of cabanas) {
    // La dirección sale de config/airbnb, no de la cabaña: ver arriba.
    const icsUrl = icsPorCabana[cab.id];
    if (!icsUrl) { stats.cabanasSinCalendario++; continue; }

    // AHORA SE LEE EL .ics DE AIRBNB DIRECTO, sin Google Calendar en el medio.
    // El campo 'calendarId' de la cabaña pasa a guardar la DIRECCIÓN .ics que
    // da Airbnb, pegada tal cual.
    // Google estaba ahí porque Airbnb rechazaba las lecturas automáticas de
    // servidores chicos; la función de Netlify manda un User-Agent de
    // navegador y corre con TLS al día, que era lo que faltaba. Si aun así
    // rechaza, la función lo dice con el código y las cabeceras (§10 · F5).
    if (!/^https?:\/\//i.test(String(icsUrl))) {
      const e = new Error('La cabaña ' + cab.id + ' tiene algo que no es una dirección '
        + '.ics. Cargala desde el botón Airbnb del panel.');
      e.code = 'ics-invalido';
      throw e;
    }

    const resp = await fetch(RCore.NETLIFY + '/airbnb-ical?u='
      + encodeURIComponent(icsUrl));
    const data = await resp.json().catch(() => null);
    if (!data || data.ok !== true) {
      throw new Error('Calendario de ' + cab.id + ': '
        + ((data && data.motivo) || 'no se pudo leer'));
    }

    // ── LA IDA (18-oct-2026, Mauro: «confirmar si Airbnb está tomando la
    // ocupación de nuestro calendario»). Airbnb importa nuestro .ics
    // (ical-cabana) y lo que importa lo devuelve en SU .ics como bloqueo «Not
    // available». Así que si cada noche de nuestras reservas DIRECTAS aparece
    // bloqueada en el .ics de Airbnb, Airbnb nos está leyendo; si no, una
    // reserva directa se puede vender dos veces. Se guarda en airbnb_estado/
    // para que lo vea la ronda. Un bloqueo puesto a mano también cuenta: lo
    // que importa es que esa noche no se pueda reservar.
    const todos = leerICS(data.ics);
    const bloqueadas = new Set();
    for (const b of todos.filter((e) => /not available|no disponible/i.test(e.summary || '') && e.hasta)) {
      for (let d = b.desde; d < b.hasta; d = sumarDias(d, 1)) bloqueadas.add(d);
    }
    const hoyIda = hoyISO();
    const directas = reservas.filter((r) => r.cabanaId === cab.id && r.estado === 'confirmada'
      && r.origen !== 'airbnb' && typeof r.checkIn === 'string' && typeof r.checkOut === 'string' && r.checkOut > hoyIda);
    // reservas-ical-12: las NOCHES exactas que faltan. El 18-oct la primera
    // comprobación marcó tres reservas y el calendario de Airbnb las mostraba
    // cerradas; con las noches a la vista se sabe si falta una punta o todo.
    const nochesSin = {};
    const faltan = directas.filter((r) => {
      const sin = [];
      for (let d = r.checkIn < hoyIda ? hoyIda : r.checkIn; d < r.checkOut; d = sumarDias(d, 1)) if (!bloqueadas.has(d)) sin.push(d);
      if (sin.length) nochesSin[r.id] = sin;
      return sin.length > 0;
    });
    const cuantosBloqueos = todos.filter((e) => /not available|no disponible/i.test(e.summary || '')).length;
    stats.ida = stats.ida || [];
    stats.ida.push({ cabanaId: cab.id, directas: directas.length, bloqueadas: directas.length - faltan.length,
      faltan: faltan.map((r) => ({ id: r.id, checkIn: r.checkIn, checkOut: r.checkOut, cliente: r.clienteNombre || '', noches: nochesSin[r.id] })) });
    try {
      await setDoc(doc(db, 'airbnb_estado', cab.id), {
        directas: directas.length, bloqueadas: directas.length - faltan.length,
        faltan: faltan.map((r) => ({ id: r.id, checkIn: r.checkIn, checkOut: r.checkOut, noches: nochesSin[r.id].slice(0, 31) })),
        eventosAirbnb: todos.length, bloqueosAirbnb: cuantosBloqueos,
        revisadoEn: serverTimestamp(), revisadoPor: u.nombre ?? ''
      });
    } catch (e) { console.warn('airbnb_estado:', e); }

    // 'Not available' son bloqueos que puso el anfitrión, no reservas: si se
    // importaran, cada fecha bloqueada a mano en Airbnb aparecería acá como
    // una reserva fantasma.
    const eventos = todos.filter((e) =>
      !/not available|no disponible/i.test(e.summary || '')
      && e.hasta && e.desde >= timeMin.slice(0, 10));

    const vistos = new Set();

    for (const e of eventos) {
      const checkIn = e.desde;
      const checkOut = e.hasta;
      vistos.add(e.uid);

      // 'icalUid' y no 'googleEventId': el identificador ahora es el UID del
      // evento iCal. Se cambió el nombre en vez de reusar el viejo porque un
      // campo que significa dos cosas según de dónde vino es exactamente lo
      // que fabrica errores silenciosos (§4).
      const existente = reservas.find((r) => r.icalUid === e.uid);
      const cambio = (txt) => ({
        fecha: Timestamp.now(), autorUid: u.uid, autorNombre: 'Sync Airbnb', cambio: txt
      });

      if (!existente) {
        // Airbnb pone el enlace a la reserva en la descripción; de ahí sale
        // el código HM…, que es lo único identificable que manda.
        // El \\s* tolera un espacio de más si el generador plegó la línea con
        // dos espacios en vez de uno. El formato pide uno, pero un código de
        // reserva perdido por un espacio ajeno es un mal negocio.
        const desc = String(e.description || '');
        const codigo = (desc.match(/\/details\/\s*([A-Z0-9]{6,14})/)
          || desc.match(/\b(HM[A-Z0-9]{6,12})\b/) || [])[1];
        // Toda reserva vive dentro de un ACUERDO (grupos/{id}), que es donde
        // está la plata. Airbnb no informa el precio en el calendario, así que
        // el acuerdo nace en cero y se completa a mano.
        // PENDIENTE DE VERIFICAR (jul-2026): esta importación nunca corrió con
        // reservas reales de Airbnb; hoy se cargan a mano porque el calendario
        // tampoco trae los detalles que hacen falta.
        const gRef = await addDoc(collection(db, 'grupos'), {
          total: 0, moneda: 'BRL', nota: 'Importada de Airbnb · falta el precio',
          clienteId: null,
          clienteNombre: 'Airbnb' + (codigo ? ' · ' + codigo : ''),
          creadoEn: serverTimestamp(), creadoPor: u.uid, creadoNombre: 'Sync Airbnb'
        });
        const ref = await addDoc(collection(db, 'reservas'), {
          grupoId: gRef.id,
          clienteNombre: 'Airbnb' + (codigo ? ' · ' + codigo : ''),
          clienteId: null,
          cabanaId: cab.id,
          checkIn, checkOut,
          horaEntrada: '14:00', horaSalida: '10:00',
          adultos: 2, ninos: 0,
          estado: 'confirmada',
          origen: 'airbnb',
          icalUid: e.uid,
          notas: (e.description ?? '').slice(0, 200),
          historial: [cambio('importada desde Airbnb')],
          creadoEn: serverTimestamp(), creadoPor: u.uid, creadoNombre: 'Sync Airbnb'
        });
        tocadas.push({ id: ref.id, estado: 'confirmada', checkIn, checkOut, cabanaId: cab.id, clienteNombre: 'Airbnb' });
        stats.nuevas++;
      } else if ((existente.checkIn !== checkIn || existente.checkOut !== checkOut)
                 && existente.estado === 'confirmada') {
        await updateDoc(doc(db, 'reservas', existente.id), {
          checkIn, checkOut,
          historial: [...(existente.historial ?? []), cambio(`fechas → ${checkIn}/${checkOut}`)],
          actualizadoEn: serverTimestamp()
        });
        tocadas.push({ ...existente, checkIn, checkOut });
        stats.actualizadas++;
      }
    }

    // Cancelaciones: reservas Airbnb de esta cabaña, futuras, sin evento
    const hoyIso = hoyISO();
    for (const r of reservas) {
      if (r.origen === 'airbnb' && r.cabanaId === cab.id && r.estado === 'confirmada'
          && r.icalUid && !vistos.has(r.icalUid) && r.checkIn >= hoyIso) {
        await updateDoc(doc(db, 'reservas', r.id), {
          estado: 'anulada',
          historial: [...(r.historial ?? []), {
            fecha: Timestamp.now(), autorUid: u.uid, autorNombre: 'Sync Airbnb',
            cambio: 'cancelada en Airbnb'
          }],
          actualizadoEn: serverTimestamp()
        });
        tocadas.push({ ...r, estado: 'anulada' });
        stats.anuladas++;
      }
    }
  }

  // Limpiezas de todo lo tocado (crea nuevas, borra de anuladas)
  if (tocadas.length) await RCore.sincronizarLimpiezas(tocadas, cabanas, u);
  return stats;
};

// Se parte del MEDIODÍA a propósito: doce horas de margen contra el desfase
// de zona horaria y contra el cambio de horario. Acá toISOString() sí es
// seguro — el problema es solo cuando se convierte la hora ACTUAL.
const sumarDias = (iso, n) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const restarDias = (iso, n) => sumarDias(iso, -n);

// Base común de una actividad de limpieza/control (campos que el árbol y
// el semáforo esperan). Solo se escribe en la CREACIÓN; el merge posterior
// nunca pisa hecho/estado/sesión ni el trabajo humano (regla 3.6).
function baseActividad(u, extra) {
  return Object.assign({
    parentId: 'proj-limpiezas', tipo: 'normal', alcance: 'equipo',
    competencias: [], recurrenciaDias: 0, monto: 0,
    esCompra: false, proveedor: null,
    hecho: false, estado: 'pendiente', sesionActualId: null,
    ultimoCierreEn: null, orden: 0,
    creadoEn: serverTimestamp(), creadoPor: u.uid, creadoNombre: u.nombre ?? ''
  }, extra);
}


/**
 * Espejo público de ocupación. La colección 'disponibilidad' existe para que
 * el sitio (sin sesión) pueda mostrar qué está ocupado SIN exponer nombres,
 * teléfonos ni montos: guarda únicamente cabaña y fechas.
 * Se mantiene desde acá para que no haya un segundo lugar donde actualizarla.
 */
async function espejarDisponibilidad(r, todas) {
  const ref = doc(db, 'disponibilidad', r.id);
  const ocupa = r.estado === 'confirmada'
    && typeof r.checkIn === 'string' && typeof r.checkOut === 'string';
  try {
    if (ocupa) {
      // `origen` (18-oct-2026): ical-cabana no le devuelve a Airbnb lo que vino
      // de Airbnb. Dice de dónde vino, no de quién: el espejo sigue sin datos
      // de personas.
      await setDoc(ref, {
        cabanaId: r.cabanaId, desde: r.checkIn, hasta: r.checkOut,
        origen: r.origen === 'airbnb' ? 'airbnb' : 'directa',
        // `sigue` (28-dic-2026): es la misma gente que la reserva pegada de antes. Lo usa la-casa.html para decir hasta cuándo se quedan.
        ...(anteriorDe(r, todas) ? { sigue: true } : {}),
        actualizadoEn: serverTimestamp()
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (e) {
    // Nunca hacer fracasar la reserva por el espejo público.
    console.warn('disponibilidad:', e);
  }
}

/**
 * Barre TODAS las reservas confirmadas por venir y se asegura de que cada una
 * tenga su limpieza. Como no hay servidor, se llama al abrir la app
 * (Actividades y Reservas). Idempotente: los IDs deterministas no duplican.
 *
 * Ya no recorta a la ventana de siete días: la limpieza se crea apenas se
 * confirma la reserva y queda latente hasta que se acerca. Esta pasada es la
 * red de contención — repone la limpieza de las reservas confirmadas antes de
 * este cambio, y la de cualquiera que se haya perdido su creación.
 */
RCore.materializarPendientes = async (reservas, cabanas, u) => {
  const hoy = hoyISO();
  // Los recambios son de quien YA está en casa también: van antes del filtro de las que vienen.
  await RCore.sincronizarRecambios(reservas.filter((r) => r.estado === 'confirmada' && String(r.checkOut) > hoy), cabanas, u);
  const porVenir = reservas.filter((r) =>
    r.estado === 'confirmada'
    && typeof r.checkIn === 'string'
    && r.checkIn >= hoy);
  if (!porVenir.length) return { creadas: 0, actualizadas: 0, borradas: 0 };
  return RCore.sincronizarLimpiezas(porVenir, cabanas, u, reservas);
};

/**
 * Materializa, para una lista de reservas, la limpieza de entrada:
 *   · limp-<id>      LIMPIEZA de entrada  (se hace ANTES del check-in;
 *                    lleva la tarifa → el honorario sale al cerrar el ciclo)
 * Se crea apenas la reserva está confirmada, aunque falten meses; las que
 * están lejos quedan latentes y no se muestran (Core.limpiezaLatente).
 * El CONTROL de salida (checkout-<id>) no nace acá: lo crea "terminar la
 * limpieza" en el motor: Core._cerrarCiclo, actividades-core.js (core-2),
 * así que lo cumple también Tiempos.
 * Idempotente (IDs deterministas + merge). Anular borra lo no hecho.
 * Mantiene el nombre sincronizarLimpiezas por compatibilidad de llamadas.
 */
// `todas` son TODAS las reservas: sin ellas no se sabe si una continúa a otra.
RCore.sincronizarLimpiezas = async (reservas, cabanas, u, todas = reservas) => {
  await asegurarProyecto(u);
  const hoy = hoyISO();
  let creadas = 0, actualizadas = 0, borradas = 0;

  const upsert = async (id, gestionados, nuevos) => {
    const ref = doc(db, 'actividades', id);
    const s = await getDoc(ref);
    if (s.exists()) {
      await setDoc(ref, gestionados, { merge: true });
      actualizadas++;
    } else {
      await setDoc(ref, Object.assign({}, gestionados, nuevos));
      creadas++;
    }
  };

  for (const r of reservas) {
    await espejarDisponibilidad(r, todas);
    const cab = nomCab(cabanas, r.cabanaId);
    const okFechas = typeof r.checkIn === 'string' && typeof r.checkOut === 'string';

    if (r.estado === 'confirmada' && okFechas) {
      // ── LIMPIEZA DE ENTRADA (se prepara antes del check-in) ──
      // Nace apenas la reserva se confirma, aunque falten meses. Antes nacía
      // recién dentro de la ventana de siete días, y como no hay servidor,
      // eso dependía de que alguien abriera la app en esos siete días: si
      // nadie entraba, la limpieza no se creaba, y una vez pasado el check-in
      // ya no se creaba nunca más (la condición pedía checkIn >= hoy). El
      // huésped llegaba a una cabaña que el sistema nunca mandó a preparar,
      // y no quedaba rastro de la falta.
      //
      // Para que crearlas temprano no llene las listas, la que todavía está
      // lejos queda LATENTE: existe, pero las vistas la esconden hasta que
      // faltan Core.HORIZONTE_LIMPIEZA días (ver actividades-core.js).
      // Lleva la tarifa, pero el honorario recién se genera al cerrar el
      // ciclo, así que adelantar la creación no mueve ningún saldo.
      // El CONTROL DE SALIDA ya NO nace acá: lo crea "terminar la limpieza"
      // como hijo de esta actividad (ver actividades.html).
      // Si continúa a la anterior (la misma gente), no hay limpieza de entrada.
      if (r.checkIn >= hoy && !anteriorDe(r, todas)) {
        await upsert('limp-' + r.id,
          {
            titulo: 'Limpieza ' + cab + ' · entrada ' + r.checkIn,
            detalle: ('Preparar para ' + (r.clienteNombre || '')).trim(),
            cabanaId: r.cabanaId, reservaId: r.id,
            fase: 'entrada',
            monto: tarifaLimpieza(cabanas, r.cabanaId),
            fechaInicio: restarDias(r.checkIn, 1),
            fechaVencimiento: r.checkIn,
            actualizadoEn: serverTimestamp()
          },
          baseActividad(u, {}));
      }
    } else if (r.estado === 'anulada') {
      // Solo se borra lo que NO se hizo. Si el check-out ya existe (la
      // limpieza se terminó, alguien estuvo en la cabaña), la anulación no
      // lo toca: el control de salida hay que hacerlo igual.
      const sl = await getDoc(doc(db, 'actividades', 'limp-' + r.id));
      if (sl.exists() && !sl.data().hecho) { await deleteDoc(doc(db, 'actividades', 'limp-' + r.id)); borradas++; }
    }
  }
  await RCore.sincronizarRecambios(reservas, cabanas, u);
  await RCore.sincronizarContinuidad(todas, cabanas, u);
  return { creadas, actualizadas, borradas };
};

/**
 * El recambio de ropa blanca durante la estadía (recambio-1, 23-dic-2026): un
 * recordatorio cada tantos días, que queda pendiente hasta que alguien contesta.
 * La cuenta es de recambio-core.js. Nunca hace fracasar la reserva.
 */
RCore.sincronizarRecambios = async (reservas, cabanas, u) => {
  if (!reservas.length) return;
  try {
    const s = await getDocs(query(collection(db, 'actividades'), where('alcance', '==', 'equipo'), where('fase', '==', 'recambio')));
    const p = planRecambios(reservas, s.docs.map((d) => ({ id: d.id, ...d.data() })), cabanas, (id) => nomCab(cabanas, id), hoyISO());
    if (p.crear.length) await asegurarProyecto(u);
    for (const x of p.crear) await setDoc(doc(db, 'actividades', x.id), baseActividad(u, { ...x.datos, actualizadoEn: serverTimestamp() }));
    for (const x of p.corregir) await setDoc(doc(db, 'actividades', x.id), { ...x.datos, actualizadoEn: serverTimestamp() }, { merge: true });
    // Borrar es de quien la creó o de un administrador: si no se puede, lo hace la ronda.
    for (const id of p.borrar) await deleteDoc(doc(db, 'actividades', id)).catch((e) => console.warn('recambio', id, e));
  } catch (e) { console.warn('recambios:', e); }
};

/**
 * Continuidad (continuidad-1, 26-dic-2026): cuando la misma gente sigue en el
 * mismo alojamiento con otra reserva, entre una y otra no hay control de salida
 * ni limpieza. La cuenta es de continuidad-core.js. Se leen sólo las tareas
 * abiertas; antes de crear una se mira que no exista ya hecha.
 */
RCore.sincronizarContinuidad = async (todas, cabanas, u) => {
  try {
    const s = await getDocs(query(collection(db, 'actividades'), where('alcance', '==', 'equipo'), where('hecho', '==', false), where('fase', 'in', ['entrada', 'salida', 'interno'])));
    const p = planContinuidad(todas, s.docs.map((d) => ({ id: d.id, ...d.data() })), (id) => nomCab(cabanas, id), hoyISO());
    for (const x of p.crear) {
      const ref = doc(db, 'actividades', x.id);
      if (!(await getDoc(ref)).exists()) { await asegurarProyecto(u); await setDoc(ref, baseActividad(u, { ...x.datos, actualizadoEn: serverTimestamp() })); }
    }
    for (const x of p.corregir) await setDoc(doc(db, 'actividades', x.id), { ...x.datos, actualizadoEn: serverTimestamp() }, { merge: true });
    // Borrar es de quien la creó o de un administrador: si no se puede, lo hace la ronda.
    for (const id of p.borrar) await deleteDoc(doc(db, 'actividades', id)).catch((e) => console.warn('continuidad', id, e));
  } catch (e) { console.warn('continuidad:', e); }
};
