// ═══════════════════════════════════════════════════════════════
//  para-timon.js — lo que Timón muestra de Casa Verde sin copiarlo: el MEI y las pantallas de cada persona.
//  Sello: para-timon-1 (26-dic-2026). Lo ofrece conector-1.js (grupos `Mei` y `Paginas`); acá no se escribe nada.
//
//  Mauro, 26-dic-2026, para el Timón de Esteban: «un accesorio que se vincula con Casa Verde, que es la del MEI, que es lo que él visualiza
//  del MEI. Pero hay que hacer más fluida la interconectividad y más completa entre Timón y Casa Verde».
//
//  La cuenta del MEI es la de mei-core.js, la misma que la de mei.html. El menú es CV2.NAV: una pantalla nueva aparece en Timón sola.
// ═══════════════════════════════════════════════════════════════
import { leerAnio, leerDeposito, resumen } from './mei-core.js';
export { NIVELES, ORIGENES } from './mei-core.js';

const tiene = (perfil, lista) => (perfil || {}).rol === 'admin' || lista.some((p) => ((perfil || {}).permisos || {})[p] === true);

/** ¿Esta persona ve el MEI? La misma cuenta que puedeMei() de firestore.rules, que es la que manda. */
export const puede = (perfil) => tiene(perfil, ['mei', 'finanzas']);

/** Escucha el año y sus depósitos. `cb({ cfg, depositos, r })` cada vez que cambia algo; `mal(e)` si la regla no deja. Devuelve cómo dejar de escuchar. */
export function escuchar(mod, anio, hoy, cb, mal = () => {}) {
  const { db, doc, collection, query, where, onSnapshot } = mod;
  let cfg = null, deps = null;
  const avisar = () => { if (cfg && deps) cb({ cfg, depositos: deps, r: resumen(cfg, deps, hoy) }); };
  const a = onSnapshot(doc(db, 'mei', String(anio)), (s) => { cfg = leerAnio(s.exists() ? s.data() : null, Number(anio)); avisar(); }, mal);
  const b = onSnapshot(query(collection(db, 'mei_depositos'), where('fecha', '>=', `${anio}-01-01`), where('fecha', '<=', `${anio}-12-31`)),
    (s) => { deps = s.docs.map((d) => leerDeposito(d.data(), d.id)).filter(Boolean); avisar(); }, mal);
  return () => { a(); b(); };
}

/* Lo que Timón ya trae en sus propias pantallas, o que es de la app de Casa Verde misma, no se ofrece otra vez. */
const DE_TIMON = ['inicio', 'agenda', 'hoy', 'mei', 'avisos'];
// Editar las tareas cuelga de «Tareas de hoy», que en Timón no se ofrece: por eso va igual.
/** Las pantallas del panel que le tocan a esta persona, por sección: [{ nombre, paginas: [{ id, nombre, href }] }]. */
export function para(CV2, perfil) {
  const ve = (it) => (it.soloAdmin ? (perfil || {}).rol === 'admin' : !it.permiso || tiene(perfil, [].concat(it.permiso)));
  const suyas = CV2.NAV.filter((it) => ve(it) && (!it.dentroDe || it.id === 'actividades') && !DE_TIMON.includes(it.id));
  return [{ id: 'directo', label: 'En Casa Verde' }, ...CV2.GRUPOS].map((g) => ({ nombre: g.label,
    paginas: suyas.filter((it) => it.grupo === g.id).map((it) => ({ id: it.id, nombre: it.label, href: it.href.replace(/^\.\//, '') })) })).filter((g) => g.paginas.length);
}
