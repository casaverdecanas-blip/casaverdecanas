// textos-editables-1 (22-dic-2026): las páginas de texto fijo (cómo llegar, cada alojamiento; recomendaciones tiene lo suyo) también se
// corrigen desde el editor del panel. Lo corregido vive en config/sitio (textos.es.tx_<página>_<huella del original>) y
// reemplaza al original; vaciarlo lo devuelve. Si el original cambia en el HTML, la corrección vieja deja de aplicar.
// Lo que viene de la base (fotos, descripción, precios, recomendados) no se toca acá: tiene su pantalla en el panel.
import { cargarFirebase, db, doc, getDoc } from './interno/firebase-init.js';

const EDITAR = new URLSearchParams(location.search).get('edit') === '1';
const pagina = (location.pathname.split('/').pop() || 'index').replace('.html', '').replace(/[^A-Za-z0-9]/g, '_');
const huella = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
const FUERA = 'script,style,video,iframe,.material-icons,#datos,#amen,#airbnb,#vivo,#desc,#precio-nota,#slider,#lista,#filtros,[data-vivo]';

// Se anotan los textos ANTES de que nada los pinte: la clave sale del original.
const trozos = [];
const paseo = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (paseo.nextNode()) {
  const n = paseo.currentNode, limpio = n.nodeValue.replace(/\s+/g, ' ').trim();
  if (limpio.length < 2 || !/\p{L}/u.test(limpio) || n.parentElement.closest(FUERA)) continue;
  trozos.push({ n, original: limpio, k: 'tx_' + pagina + '_' + huella(limpio), antes: /^\s/.test(n.nodeValue) ? ' ' : '', despues: /\s$/.test(n.nodeValue) ? ' ' : '' });
}
if (EDITAR) {
  document.documentElement.classList.add('cv-ed');
  const css = document.createElement('style');
  css.textContent = '.cv-ed [data-edit]{outline:1px dashed rgba(184,109,76,.6);outline-offset:2px;border-radius:3px;cursor:text}'
    + '.cv-ed .slider{aspect-ratio:auto;display:grid;grid-template-columns:repeat(2,1fr);gap:5px;padding:5px}.cv-ed .slider img{display:block;aspect-ratio:4/3;height:auto;border-radius:8px;cursor:pointer}'
    + '.cv-ed [data-edit-add]{aspect-ratio:4/3;border:2px dashed #b86d4c;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#b86d4c;font-weight:600;cursor:pointer}'
    + '.cv-ed [data-edit].cv-tocado{outline:2px solid #b86d4c;background:#fdf2d9;color:#223327}';
  document.head.appendChild(css);
  for (const x of trozos) {
    const s = document.createElement('span'); s.textContent = x.n.nodeValue.trim();
    x.n.replaceWith(x.antes, s, x.despues); x.el = s;
  }
}

async function pintar() {
  let textos = {};
  try { const c = await getDoc(doc(db, 'config', 'sitio')); textos = (c.exists() && c.data().textos && c.data().textos.es) || {}; }
  catch (e) { console.warn('textos', e && e.message); }
  for (const x of trozos) {
    const v = textos[x.k];
    if (x.el) {
      x.el.textContent = v || x.original;
      x.el.setAttribute('data-edit', 'config/sitio:textos.es.' + x.k);
    } else if (v) x.n.nodeValue = x.antes + v + x.despues;
  }
  if (EDITAR) document.dispatchEvent(new CustomEvent('cv:pintado'));
}
if (EDITAR) window.CVSITIO = Object.assign(window.CVSITIO || {}, { lang: 'es', setLang() {}, recargar: pintar });
try { await cargarFirebase(); await pintar(); } catch (e) { console.warn('textos', e && e.message); }
