// alojamiento-2 (22-dic-2026; la -1, 3-dic-2026) — lo que se trae de la base en las páginas de cada alojamiento (alquiler-*.html).
//
// El texto de cada página (título, descripción, h1, la introducción) es FIJO y GENÉRICO a propósito, para que lo lea el buscador
// sin esperar a nadie; lo que cambia con el tiempo —fotos, descripción, capacidad, el precio «desde» de estos días, la nota de
// Airbnb, el WhatsApp— se trae acá de la base pública (`cabanas/{id}`, `config/sitio`), la MISMA que usa la portada. Ningún precio,
// ninguna capacidad y ninguna cantidad de fotos están escritos en el HTML: si la base cambia, la página dice lo nuevo sin tocarla.
//
// Qué alojamiento es: `data-cab` del <body> (c1…c4, el id del documento). Si la base no baja, la página queda con su texto fijo y
// el enlace a la portada, que es lo que hace falta para consultar. Sin sesión: lectura pública por regla, igual que la portada.
import { cargarFirebase, db, doc, getDoc } from './interno/firebase-init.js';
import { T } from './interno/textos-sitio.js';
import { leerTarifa, precioDesde } from './interno/tarifas-core.js';

const EDITAR = new URLSearchParams(location.search).get('edit') === '1';   // adentro del editor del panel: se marca, no se guarda
let C = null;
const t = (k) => (T.es && T.es[k]) || k;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const txt = (o) => (o && (o.es || o.pt || o.en)) || '';

// Lo mismo que hace la portada (index.html): una capacidad ≤ 1 es «nadie la cargó» y no se anuncia.
function capTexto(c) {
  const cap = (c && typeof c.capacidad === 'object') ? c.capacidad : { base: Number(c && c.capacidad) || 0, max: Number(c && c.capacidad) || 0 };
  const base = Number(cap.base) || 0, max = Number(cap.max) || 0, tope = Math.max(base, max);
  if (tope <= 1) return '';
  const piso = base > 0 && base < tope ? base : 0;
  return (piso ? piso + '–' + tope : String(tope)) + ' ' + t('pers');
}

function hoyLocal() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function pintarFotos(fotos, nombre) {
  const s = $('slider');
  if (!s || (!fotos.length && !EDITAR)) return;   // sin fotos cargadas queda la que trae el HTML
  if (EDITAR) {   // todas a la vista: cada una abre el álbum
    s.classList.add('cv-todas');
    s.innerHTML = fotos.map((f, j) => `<img src="${esc(f)}" data-edit-img="cabanas/${esc(C.id)}:fotos.${j}" alt="">`).join('') + `<div data-edit-add="cabanas/${esc(C.id)}:fotos">+ agregar foto</div>`;
    return;
  }
  s.innerHTML = fotos.map((f, j) => `<img src="${esc(f)}" class="${j === 0 ? 'on' : ''}" alt="${esc(nombre)} — foto ${j + 1}"${j === 0 ? '' : ' loading="lazy"'}>`).join('')
    + (fotos.length > 1
      ? `<button class="nav prev" type="button" aria-label="Foto anterior"><span class="material-icons">chevron_left</span></button>
         <button class="nav next" type="button" aria-label="Foto siguiente"><span class="material-icons">chevron_right</span></button>
         <div class="puntos">${fotos.map((_, j) => `<i class="${j === 0 ? 'on' : ''}"></i>`).join('')}</div>` : '');
  if (fotos.length < 2) return;
  const mover = (d) => {
    const imgs = [...s.querySelectorAll('img')], pts = [...s.querySelectorAll('.puntos i')];
    let a = imgs.findIndex((x) => x.classList.contains('on'));
    imgs[a].classList.remove('on'); if (pts[a]) pts[a].classList.remove('on');
    a = (a + d + imgs.length) % imgs.length;
    imgs[a].classList.add('on'); if (pts[a]) pts[a].classList.add('on');
  };
  s.querySelector('.prev').addEventListener('click', () => mover(-1));
  s.querySelector('.next').addEventListener('click', () => mover(1));
}

function tiraAirbnb(ab) {
  if (!ab || (!ab.url && !ab.nota)) return '';
  const nota = ab.nota ? `<span class="ab-nota"><span class="material-icons">star</span>${esc(ab.nota)}</span>` : '';
  const cnt = ab.resenas ? `<span class="ab-cnt">${esc(ab.resenas)} ${esc(t('opi_en'))}</span>` : '';
  const ver = ab.url ? `<a class="ab-ver" href="${esc(ab.url)}" target="_blank" rel="noopener nofollow"><span class="material-icons">verified</span>${esc(t('opi_ver'))}</a>` : '';
  return `<div class="ab-tira">${nota}${cnt}${ver}</div>`;
}

async function traer(id) {
  await cargarFirebase();
  const [c, cfg] = await Promise.all([getDoc(doc(db, 'cabanas', id)), getDoc(doc(db, 'config', 'sitio'))]);
  return { c: c.exists() ? { id, ...c.data() } : null, cfg: cfg.exists() ? cfg.data() : {} };
}

async function arrancar() {
  const id = document.body.dataset.cab;
  if (!id) return;
  let datos;
  try { datos = await traer(id); } catch (e) { console.warn('alojamiento', e && e.message); return; }
  const { c, cfg } = datos;
  if (!c) return;
  C = c;
  const nombre = txt(c.nombre) || $('nombre-fijo')?.textContent || '';
  if (c.activa === false) {
    $('vivo').innerHTML = '<div class="aviso">Este alojamiento no está disponible por ahora. Mirá los otros de Casa Verde Canas más abajo o escribinos por WhatsApp.</div>';
    return;
  }
  pintarFotos((c.fotos || []).filter(Boolean), nombre);

  const cap = capTexto(c);
  const tar = leerTarifa(null, c);
  const noche = tar.base > 0 ? precioDesde(tar, hoyLocal(), 7) : 0;
  $('datos').innerHTML = (cap ? `<span><b>${esc(cap)}</b></span>` : '')
    + (noche ? `<span class="precio">${esc(t('desde'))} R$ ${noche} <small>${esc(t('noite'))}</small></span>` : '');
  $('precio-nota').textContent = noche ? ((cfg.textos && cfg.textos.es && cfg.textos.es.precioRef) || t('precioRef')) : '';
  if (txt(c.descripcion)) $('desc').textContent = txt(c.descripcion);   // sin descripción cargada queda la fija del HTML
  $('amen').innerHTML = (c.amenities || []).length ? (c.amenities || []).slice(0, 8).map((a) => `<span>${esc(a)}</span>`).join('') : '';
  $('airbnb').innerHTML = tiraAirbnb((cfg.airbnb || {})[id]);

  if (EDITAR) prepararEdicion(id);

  const wa = String(cfg.whatsapp || '').replace(/[^0-9]/g, '');
  if (wa) {
    const url = 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Hola! Quisiera consultar por ' + nombre + '. ' + t('presuMsj'));
    for (const a of document.querySelectorAll('[data-wa]')) { a.href = url; a.hidden = false; }
  }
}

/** Con ?edit=1: de dónde sale cada cosa. Lo que es dato (capacidad, precio, comodidades) lleva a su pantalla del panel. */
function prepararEdicion(id) {
  $('desc').setAttribute('data-edit', 'cabanas/' + id + ':descripcion.es');
  for (const [el, a] of [['datos', 'cabanas.html?editar=' + id], ['amen', 'cabanas.html?editar=' + id], ['airbnb', 'opiniones.html']]) $(el).setAttribute('data-panel-ir', a);
  const p = document.querySelector('#datos .precio'); if (p) p.setAttribute('data-panel-ir', 'tarifas.html?c=' + id);
  $('precio-nota').setAttribute('data-edit', 'config/sitio:textos.es.precioRef');
  const suyo = { fotosDe: (ref) => (ref === 'cabanas/' + id ? { nombre: txt(C.nombre), fotos: (C.fotos || []).filter(Boolean).map(String) } : null),
    verFotos(ref, f) { if (ref !== 'cabanas/' + id) return; C.fotos = Array.from(f || [], String); pintarFotos(C.fotos, txt(C.nombre)); document.dispatchEvent(new CustomEvent('cv:pintado')); } };
  const v = window.CVSITIO || {};
  if (!v.fotosDe) { const antes = v.recargar; window.CVSITIO = Object.assign(v, suyo, { async recargar() { await arrancar(); if (antes) await antes(); } }); }
  else Object.assign(v, suyo);
  document.dispatchEvent(new CustomEvent('cv:pintado'));
}

arrancar();
