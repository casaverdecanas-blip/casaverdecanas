// avisos-app.js — lo que espera a esta persona, para el Inicio y Tareas de hoy. Sello: avisos-app-5 (29-dic-2026).
// Mauro, 29-dic-2026: «para quienes no la tienen [Timón], como por ejemplo Esteban, pueda tenerse una visualización de los mensajes pero sin
// lanzar alertas, solamente visualizar en la página». Desde acá, en el teléfono avisa SÓLO Timón: esta app no programa alarmas (hasta avisos-app-4
// dejaba las de las 9:00, las 18:00, los recorridos y los pedidos a quien no tenía Timón) y borra las que hayan quedado.
import { db, collection, getDocs } from './firebase-init.js';
import { sinResponder } from './hoy-core.js';
import { pendientesMios } from './recorridos-core.js';

/** Dentro de la APK, saca las alarmas que haya dejado una versión anterior. Lo llama `verificarAuth` en toda pantalla. */
export function callar() {
  const N = window.CasaNativa;
  if (N && N.agendar) N.agendar('[]');
}

/** Los pedidos para esta persona y las tareas de hoy que nadie contestó. Sólo lee. */
export async function esperan(u, hoy, actividades = []) {
  const sp = await getDocs(collection(db, 'pedidos')).catch((e) => { console.warn('pedidos', e); return { docs: [] }; });
  return { pendientes: pendientesMios(sp.docs.map((d) => ({ id: d.id, ...d.data() })), u.uid, hoy), sinResponder: sinResponder(actividades, u.uid, hoy) };
}
