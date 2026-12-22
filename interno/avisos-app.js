// avisos-app.js — baja a la APK (CasaNativa) lo que le toca a esta persona. Sello: recorridos-1 (22-dic-2026).
// Sólo hace algo dentro de la APK (window.CasaNativa). Lee recorridos/ y pedidos/ (una foto, sin onSnapshot) y:
//   · reemplaza la agenda de avisos fijos del teléfono (CasaNativa.agendar);
//   · avisa UNA vez cada pedido nuevo (CasaNativa.avisar), recordando en localStorage cuáles ya avisó.
// Devuelve cuántos pedidos pendientes tiene la persona (para mostrarlos en el Inicio).
import { db, collection, getDocs } from './firebase-init.js';
import { agendaPara, pendientesMios, porAvisar, avisoDePedido, idNumerico } from './recorridos-core.js';

const CLAVE = 'cv2-pedidos-avisados';

export async function sincronizar(u, hoy) {
  const N = window.CasaNativa;
  const [sr, sp] = await Promise.all([getDocs(collection(db, 'recorridos')), getDocs(collection(db, 'pedidos'))]);
  const pedidos = sp.docs.map((d) => ({ id: d.id, ...d.data() }));
  const pendientes = pendientesMios(pedidos, u.uid, hoy);
  if (!N) return { pendientes, enApp: false };
  try {
    N.agendar(JSON.stringify(agendaPara(sr.docs.map((d) => ({ id: d.id, ...d.data() })), u.uid)));
    let avisados = new Set();
    try { avisados = new Set(JSON.parse(localStorage.getItem(CLAVE) || '[]')); } catch (e) { /* sin memoria: se avisa de nuevo */ }
    const nuevos = porAvisar(pedidos, u.uid, hoy, avisados);
    if (nuevos.length && N.permiso && N.permiso()) {
      for (const p of nuevos.slice(0, 5)) { const a = avisoDePedido(p); N.avisar(idNumerico(p.id), a.titulo, a.texto, a.ruta); }
    }
    nuevos.forEach((p) => avisados.add(p.id));
    try { localStorage.setItem(CLAVE, JSON.stringify([...avisados].slice(-200))); } catch (e) { /* ok */ }
  } catch (e) { console.warn('avisos-app', e); }
  return { pendientes, enApp: true };
}
