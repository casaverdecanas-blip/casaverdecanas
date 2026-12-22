// recomendados-1 (22-dic-2026) — lo que se trae de la base en recomendados.html: las recomendaciones PUBLICADAS (`recomendados/`),
// agrupadas por categoría. Sin sesión: lectura pública por regla (la consulta pide publicado == true). Si la base no baja, la página
// queda con su cabecera fija. Idioma: ?lang=es|pt|en (o el del navegador).
import { cargarFirebase, db, collection, query, where, getDocs } from './interno/firebase-init.js';
import { agrupar, textoDe, nombreCategoria, dominio } from './interno/recomendados-core.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = new URLSearchParams(location.search).get('lang');
const lang = ['es', 'pt', 'en'].includes(P) ? P : ((navigator.language || 'es').slice(0, 2) === 'pt' ? 'pt' : (navigator.language || '').slice(0, 2) === 'en' ? 'en' : 'es');

const T = {
  es: { miga: 'Visitas recomendadas', h1: 'Qué visitar en Canasvieiras y Florianópolis', lead: 'Lugares, playas y experiencias que nos gustan, elegidos por quienes vivimos acá. En el equipo hay un guía de turismo que mantiene esta lista al día: si dudás qué hacer, preguntanos.',
        nuestro: 'Lo que pensamos nosotros', mapa: 'Ver en el mapa', vacio: 'Estamos preparando las recomendaciones. Volvé pronto.', error: 'No pudimos cargar las recomendaciones ahora. Probá de nuevo en un rato.', aloja: '¿Buscás dónde quedarte?', alojaLink: 'Ver fechas libres y pedir presupuesto', cargando: 'Cargando…' },
  pt: { miga: 'Visitas recomendadas', h1: 'O que visitar em Canasvieiras e Florianópolis', lead: 'Lugares, praias e experiências de que gostamos, escolhidos por quem vive aqui. Na equipe há um guia de turismo que mantém esta lista em dia: se tiver dúvida do que fazer, pergunte.',
        nuestro: 'O que achamos', mapa: 'Ver no mapa', vacio: 'Estamos preparando as recomendações. Volte logo.', error: 'Não foi possível carregar as recomendações agora. Tente de novo daqui a pouco.', aloja: 'Procurando onde ficar?', alojaLink: 'Ver datas livres e pedir orçamento', cargando: 'Carregando…' },
  en: { miga: 'Recommended visits', h1: 'What to visit in Canasvieiras and Florianópolis', lead: 'Places, beaches and experiences we love, picked by people who live here. A tourist guide on our team keeps this list up to date: if you are unsure what to do, ask us.',
        nuestro: 'What we think', mapa: 'See on the map', vacio: 'We are preparing our recommendations. Check back soon.', error: 'We could not load the recommendations right now. Please try again in a while.', aloja: 'Looking for a place to stay?', alojaLink: 'See free dates and ask for a quote', cargando: 'Loading…' },
}[lang];

document.documentElement.lang = lang;
$('tMiga').textContent = T.miga; $('tH1').textContent = T.h1; $('tLead').textContent = T.lead; $('tAloja').textContent = T.aloja; $('tAlojaLink').textContent = T.alojaLink;
$('tAlojaLink').href = './?lang=' + lang + '#consulta'; $('estado').textContent = T.cargando;
document.title = T.h1 + ' | Casa Verde Canas';

function tarjeta(it) {
  const titulo = textoDe(it.titulo, lang), texto = textoDe(it.texto, lang), com = textoDe(it.comentario, lang), dato = textoDe(it.dato, lang);
  const enlaces = (it.mapa ? `<a href="${esc(it.mapa)}" target="_blank" rel="noopener"><span class="material-icons">place</span>${esc(T.mapa)}</a>` : '')
    + it.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span class="material-icons">open_in_new</span>${esc(l.texto || dominio(l.url))}</a>`).join('');
  return `<article class="rec">
    ${it.fotos.length ? `<div class="fotos">${it.fotos.map((f, j) => `<img src="${esc(f)}" alt="${esc(titulo)}${it.fotos.length > 1 ? ' — ' + (j + 1) : ''}"${j ? ' loading="lazy"' : ''}>`).join('')}</div>` : ''}
    <div class="cuerpo"><h3>${esc(titulo)}</h3>
      ${dato ? `<div class="dato"><span class="material-icons">schedule</span>${esc(dato)}</div>` : ''}
      ${texto ? `<p>${esc(texto)}</p>` : ''}
      ${com ? `<div class="nuestro"><b>${esc(T.nuestro)}</b>${esc(com)}</div>` : ''}
      ${enlaces ? `<div class="enlaces">${enlaces}</div>` : ''}</div></article>`;
}

try {
  await cargarFirebase();
  const s = await getDocs(query(collection(db, 'recomendados'), where('publicado', '==', true)));
  const grupos = agrupar(s.docs.map((d) => ({ id: d.id, ...d.data() })), { soloPublicados: true, lang });
  if (!grupos.length) { $('estado').textContent = T.vacio; }
  else {
    $('chips').innerHTML = grupos.map((g) => `<a href="#c-${esc(g.cat.id)}"><span class="material-icons">${esc(g.cat.icono)}</span>${esc(nombreCategoria(g.cat.id, lang))}</a>`).join('');
    $('cuerpo').innerHTML = grupos.map((g) => `<section class="cat" id="c-${esc(g.cat.id)}"><h2><span class="material-icons">${esc(g.cat.icono)}</span>${esc(nombreCategoria(g.cat.id, lang))}</h2>
      <div class="tarjetas">${g.items.map(tarjeta).join('')}</div></section>`).join('');
  }
} catch (e) { console.warn('recomendados', e); $('estado').textContent = T.error; }
