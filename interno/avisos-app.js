// avisos-app.js — baja a la APK (CasaNativa) lo que le toca a esta persona. Sello: avisos-app-4 (27-dic-2026: se calla en CUALQUIER pantalla, no sólo en el Inicio) · avisos-app-3 (23-dic-2026: con Timón, avisa Timón y esta app se calla) · avisos-app-2 (23-dic-2026: las tareas del día, a la mañana y a la tarde, hoy-core.js). recorridos-1 (22-dic-2026).
// Sólo hace algo dentro de la APK (window.CasaNativa). Lee recorridos/ y pedidos/ (una foto, sin onSnapshot) y:
//   · reemplaza la agenda de avisos fijos del teléfono (CasaNativa.agendar);
//   · avisa UNA vez cada pedido nuevo (CasaNativa.avisar), recordando en localStorage cuáles ya avisó.
// Devuelve cuántos pedidos pendientes tiene la persona (para mostrarlos en el Inicio).
import { db, collection, getDocs, doc, getDoc } from './firebase-init.js';
import { agendaDelDia, sinResponder } from './hoy-core.js';
import { avisaTimon } from './pendientes.js';
import { agendaPara, MAX_AGENDA, pendientesMios, porAvisar, avisoDePedido, idNumerico } from './recorridos-core.js';

const CLAVE = 'cv2-pedidos-avisados';

/** Mauro, 23-dic-2026: «para los que tenemos Timón, la aplicación de Casa Verde es un accesorio, no se tienen que superponer las notificaciones».
    Si avisa Timón, borra las alarmas que esta app dejó en el teléfono y dice true. Lo llama `verificarAuth` en toda pantalla (avisos-app-4): antes
    se borraban sólo al abrir el Inicio o Tareas de hoy, y mientras tanto sonaban las dos (Mauro, 27-dic: «están llegando dobles»). */
export async function callarSiTimon(uid, hoy) {
  const N = window.CasaNativa;
  if (!N || !N.agendar) return false;
  const eu = await getDoc(doc(db, 'estado_usuario', uid)).catch(() => null);
  if (!(eu && eu.exists() && avisaTimon(eu.data(), hoy))) return false;
  N.agendar('[]');
  return true;
}

export async function sincronizar(u, hoy, actividades = []) {
  const N = window.CasaNativa;
  // Si falta publicar la regla de una de las dos, la otra y las tareas del día andan igual.
  const vacia = { docs: [] }, leer = (c) => getDocs(collection(db, c)).catch((e) => { console.warn(c, e); return vacia; });
  const [sr, sp] = await Promise.all([leer('recorridos'), leer('pedidos')]);
  const pedidos = sp.docs.map((d) => ({ id: d.id, ...d.data() }));
  const pendientes = pendientesMios(pedidos, u.uid, hoy);
  if (!N) return { pendientes, sinResponder: sinResponder(actividades, u.uid, hoy), enApp: false };
  try {
    if (await callarSiTimon(u.uid, hoy)) {
      return { pendientes, sinResponder: sinResponder(actividades, u.uid, hoy), enApp: true, porTimon: true };
    }
    const dia = agendaDelDia(actividades, u.uid, hoy);
    const fijos = agendaPara(sr.docs.map((d) => ({ id: d.id, ...d.data() })), u.uid).slice(0, MAX_AGENDA - dia.length);
    N.agendar(JSON.stringify([...fijos, ...dia]));
    let avisados = new Set();
    try { avisados = new Set(JSON.parse(localStorage.getItem(CLAVE) || '[]')); } catch (e) { /* sin memoria: se avisa de nuevo */ }
    const nuevos = porAvisar(pedidos, u.uid, hoy, avisados);
    if (nuevos.length && N.permiso && N.permiso()) {
      for (const p of nuevos.slice(0, 5)) { const a = avisoDePedido(p); N.avisar(idNumerico(p.id), a.titulo, a.texto, a.ruta); }
    }
    nuevos.forEach((p) => avisados.add(p.id));
    try { localStorage.setItem(CLAVE, JSON.stringify([...avisados].slice(-200))); } catch (e) { /* ok */ }
  } catch (e) { console.warn('avisos-app', e); }
  return { pendientes, sinResponder: sinResponder(actividades, u.uid, hoy), enApp: true };
}
