// ═══════════════════════════════════════════════════════════════
//  CASAVERDE 2.0 — conector-1.js
//  Sello: conector-1 (8-nov-2026)
//
//  LA ÚNICA PUERTA DE CASA VERDE PARA OTRAS APPS DEL ECOSISTEMA.
//
//  Mauro, 8-nov-2026 (el plan «Timón»): Tiempos pasa a ser la app de gestión
//  del ecosistema y Casa Verde una app más, independiente. Hasta acá Tiempos
//  importaba tres archivos internos de este sitio (firebase-init.js,
//  actividades-core.js y nucleo.js) y usaba de ellos lo que quisiera: cualquier
//  cambio de adentro le podía romper algo sin que nadie lo viera.
//
//  Ahora importa ESTE archivo y nada más, y lo que puede usar está escrito
//  abajo, en OFRECE. Es un CONTRATO con número:
//    · lo que está en OFRECE no se saca ni cambia de forma mientras exista
//      conector-1.js; el banco netlify/pruebas/conector.mjs lo comprueba
//      contra el código de hoy;
//    · un cambio incompatible es un conector-2.js NUEVO, al lado, y conector-1
//      se borra recién cuando nadie lo pide.
//  Tiempos tiene su propio banco que falla si usa algo que no está acá.
//
//  `mod` (la base: auth, db y las funciones del SDK de Firebase) se entrega
//  entero a propósito: es el SDK, no lógica de Casa Verde, y la regla que
//  manda sobre lo que se lee o escribe es firestore.rules, no este archivo.
// ═══════════════════════════════════════════════════════════════

export const CONTRATO = 'conector-1';

/* Lo que una app de afuera puede usar. Si se agrega un nombre, se agrega
   acá y en el banco; si se quiere sacar uno, es conector-2. */
// 18-nov-2026: itemsDeCompra, compradosDe y tildarCompra (las compras de las
// actividades, para la solapa Compras de Timón). 23-dic: quitarComprados, responderDia y el grupo Dia
// (lo del día, los recorridos, los pedidos y lo que espera a alguien: hoy-core, recorridos-core y pendientes). Se agregaron: sigue siendo conector-1.
// 23-dic, más tarde: anotarCompra, anotarDetalle y el grupo Detalle (qué se cuenta de un ítem en su flechita: detalle-core).
// 26-dic: crear, sePuedeMover, cambiarDia y Dia.vivas (anotar y mover una tarea del equipo desde Timón, y contar las mismas que acá).
// 26-dic, más tarde: los grupos Mei (el control del MEI, para mirarlo) y Paginas (las pantallas de cada persona): para-timon.js.
// 27-dic: Dia.porLugar y Dia.antesDeTiempo (marcar por lugar, y lo que se hizo antes de que tocara); tieneAdentro y enUnaLinea (qué es una carpeta y qué hay que hacer, en un renglón).
// 26-dic, a la noche: Core.encargarse y, en Dia, encargados, meEncargo, textoEncargados y turnoDe (cada uno elige de qué se encarga).
export const OFRECE = Object.freeze({
  Core: Object.freeze(['consultaActividades', 'limpiezaLatente', 'esLimpiezaEntrada',
    'iniciar', 'finalizar', 'tildar', 'itemsDeCompra', 'compradosDe', 'tildarCompra', 'quitarComprados', 'responderDia', 'anotarCompra', 'anotarDetalle',
    'crear', 'sePuedeMover', 'cambiarDia', 'encargarse']),
  CV2: Object.freeze(['subirImagen', 'comprimirImagen', 'NETLIFY']),
  Dia: Object.freeze(['sinResponder', 'respondidas', 'textoRespuesta', 'puedeEsperar', 'HORAS',
    'agendaPara', 'pendientesMios', 'pendientes', 'marcarPedido', 'avisosPorTimon', 'vivas', 'encargados', 'meEncargo', 'textoEncargados', 'turnoDe',
    'porLugar', 'antesDeTiempo', 'tieneAdentro', 'enUnaLinea']),
  Detalle: Object.freeze(['datosDe', 'datosDeCompra', 'datosDeReserva', 'notaDeCompra', 'textoDe', 'fechaDicha']),
  Mei: Object.freeze(['puede', 'escuchar', 'NIVELES', 'ORIGENES']),
  Paginas: Object.freeze(['para'])
});

const solo = (obj, nombres) => {
  const r = {};
  for (const n of nombres) {
    const v = obj[n];
    r[n] = typeof v === 'function' ? v.bind(obj) : v;
  }
  return Object.freeze(r);
};

let promesa = null;

/** Baja Casa Verde y devuelve { contrato, mod, Core, CV2, Dia, Detalle, Mei, Paginas }. CV2 (y con él Paginas) vale null
 *  si el núcleo no bajó (sin fotos ni IA; lo demás anda). Tira si no bajó
 *  la base o el motor. */
export function cargar() {
  if (promesa) return promesa;
  promesa = (async () => {
    const mod = await import('./firebase-init.js');
    await mod.cargarFirebase();
    const { Core } = await import('./actividades-core.js');
    let CV2 = null;
    try { ({ CV2 } = await import('./nucleo.js')); } catch { CV2 = null; }
    const [H, R, P, T, Q] = await Promise.all([import('./hoy-core.js'), import('./recorridos-core.js'), import('./pendientes.js'), import('./detalle-core.js'), import('./para-timon.js')]);
    const Dia = { ...H, ...R, pendientes: (quien, hoy) => P.pendientes({ mod, CV2 }, quien, hoy),
      marcarPedido: (id, uid, estado) => P.marcarPedido(mod, id, uid, estado), avisosPorTimon: (uid, hasta) => P.avisosPorTimon(mod, uid, hasta) };
    return Object.freeze({
      contrato: CONTRATO,
      mod,
      Core: solo(Core, OFRECE.Core),
      CV2: CV2 ? solo(CV2, OFRECE.CV2) : null,
      Dia: solo(Dia, OFRECE.Dia),
      Detalle: solo(T, OFRECE.Detalle),
      Mei: solo({ ...Q, escuchar: (anio, hoy, cb, mal) => Q.escuchar(mod, anio, hoy, cb, mal) }, OFRECE.Mei),
      Paginas: CV2 ? solo({ para: (perfil) => Q.para(CV2, perfil) }, OFRECE.Paginas) : null
    });
  })().catch((e) => { promesa = null; throw e; });
  return promesa;
}
