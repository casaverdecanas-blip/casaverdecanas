// recomendados-2 (22-dic-2026) — lo que se trae de la base en recomendados.html: las recomendaciones PUBLICADAS (`recomendados/`),
// agrupadas por las categorías que rigen (`recomendados_categorias/` sobre las de fábrica). Sin sesión: lectura pública por regla
// (la consulta pide publicado == true). Si la base no baja, la página queda con su cabecera fija. Idioma: ?lang=es|pt|en.
// Lo que se coordina con la casa abre el WhatsApp de Casa Verde con el pedido escrito; lo manda la persona. No hay pago acá.
// Con ?edit=1 (adentro de interno/editar.html) se marca de dónde sale cada texto y cada foto; acá no se guarda nada.
import { cargarFirebase, db, collection, query, where, getDocs, doc, getDoc } from './interno/firebase-init.js';
import { agrupar, leerCategorias, leerVideo, textoDe, nombreCategoria, dominio } from './interno/recomendados-core.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Q = new URLSearchParams(location.search), P = Q.get('lang'), EDITAR = Q.get('edit') === '1';
let lang = ['es', 'pt', 'en'].includes(P) ? P : EDITAR ? 'es' : ((navigator.language || 'es').slice(0, 2) === 'pt' ? 'pt' : (navigator.language || '').slice(0, 2) === 'en' ? 'en' : 'es');

// Los textos de fábrica. Lo corregido vive en config/sitio (textos.<idioma>.rcm_<clave>) y manda.
const T = {
  es: { miga: 'Recomendaciones', h1: 'Recomendaciones de Casa Verde: qué visitar, dónde comer y qué pedir', lead: 'Lugares, sabores y experiencias que nos gustan, elegidos por quienes vivimos acá. También hay cosas ricas que preparan amigos nuestros: las piden, lo coordinamos y se las dejamos prontas en la casa.',
        nuestro: 'Lo que pensamos nosotros', mapa: 'Ver en el mapa', vacio: 'Estamos preparando las recomendaciones. Vuelvan pronto.', error: 'No pudimos cargar las recomendaciones ahora. Prueben de nuevo en un rato.', aloja: '¿Buscan dónde quedarse?', alojaLink: 'Ver fechas libres y pedir presupuesto',
        como: 'Cómo se pide', pedir: 'Pedirlo a Casa Verde', pedirMsj: 'Hola! Vi en las recomendaciones de Casa Verde «{t}» y quisiera coordinar un pedido.', contacto: 'Escribir por WhatsApp', contactoMsj: 'Hola! Los encontré en las recomendaciones de Casa Verde Canas y quería consultar por «{t}».', video: 'Ver el video' },
  pt: { miga: 'Recomendações', h1: 'Recomendações da Casa Verde: o que visitar, onde comer e o que encomendar', lead: 'Lugares, sabores e experiências de que gostamos, escolhidos por quem vive aqui. Também há delícias preparadas por amigos nossos: vocês encomendam, nós combinamos e deixamos tudo pronto na casa.',
        nuestro: 'O que achamos', mapa: 'Ver no mapa', vacio: 'Estamos preparando as recomendações. Voltem logo.', error: 'Não foi possível carregar as recomendações agora. Tentem de novo daqui a pouco.', aloja: 'Procurando onde ficar?', alojaLink: 'Ver datas livres e pedir orçamento',
        como: 'Como encomendar', pedir: 'Encomendar com a Casa Verde', pedirMsj: 'Olá! Vi nas recomendações da Casa Verde «{t}» e gostaria de combinar uma encomenda.', contacto: 'Escrever no WhatsApp', contactoMsj: 'Olá! Encontrei vocês nas recomendações da Casa Verde Canas e queria saber sobre «{t}».', video: 'Ver o vídeo' },
  en: { miga: 'Recommendations', h1: 'Casa Verde recommends: what to visit, where to eat and what to order', lead: 'Places, flavours and experiences we love, picked by people who live here. There are also treats made by friends of ours: you order, we arrange it and have it ready for you at the house.',
        nuestro: 'What we think', mapa: 'See on the map', vacio: 'We are preparing our recommendations. Check back soon.', error: 'We could not load the recommendations right now. Please try again in a while.', aloja: 'Looking for a place to stay?', alojaLink: 'See free dates and ask for a quote',
        como: 'How to order', pedir: 'Order through Casa Verde', pedirMsj: 'Hi! I saw “{t}” in the Casa Verde recommendations and would like to arrange an order.', contacto: 'Message on WhatsApp', contactoMsj: 'Hi! I found you in the Casa Verde Canas recommendations and wanted to ask about “{t}”.', video: 'Watch the video' },
};
let TEXTOS = {}, CASA = '', docs = [], catDocs = [], estado = 'cargando';
const t = (k) => (TEXTOS[lang] && TEXTOS[lang]['rcm_' + k]) || T[lang][k];
const FIJOS = { tMiga: 'miga', tH1: 'h1', tLead: 'lead', tAloja: 'aloja', tAlojaLink: 'alojaLink' };

const wa = (numero, msj) => 'https://wa.me/' + numero + '?text=' + encodeURIComponent(msj);
/** En edición: de dónde sale este texto, para que el editor lo escriba. */
const ed = (ref, multi) => (EDITAR ? ` data-edit="${esc(ref)}"${multi ? ' data-multi="1"' : ''}` : '');

function videoHtml(u, titulo) {
  const v = leerVideo(u);
  if (!v || v.tipo === 'enlace') return '';
  return v.tipo === 'marco'
    ? `<iframe class="video" src="${esc(v.src)}" title="${esc(titulo)}" loading="lazy" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
    : `<video class="video" src="${esc(v.src)}"${v.tapa ? ` poster="${esc(v.tapa)}"` : ''} controls playsinline preload="none"></video>`;
}

function tarjeta(it) {
  const titulo = textoDe(it.titulo, lang), texto = textoDe(it.texto, lang), com = textoDe(it.comentario, lang), dato = textoDe(it.dato, lang), ped = textoDe(it.pedidoTexto, lang);
  const campo = (c) => `recomendados/${it.id}:${c}.${lang}`;
  const sueltos = it.videos.filter((v) => (leerVideo(v) || {}).tipo === 'enlace');
  const enlaces = (it.pedido && CASA ? `<a class="pri" href="${esc(wa(CASA, t('pedirMsj').replace('{t}', titulo)))}" target="_blank" rel="noopener"><span class="material-icons">shopping_basket</span>${esc(t('pedir'))}</a>` : '')
    + (it.whatsapp ? `<a href="${esc(wa(it.whatsapp, t('contactoMsj').replace('{t}', titulo)))}" target="_blank" rel="noopener noreferrer"><span class="material-icons">chat</span>${esc(t('contacto'))}</a>` : '')
    + (it.mapa ? `<a href="${esc(it.mapa)}" target="_blank" rel="noopener"><span class="material-icons">place</span>${esc(t('mapa'))}</a>` : '')
    + sueltos.map((v) => `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer"><span class="material-icons">play_circle</span>${esc(t('video'))}</a>`).join('')
    + it.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span class="material-icons">open_in_new</span>${esc(l.texto || dominio(l.url))}</a>`).join('');
  return `<article class="rec" id="r-${esc(it.id)}">
    ${it.fotos.length ? `<div class="fotos">${it.fotos.map((f, j) => `<img src="${esc(f)}" alt="${esc(titulo)}${it.fotos.length > 1 ? ' — ' + (j + 1) : ''}"${EDITAR ? ` data-edit-img="recomendados/${esc(it.id)}:fotos.${j}"` : j ? ' loading="lazy"' : ''}>`).join('')}</div>`
      : EDITAR ? `<div data-edit-add="recomendados/${esc(it.id)}:fotos">+ agregar foto</div>` : ''}
    ${it.videos.map((v) => videoHtml(v, titulo)).join('')}
    <div class="cuerpo"><h3${ed(campo('titulo'))}>${esc(titulo)}</h3>
      ${dato ? `<div class="dato"><span class="material-icons">schedule</span><span${ed(campo('dato'))}>${esc(dato)}</span></div>` : ''}
      ${texto ? `<p${ed(campo('texto'), true)}>${esc(texto)}</p>` : ''}
      ${com ? `<div class="nuestro"><b>${esc(t('nuestro'))}</b><span${ed(campo('comentario'), true)}>${esc(com)}</span></div>` : ''}
      ${it.pedido && ped ? `<div class="pedido"><b>${esc(t('como'))}</b><span${ed(campo('pedidoTexto'), true)}>${esc(ped)}</span></div>` : ''}
      ${enlaces ? `<div class="enlaces">${enlaces}</div>` : ''}
      ${EDITAR ? `<button type="button" class="cv-ficha" data-panel-ir="recomendados.html?id=${esc(it.id)}">⚙️ Categoría, video, contacto y enlaces</button>` : ''}</div></article>`;
}

/** Sólo en edición: los textos que aparecen según el caso, para poder tocarlos aunque no haya ninguno a la vista. */
function otrosTextos() {
  let caja = $('otros');
  if (!caja) { caja = document.createElement('section'); caja.id = 'otros'; caja.className = 'texto'; document.querySelector('main').append(caja); }
  const de = Object.keys(T.es).filter((k) => !Object.values(FIJOS).includes(k));
  caja.innerHTML = '<h2>Botones y mensajes</h2><p>Los textos que aparecen según el caso. Donde dice {t}, va el título de la recomendación: déjenlo como está.</p>'
    + de.map((k) => `<p${ed('config/sitio:textos.' + lang + '.rcm_' + k)}>${esc(t(k))}</p>`).join('');
}

function pintar() {
  document.documentElement.lang = lang;
  for (const [id, k] of Object.entries(FIJOS)) { $(id).textContent = t(k); if (EDITAR) $(id).setAttribute('data-edit', 'config/sitio:textos.' + lang + '.rcm_' + k); }
  $('tAlojaLink').href = './?lang=' + lang + '#consulta';
  document.title = t('h1') + ' | Casa Verde Canas';
  document.querySelectorAll('.otros-idiomas a').forEach((a) => a.classList.toggle('on', a.hreflang === lang));
  const todas = leerCategorias(catDocs, { conOcultas: true }), cats = todas.filter((c) => !c.oculta);
  const grupos = agrupar(docs, { soloPublicados: true, lang, cats, ocultas: todas.filter((c) => c.oculta).map((c) => c.id) });
  $('chips').innerHTML = grupos.map((g) => `<a href="#c-${esc(g.cat.id)}"><span class="material-icons">${esc(g.cat.icono)}</span>${esc(nombreCategoria(g.cat.id, lang, cats))}</a>`).join('');
  $('cuerpo').innerHTML = (EDITAR ? '<p><button type="button" class="cv-ficha" data-panel-ir="recomendados.html?nuevo=1">➕ Agregar una recomendación</button> <button type="button" class="cv-ficha" data-panel-ir="recomendados.html?categorias=1">🏷️ Categorías</button></p>' : '')
    + (grupos.length ? grupos.map((g) => `<section class="cat" id="c-${esc(g.cat.id)}"><h2><span class="material-icons">${esc(g.cat.icono)}</span><span${EDITAR ? ' data-panel-ir="recomendados.html?categorias=1"' : ''}>${esc(nombreCategoria(g.cat.id, lang, cats))}</span></h2>
      <div class="tarjetas">${g.items.map(tarjeta).join('')}</div></section>`).join('')
      : `<div class="estado">${esc(estado === 'cargando' ? '…' : t(estado === 'error' ? 'error' : 'vacio'))}</div>`);
  if (EDITAR) { otrosTextos(); document.dispatchEvent(new CustomEvent('cv:pintado')); }
}

async function cargar() {
  try {
    await cargarFirebase();
    const [s, c, cfg] = await Promise.all([
      getDocs(query(collection(db, 'recomendados'), where('publicado', '==', true))),
      getDocs(collection(db, 'recomendados_categorias')).catch((e) => { console.warn('categorias', e && e.message); return { docs: [] }; }),   // sin ellas rigen las de fábrica
      getDoc(doc(db, 'config', 'sitio')).catch(() => null),
    ]);
    docs = s.docs.map((d) => ({ ...d.data(), id: d.id }));
    catDocs = c.docs.map((d) => ({ ...d.data(), id: d.id }));
    const x = cfg && cfg.exists() ? cfg.data() : {};
    TEXTOS = x.textos || {}; CASA = String(x.whatsapp || '').replace(/[^0-9]/g, '');
    estado = 'listo';
  } catch (e) { console.warn('recomendados', e); estado = 'error'; }
}

if (EDITAR) {
  document.documentElement.classList.add('cv-ed');
  const css = document.createElement('style');
  css.textContent = '.cv-ed [data-edit]{outline:1px dashed rgba(184,109,76,.6);outline-offset:2px;border-radius:3px;cursor:text}'
    + '.cv-ed [data-edit].cv-tocado{outline:2px solid #b86d4c;background:#fdf2d9;color:#223327}';
  document.head.appendChild(css);
  const de = (ref) => docs.find((d) => 'recomendados/' + d.id === ref);
  window.CVSITIO = {
    get lang() { return lang; },
    setLang(l) { if (T[l]) { lang = l; pintar(); } },
    async recargar() { await cargar(); pintar(); },
    fotosDe(ref) { const d = de(ref); return d ? { nombre: textoDe(d.titulo, lang), fotos: Array.from(d.fotos || [], String) } : null; },
    verFotos(ref, f) { const d = de(ref); if (d) { d.fotos = Array.from(f || [], String); pintar(); } },
  };
}
pintar();
await cargar();
pintar();
if (!EDITAR && location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
