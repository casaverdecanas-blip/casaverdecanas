// detalle-vista.js — La flechita que despliega el detalle AHÍ MISMO, debajo del renglón. Sello: detalle-vista-3 (26-dic-2026): «Me encargo yo» en toda actividad.
// Es la misma en todas las listas de Casa Verde (y la misma idea que en Timón, PROTOCOLO-INTERFAZ § 16): una abierta por vez, adentro lo que se
// sabe del ítem (detalle-core.js) y el lugar para escribir lo que falte. Una lista la usa así:
//   const D = detallador({ actividades: () => acts, … });   D.flecha(clave, titulo)   D.pliegue(clave)   D.enganchar(contenedor, repintar)
// La clave dice qué es: `a:<id>` una actividad, `c:<id>|<texto>` una cosa para comprar, `r:<id>` una reserva. Lo demás (un pago, un pedido, una
// cosa del inventario…) lo trae la pantalla en `otros`: { p: (id) => ({ texto, rotulo, guardar, datos, html, acciones, enlace }) }, y su clave es `p:<id>`:
//   texto + guardar: lo escrito y quién lo guarda (sin `guardar` sólo se lee; `tope`: el largo que admite su regla) · datos: [{ k, v }] de detalle-core.js · html, acciones, enlace: ya escapados.
// La fila lleva `data-con-detalle` y `D.pliegue(clave)` al final. Una tarjeta que ya se abría al tocarla usa sólo `flechaSola`.

import { db, doc, getDoc } from './firebase-init.js';
import { CV2 } from './nucleo.js';
import { Core } from './actividades-core.js';
import { meEncargo } from './hoy-core.js';
import { datosDe, datosDeCompra, datosDeReserva, notaDeCompra, textoDe } from './detalle-core.js';

const esc = (x) => CV2.esc(x);
/** Un texto escrito por alguien: los renglones se respetan y las direcciones se tocan. */
const conEnlaces = (t) => String(t).split(/(https?:\/\/[^\s<>"]+)/).map((p, i) => (i % 2 ? '<a href="' + esc(p) + '" target="_blank" rel="noopener">' + esc(p.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)) + '</a>' : esc(p))).join('');

const flechaIco = '<span class="material-icons" aria-hidden="true">expand_more</span>';
const rotuloDe = (abierta, titulo) => ' aria-expanded="' + !!abierta + '" aria-label="' + (abierta ? 'Cerrar' : 'Ver') + ' el detalle: ' + esc(titulo) + '"';
/** La misma flechita para una tarjeta que ya se despliega al tocarla: el toque lo atiende la tarjeta. */
export const flechaSola = (abierta, titulo) => '<button type="button" class="cv-flecha"' + rotuloDe(abierta, titulo) + '>' + flechaIco + '</button>';

/** «Me encargo yo» / «Ya no me encargo»: cada uno se anota a sí mismo; hacerla o contestarla sigue abierto a todos. Lo atiende este módulo en
 *  cualquier pantalla que lo dibuje (un solo escucha para la página). */
export const botonEncargarse = (it) => (!it || it.hecho || it.eliminado || it.alcance === 'personal' || !CV2.usuario ? '' : '<button type="button" class="btn" data-encargarse="' + esc(it.id) + '" data-si="' + (meEncargo(it, CV2.usuario.uid) ? '' : '1') + '">' + (meEncargo(it, CV2.usuario.uid) ? 'Ya no me encargo' : 'Me encargo yo') + '</button>');
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-encargarse]'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); b.disabled = true;
  try { await Core.encargarse(b.dataset.encargarse, CV2.usuario, !!b.dataset.si); CV2.toast(b.dataset.si ? 'Te encargás vos. El equipo lo ve.' : 'Quedó libre.', 'success'); }
  catch (x) { CV2.toast('No se pudo guardar: ' + (x.message || x), 'error'); }
  b.disabled = false;
}, true);

export function detallador({ actividades = () => [], reservas: listaReservas = () => [], otros = {}, enlaceReserva = null, cabanas = () => ({}), nombres = () => ({}), hoy = () => CV2.hoyISO(), abrirCon = null }) {
  let abierta = '', editando = false, repintarLista = null, enEspera = null;
  const reservas = {}, casas = {}, borrador = {};
  const tipoDe = (k) => String(k).slice(0, String(k).indexOf(':'));
  const parte = (k) => { const t = tipoDe(k), [id, ...x] = String(k).slice(t.length + 1).split('|'); return { compra: t === 'c', id, txt: x.join('|') }; };
  const propio = (k) => { const t = tipoDe(k); return otros[t] ? otros[t](String(k).slice(t.length + 1)) : null; };
  const opciones = () => ({ porId: Object.fromEntries(actividades().map((a) => [a.id, a])), cabanas: { ...casas, ...cabanas() }, nombres: nombres(), hoy: hoy() });

  const flecha = (k, titulo) => '<button type="button" class="cv-flecha" data-desplegar="' + esc(k) + '"' + rotuloDe(abierta === k, titulo) + '>' + flechaIco + '</button>';

  /** La reserva de una limpieza, con el nombre de su cabaña: se lee al abrir la flechita, una vez. */
  async function traerReserva(id) {
    try {
      const s = await getDoc(doc(db, 'reservas', id)), r = s.exists() ? s.data() : null, c = r && r.cabanaId;
      if (c && !opciones().cabanas[c]) { const k = await getDoc(doc(db, 'cabanas', c)).catch(() => null); if (k && k.exists()) casas[c] = k.data(); }
      reservas[id] = r; refrescar();
    } catch { /* sin permiso o sin señal: el resto del detalle igual sirve */ }
  }
  const renglones = (l) => (l || []).filter((d) => d && d.v).map((d) => '<p><span>' + esc(d.k) + '</span> ' + conEnlaces(d.v) + '</p>').join('');
  /** Lo escrito (o el cuadro para escribirlo): { arriba, abajo }. Si ya había texto y se corrige, el cuadro queda donde estaba el texto. */
  function escrito(k, texto, puede, rotulo, tope = 2000) {
    if (texto && !(editando && puede)) return { arriba: '<div class="cv-pliegue-texto">' + conEnlaces(texto) + '</div>' + (puede ? '<button type="button" class="btn" data-pliegue-editar>Cambiar el texto</button>' : ''), abajo: '' };
    const caja = puede ? '<label>' + esc(rotulo) + '<textarea rows="3" maxlength="' + tope + '" data-pliegue-texto placeholder="Escribí lo que haga falta saber">' + esc(borrador[k] ?? texto) + '</textarea></label><button type="button" class="btn" data-pliegue-guardar>Guardar</button>' : '';
    return texto ? { arriba: caja, abajo: '' } : { arriba: '', abajo: caja };
  }
  function adentroReserva(id) {
    const r = listaReservas().find((x) => x.id === id) || reservas[id];
    if (!r) { if (!(id in reservas)) { reservas[id] = null; traerReserva(id); } }
    return renglones(datosDeReserva(r, opciones())) + (enlaceReserva ? enlaceReserva(id) : '<a href="' + esc(CV2.hrefDe('reserva', id, { volver: true })) + '">Abrir la reserva</a>');
  }
  function adentroPropio(k) {
    const x = propio(k); if (!x) return '<p>Ya no está en la lista.</p>';
    const e = escrito(k, String(x.texto || '').trim(), !!x.guardar, x.rotulo || 'Nota', x.tope);
    return (e.arriba + renglones(x.datos) + (x.html || '') + e.abajo + (x.acciones ? '<div class="cv-pliegue-acc">' + x.acciones + '</div>' : '') + (x.enlace || '')) || '<p>No hay nada más anotado.</p>';
  }
  function adentro(k) {
    if (tipoDe(k) === 'r') return adentroReserva(parte(k).id);
    if (otros[tipoDe(k)]) return adentroPropio(k);
    const { compra, id, txt } = parte(k), o = opciones(), it = o.porId[id];
    if (!it) return '<p>Ya no está en la lista.</p>';
    const texto = compra ? notaDeCompra(it, txt) : textoDe(it), puede = compra || !it.esCompra;
    const e = escrito(k, texto, puede, compra ? 'Para que se entienda (marca, medida, para qué es)' : 'Detalle');
    let h = e.arriba;
    const datos = compra ? datosDeCompra(it, txt, Core.itemsDeCompra(it), o) : datosDe(it, o);
    if (!compra && it.esCompra) h += '<ul>' + Core.itemsDeCompra(it).map((x) => '<li>' + esc(x) + (notaDeCompra(it, x) ? ' · ' + esc(notaDeCompra(it, x)) : '') + '</li>').join('') + '</ul>';
    if (it.reservaId && !compra) {
      if (!(it.reservaId in reservas)) { reservas[it.reservaId] = null; traerReserva(it.reservaId); }
      if (reservas[it.reservaId]) datos.unshift(...datosDeReserva(reservas[it.reservaId], o));
    }
    return h + renglones(datos) + (compra ? '' : botonEncargarse(it)) + e.abajo + (abrirCon ? abrirCon(id) : '<a href="' + esc(CV2.hrefDe('actividad', id, { volver: true })) + '">Abrir la actividad</a>');
  }
  const pliegue = (k) => (abierta === k ? '<div class="cv-pliegue" data-pliegue="' + esc(k) + '">' + adentro(k) + '</div>' : '');
  const escribiendo = () => !!document.activeElement?.closest?.('.cv-pliegue textarea');
  /** `if (D.espera(render)) return;` al empezar a dibujar: no se le borra a quien está escribiendo; se dibuja al salir del cuadro. */
  const espera = (dibujar) => { if (!escribiendo()) return false; enEspera = dibujar; return true; };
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
      if (otros[tipoDe(k)]) await propio(k).guardar(v);
      else if (compra) await Core.anotarCompra(id, txt, v); else await Core.anotarDetalle(id, v);
      const it = actividades().find((a) => a.id === id);   // la pantalla que no escucha la base se entera igual
      if (it) { if (compra) it.notasCompra = { ...(it.notasCompra || {}), [txt]: v }; else it.detalle = v; }
      delete borrador[k]; editando = false; CV2.toast('Guardado.', 'success');
    } catch (e) { CV2.toast('No se pudo guardar: ' + (e.message || e), 'error'); }
    if (repintarLista) repintarLista(); else refrescar();
  }
  /** `repintar`: la función que redibuja la lista entera; sin ella (una lista que se dibuja una sola vez) se despliega en el lugar. */
  function enganchar(cont, repintar = null) {
    repintarLista = repintar;
    // En captura: la flechita no le pasa el toque a la fila que la contiene (que quizá abre otra cosa).
    cont.addEventListener('click', (e) => { const b = e.target.closest('[data-desplegar]'); if (b) { e.preventDefault(); e.stopPropagation(); alternar(b); } }, true);
    cont.addEventListener('focusout', () => setTimeout(() => { if (enEspera && !escribiendo()) { const f = enEspera; enEspera = null; f(); } }, 250));
    cont.addEventListener('click', (e) => {
      const p = e.target.closest('.cv-pliegue');
      if (!p) return;
      if (e.target.closest('[data-pliegue-editar]')) { editando = true; p.innerHTML = adentro(p.dataset.pliegue); p.querySelector('textarea')?.focus(); }
      else if (e.target.closest('[data-pliegue-guardar]')) guardar(p);
    });
    cont.addEventListener('input', (e) => { if (e.target.matches('[data-pliegue-texto]')) borrador[e.target.closest('.cv-pliegue').dataset.pliegue] = e.target.value; });
  }
  return { flecha, pliegue, enganchar, escribiendo, espera, refrescar };
}
