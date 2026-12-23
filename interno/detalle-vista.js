// detalle-vista.js — La flechita que despliega el detalle AHÍ MISMO, debajo del renglón. Sello: detalle-vista-1 (23-dic-2026).
// Es la misma en todas las listas de Casa Verde (y la misma idea que en Timón, PROTOCOLO-INTERFAZ § 16): una abierta por vez, adentro lo que se
// sabe del ítem (detalle-core.js) y el lugar para escribir lo que falte. Una lista la usa así:
//   const D = detallador({ actividades: () => acts, … });   D.flecha(clave, titulo)   D.pliegue(clave)   D.enganchar(contenedor, repintar)
// La clave dice qué es: `a:<id>` una actividad, `c:<id>|<texto>` una cosa para comprar.

import { db, doc, getDoc } from './firebase-init.js';
import { CV2 } from './nucleo.js';
import { Core } from './actividades-core.js';
import { datosDe, datosDeCompra, datosDeReserva, notaDeCompra, textoDe } from './detalle-core.js';

const esc = (x) => CV2.esc(x);
/** Un texto escrito por alguien: los renglones se respetan y las direcciones se tocan. */
const conEnlaces = (t) => String(t).split(/(https?:\/\/[^\s<>"]+)/).map((p, i) => (i % 2 ? '<a href="' + esc(p) + '" target="_blank" rel="noopener">' + esc(p.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)) + '</a>' : esc(p))).join('');

export function detallador({ actividades, cabanas = () => ({}), nombres = () => ({}), hoy = () => CV2.hoyISO(), abrirCon = null }) {
  let abierta = '', editando = false, repintarLista = null;
  const reservas = {}, casas = {}, borrador = {};
  const parte = (k) => { const [id, ...t] = String(k).slice(2).split('|'); return { compra: k.startsWith('c:'), id, txt: t.join('|') }; };
  const opciones = () => ({ porId: Object.fromEntries(actividades().map((a) => [a.id, a])), cabanas: { ...casas, ...cabanas() }, nombres: nombres(), hoy: hoy() });
  const flechaIco = '<span class="material-icons" aria-hidden="true">expand_more</span>';

  const flecha = (k, titulo) => `<button type="button" class="cv-flecha" data-desplegar="${esc(k)}" aria-expanded="${abierta === k}" aria-label="${abierta === k ? 'Cerrar' : 'Ver'} el detalle: ${esc(titulo)}">${flechaIco}</button>`;

  /** La reserva de una limpieza, con el nombre de su cabaña: se lee al abrir la flechita, una vez. */
  async function traerReserva(id) {
    try {
      const s = await getDoc(doc(db, 'reservas', id)), r = s.exists() ? s.data() : null, c = r && r.cabanaId;
      if (c && !opciones().cabanas[c]) { const k = await getDoc(doc(db, 'cabanas', c)).catch(() => null); if (k && k.exists()) casas[c] = k.data(); }
      reservas[id] = r; refrescar();
    } catch { /* sin permiso o sin señal: el resto del detalle igual sirve */ }
  }
  function adentro(k) {
    const { compra, id, txt } = parte(k), o = opciones(), it = o.porId[id];
    if (!it) return '<p>Ya no está en la lista.</p>';
    const texto = compra ? notaDeCompra(it, txt) : textoDe(it), puede = compra || !it.esCompra;
    let h = '', caja = '';
    if (texto && !editando) h += '<div class="cv-pliegue-texto">' + conEnlaces(texto) + '</div><button type="button" class="btn" data-pliegue-editar>Cambiar el texto</button>';
    else if (puede) caja += '<label>' + (compra ? 'Para que se entienda (marca, medida, para qué es)' : 'Detalle') + '<textarea rows="3" maxlength="2000" data-pliegue-texto placeholder="Escribí lo que haga falta saber">' + esc(borrador[k] ?? texto) + '</textarea></label><button type="button" class="btn" data-pliegue-guardar>Guardar</button>';
    if (texto) { h += caja; caja = ''; }   // corrigiendo lo que ya estaba: el cuadro queda donde estaba el texto
    const datos = compra ? datosDeCompra(it, txt, Core.itemsDeCompra(it), o) : datosDe(it, o);
    if (!compra && it.esCompra) h += '<ul>' + Core.itemsDeCompra(it).map((x) => '<li>' + esc(x) + (notaDeCompra(it, x) ? ' · ' + esc(notaDeCompra(it, x)) : '') + '</li>').join('') + '</ul>';
    if (it.reservaId && !compra) {
      if (!(it.reservaId in reservas)) { reservas[it.reservaId] = null; traerReserva(it.reservaId); }
      if (reservas[it.reservaId]) datos.unshift(...datosDeReserva(reservas[it.reservaId], o));
    }
    h += datos.map((d) => '<p><span>' + esc(d.k) + '</span> ' + esc(d.v) + '</p>').join('');
    return h + caja + (abrirCon ? abrirCon(id) : '<a href="' + esc(CV2.hrefDe('actividad', id, { volver: true })) + '">Abrir la actividad</a>');
  }
  const pliegue = (k) => (abierta === k ? '<div class="cv-pliegue" data-pliegue="' + esc(k) + '">' + adentro(k) + '</div>' : '');
  const escribiendo = () => !!document.activeElement?.closest?.('.cv-pliegue textarea');
  function refrescar() { const p = document.querySelector('.cv-pliegue[data-pliegue]'); if (p && !escribiendo()) p.innerHTML = adentro(p.dataset.pliegue); }

  function alternar(b) {
    const k = b.dataset.desplegar, raiz = b.closest('[data-con-detalle]');
    abierta = abierta === k ? '' : k; editando = false;
    if (repintarLista) { repintarLista(); document.querySelector('[data-desplegar="' + CSS.escape(k) + '"]')?.focus({ preventScroll: true }); return; }
    document.querySelectorAll('.cv-pliegue[data-pliegue]').forEach((p) => p.remove());
    document.querySelectorAll('[data-desplegar]').forEach((x) => x.setAttribute('aria-expanded', String(x === b && !!abierta)));
    if (abierta && raiz) raiz.insertAdjacentHTML('beforeend', pliegue(k));
  }
  async function guardar(p) {
    const k = p.dataset.pliegue, { compra, id, txt } = parte(k), t = p.querySelector('[data-pliegue-texto]'), v = t.value.trim();
    t.blur();
    try {
      if (compra) await Core.anotarCompra(id, txt, v); else await Core.anotarDetalle(id, v);
      const it = actividades().find((a) => a.id === id);   // la pantalla que no escucha la base se entera igual
      if (it) { if (compra) it.notasCompra = { ...(it.notasCompra || {}), [txt]: v }; else it.detalle = v; }
      delete borrador[k]; editando = false; CV2.toast('Guardado.', 'success');
    } catch (e) { CV2.toast('No se pudo guardar: ' + (e.message || e), 'error'); }
    if (repintarLista) repintarLista(); else refrescar();
  }
  /** `repintar`: la función que redibuja la lista entera; sin ella (una lista que se dibuja una sola vez) se despliega en el lugar. */
  function enganchar(cont, repintar = null) {
    repintarLista = repintar;
    cont.addEventListener('click', (e) => {
      const b = e.target.closest('[data-desplegar]'), p = e.target.closest('.cv-pliegue');
      if (b) { e.preventDefault(); e.stopPropagation(); return alternar(b); }
      if (!p) return;
      if (e.target.closest('[data-pliegue-editar]')) { editando = true; p.innerHTML = adentro(p.dataset.pliegue); p.querySelector('textarea')?.focus(); }
      else if (e.target.closest('[data-pliegue-guardar]')) guardar(p);
    });
    cont.addEventListener('input', (e) => { if (e.target.matches('[data-pliegue-texto]')) borrador[e.target.closest('.cv-pliegue').dataset.pliegue] = e.target.value; });
  }
  return { flecha, pliegue, enganchar, escribiendo };
}
