// ═════════════════════════════════════════════════
//  obras-core.js — los falsos muros de aislación acústica: geometría, cortes, materiales, plata.
//  Sello: obras-4 (28-dic-2026: los muros planos arrancan por la izquierda con placas enteras, los recortes van arriba y se mide antes de cortar; obras-3: placa de 1,20 × 1,80 con su despiece y el muro 3, de 95 cm; 26-dic-2026: montantes a módulo de placa y de PET; obras-1, 13-dic-2026). Sin Firebase, sin DOM, sin three.js: lo importan la pantalla (obras.html) y su banco
//  (netlify/pruebas/obras.mjs). Es la misma idea que calculo-geo.js de CasaYourte, a medida de Casa Verde.
//
//  Mauro, 13-dic-2026: «dos muros totalmente separados, no tienen ninguna conexión… 5 centímetros de espesor… del piso al techo…
//  perfilería liviana autoportante conectada sólo al techo, la pared, las paredes perpendiculares y el piso, y no en contacto con
//  el otro muro para disminuir la transmisión de vibraciones… aislante en PET rellenando el espacio de la perfilería…»
//
//  QUÉ DICE Y QUÉ NO (todo en metros, el plano del muro es vertical)
//   · Tirantes del techo: 4 × 9,5 cm. Las posiciones son al INICIO (borde cercano) del tirante, no al eje.
//   · El techo tiene pendiente: la del croquis 2, (3,86 − 2,79) / 2,79. Un tirante cortado por un plano vertical muestra
//     9,5 / cos(θ) de alto; y como el muro tiene espesor, la muesca baja además espesor × tan(θ).
//   · Muro 1: techo plano a 3,645 en el plano del muro; muescas de 3 tirantes y una abertura de 4 × 9,5 por la cercha
//     (palo horizontal, base a 2,645 del piso, alineado con el inicio del 3.er tirante). Los dos palos diagonales de la cercha
//     se proyectan «más o menos»: NO se cortan hasta marcarlos en obra.
//   · Muro 2: trapecio de 2,79 de ancho, 2,79 a la izquierda y 3,86 a la derecha; dos tirantes.
//   · Sin confirmar (la pantalla lo dice y lo deja editar): de dónde se mide el 2,409 del muro 2,
//     si los 5 cm incluyen la placa (48 mm de perfil + 12,5 mm de placa dan 60,5 mm).
//
//  Los precios NO viven acá: van a obras/{id}.precios, cargados por quien compra. Cada moneda es su propio sistema (nunca se suman).
// ═════════════════════════════════════════════════

export const SELLO_OBRAS = 'obras-4';

export const PARAMS = {
  tirB: 0.04, tirH: 0.095,   // sección del tirante (y del palo de la cercha)
  perfil: 0.048,             // perfilería liviana más chica (montante/guía de 48 mm)
  placa: 0.0125,             // placa de yeso estándar
  capas: 1,                  // capas de placa en la cara a la vista
  sep: 0.60,                 // separación entre ejes de montantes: medio ancho de placa y el ancho del PET
  barra: 3.0,                // largo de barra de perfil
  empalme: 0.30,             // solape cuando una pieza pasa de la barra
  holgura: 0.01,             // el montante entra en las guías: va 1 cm más corto que el alto
  desperdicio: 0.10,         // recorte de placa
  placaAncho: 1.2, placaAlto: 1.8,   // la que usa Mauro (28-dic-2026)
  luzLado: 0.005, luzPiso: 0.01, luzTecho: 0.005,   // la placa no toca paredes, piso ni techo: va sellador
  anchoM1: 2.262,            // confirmado en obra: 2,26 (28-dic-2026)
  alturaM1: 3.645,
  anchoM3: 0.95, alturaM3: 3.645,   // el chico, al lado del 1: «casi la misma altura» (el alto se confirma en obra)
  m2: { L: 2.79, hI: 2.79, hD: 3.86 },
  tirM1: [0.578, 1.272, 1.979],
  tirM2: [1.247, 2.409],
  cerchaZ: 2.645, cerchaX: 1.979, cerchaAlto: 0.095,
  hayMontantes: 10, hayGuias: 2,   // las barras de 3 m que hay en obra para los muros planos (Mauro, 28-dic-2026)
  tirZ: 0,                   // altura MEDIDA de abajo de los tirantes del muro 1; 0 = la del cálculo
};

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : d);
const r4 = (n) => Math.round(n * 10000) / 10000;

/** Parámetros de la pantalla sobre los de siempre; lo que no sea un número válido vuelve al de siempre. */
export function parametros(p = {}) {
  const o = { ...PARAMS, m2: { ...PARAMS.m2 }, tirM1: [...PARAMS.tirM1], tirM2: [...PARAMS.tirM2] };
  for (const k of ['perfil', 'placa', 'sep', 'barra', 'empalme', 'holgura', 'desperdicio', 'anchoM1', 'alturaM1', 'anchoM3', 'alturaM3', 'placaAncho', 'placaAlto', 'cerchaZ', 'cerchaX', 'cerchaAlto', 'tirZ', 'hayMontantes', 'hayGuias']) {
    o[k] = num(p[k], PARAMS[k]);
  }
  o.capas = Math.min(3, Math.max(1, Math.round(num(p.capas, 1))));
  if (Array.isArray(p.tirM1)) o.tirM1 = p.tirM1.map(Number).filter((x) => x > 0);
  if (Array.isArray(p.tirM2)) o.tirM2 = p.tirM2.map(Number).filter((x) => x > 0);
  return o;
}

/** Pendiente del techo según el muro 2: ángulo en radianes y en %. */
export function pendiente(p = PARAMS) {
  const { L, hI, hD } = p.m2;
  const tan = (hD - hI) / L;
  return { tan, rad: Math.atan(tan), grados: (Math.atan(tan) * 180) / Math.PI, porciento: tan * 100 };
}

/** Alto de una muesca de tirante en un muro de espesor `esp`: 9,5/cos θ + esp·tan θ. */
export function altoMuesca(p, esp) {
  const { tan, rad } = pendiente(p);
  return r4(p.tirH / Math.cos(rad) + esp * tan);
}

/** Espesor del muro: perfil + placas. Mauro dijo «5 cm»: se muestra la diferencia. */
export const espesor = (p) => r4(p.perfil + p.placa * p.capas);

/**
 * Un muro: { id, nombre, L, hI, hD, aberturas[] }. Cada abertura es { x, w, z0, z1, tipo }: tipo 'muesca' cuelga del techo
 * (z1 = techo en x), 'agujero' es un hueco de la cercha. Las alturas son del PLANO del muro.
 */
export function muros(pIn = {}) {
  const p = parametros(pIn);
  const esp = espesor(p);
  const dm = altoMuesca(p, esp);
  const m1 = { id: 'muro1', nombre: 'Muro 1', L: p.anchoM1, hI: p.alturaM1, hD: p.alturaM1, aberturas: [] };
  const m2 = { id: 'muro2', nombre: 'Muro 2', L: p.m2.L, hI: p.m2.hI, hD: p.m2.hD, aberturas: [] };
  const techo = (m, x) => m.hI + ((m.hD - m.hI) * x) / m.L;
  const m3 = { id: 'muro3', nombre: 'Muro 3 (el chico, al lado del 1)', L: p.anchoM3, hI: p.alturaM3, hD: p.alturaM3, aberturas: [] };
  for (const x of p.tirM1) m1.aberturas.push({ x, w: p.tirB, z0: r4(p.tirZ || techo(m1, x) - dm), z1: techo(m1, x), tipo: 'muesca', nombre: 'tirante' });
  m1.aberturas.push({ x: p.cerchaX, w: p.tirB, z0: p.cerchaZ, z1: r4(p.cerchaZ + p.cerchaAlto), tipo: 'agujero', nombre: 'cercha (palo horizontal)' });
  for (const x of p.tirM2) m2.aberturas.push({ x, w: p.tirB, z0: r4(techo(m2, x + p.tirB / 2) - dm), z1: techo(m2, x + p.tirB / 2), tipo: 'muesca', nombre: 'tirante' });
  for (const m of [m1, m2, m3]) { m.aberturas.sort((a, b) => a.x - b.x); m.techo = (x) => techo(m, x); }
  return { p, esp, dm, m1, m2, m3, lista: [m1, m2, m3] };
}

/* EL MÓDULO (obras-2, 26-dic-2026). Mauro: «que los montantes den apoyo… para que entre con un mínimo de compresión los aislantes de PET
   que tienen 60 de ancho, y que coincida con las placas para que haya un montante en la unión de las dos placas». Hasta obras-1 se repartían
   parejos en el ancho (cada 56,5 cm en el muro 1): la junta quedaba en el aire.
   Ahora van a eje cada 60 cm exactos y la junta de placa cae en el CENTRO de un montante. Lo que no da un módulo entero queda en las puntas.
   El arranque se elige para que ningún montante caiga sobre un tirante y para que haya la menor cantidad de placas a lo ancho. */
export const ALA = 0.035;          // ala del montante: cada placa apoya la mitad en la junta
const LIBRE = 0.03;                // del centro del montante al borde de una abertura
const PUNTA_MIN = 0.15;            // un tramo más angosto no se puede atornillar bien
const LUZ_MAX = 0.66;             // lo más que se deja entre dos montantes cuando uno se corre
export const AIRE = 0.01;          // lo que se deja libre alrededor de un tirante o de la cercha, para el sellador

/* DESDE LA IZQUIERDA (obras-4, 28-dic-2026). Mauro, en obra: «empezar a la izquierda con las placas completas porque eso me evita tener que esquivar
   la cercha», «si tengo pequeños detalles a corregir, prefiero que sean arriba» y «llegar a la cercha con los pedazos más pequeños». Vale para los muros
   planos: montantes a 60 desde la izquierda; el que cae debajo de un tirante se corta más bajo y encastra en un travesaño. null = no se puede así. */
function desdeIzquierda(m, p, paso, pisa) {
  if (m.hI !== m.hD) return null;
  const L = m.L, cada = Math.round(p.placaAncho / paso), xs = [0], juntas = [];
  for (let k = 1; ; k++) { const x = r4(p.luzLado + paso * k); if (x > L - PUNTA_MIN) break; xs.push(x); if (k % cada === 0) juntas.push(x); }
  // Un montante que caería debajo de un tirante se corre lo justo para pasar al lado (así llega al techo y no hace falta travesaño); los de unión no se mueven.
  xs.forEach((x, i) => {
    if (!i || juntas.includes(x)) return;
    const a = m.aberturas.find((y) => y.tipo === 'muesca' && pisa(x, [y])); if (!a) return;
    const op = [a.x - AIRE - ALA / 2, a.x + a.w + AIRE + ALA / 2].map(r4).filter((y) => y - xs[i - 1] <= LUZ_MAX && (xs[i + 1] ?? L) - y <= LUZ_MAX).sort((u, v) => Math.abs(u - x) - Math.abs(v - x));
    if (op.length) xs[i] = op[0];
  });
  const ult = xs.at(-1); xs.push(r4(L));
  if (L - ult > paso + 2 * p.luzLado + 1e-6 || xs.slice(1, -1).some((x) => m.aberturas.some((a) => a.tipo === 'agujero' && x > a.x - LIBRE && x < a.x + a.w + LIBRE))) return null;
  const b = [0, ...juntas, r4(L)];
  return { paso: r4(paso), xs, pisa, juntas, columnas: b.slice(1).map((x, i) => r4(x - b[i])), izq: true };
}
export function modulo(m, p) {
  const paso = p.placaAncho / Math.ceil(p.placaAncho / p.sep - 1e-9), L = m.L;
  const izq = desdeIzquierda(m, p, paso, (x, ab = m.aberturas) => ab.some((a) => x > a.x - AIRE - ALA / 2 + 1e-6 && x < a.x + a.w + AIRE + ALA / 2 - 1e-6));
  if (izq) return izq;
  const armar = (a) => { const xs = [0]; for (let x = a; x < L - p.luzLado - 1e-6; x += paso) xs.push(r4(x)); xs.push(r4(L)); return xs; };
  const pisa = (x) => m.aberturas.some((a) => x > a.x - LIBRE && x < a.x + a.w + LIBRE);
  const sirve = (xs) => !xs.slice(1, -1).some(pisa) && xs[1] >= PUNTA_MIN && L - xs.at(-2) >= PUNTA_MIN;
  const resto = (L - p.luzLado) % paso, pruebas = [resto, paso, (resto + paso) / 2];
  for (let a = paso; a >= PUNTA_MIN; a -= 0.01) pruebas.push(a);
  const xs = pruebas.map(armar).find(sirve) || armar(paso), cada = Math.round(p.placaAncho / paso);
  // Las juntas: un montante de cada dos. De las formas de contarlas, la de menos placas a lo ancho y, a igualdad, la de tiras más anchas.
  const formas = [];
  for (let k = 0; k < cada; k++) {
    const j = xs.slice(1, -1).filter((_, i) => i % cada === k), b = [0, ...j, r4(L)], col = b.slice(1).map((x, i) => r4(x - b[i]));
    if (col.every((w, i) => w - (i === 0 ? p.luzLado : 0) - (i === col.length - 1 ? p.luzLado : 0) <= p.placaAncho + 1e-6)) formas.push({ juntas: j, columnas: col });
  }
  formas.sort((a, b) => a.columnas.length - b.columnas.length || Math.min(...b.columnas) - Math.min(...a.columnas));
  return { paso: r4(paso), xs, pisa, ...(formas[0] || { juntas: [], columnas: [r4(L)] }) };
}

/** Los montantes, con los que llevan la unión de dos placas marcados. `corrido` = no se pudo esquivar una abertura: hay que resolverlo en obra. */
export function montantes(m, p) {
  const M = modulo(m, p);
  return M.xs.map((x, i) => {
    const medio = i > 0 && i < M.xs.length - 1, sobre = medio && M.izq ? m.aberturas.filter((a) => a.tipo === 'muesca' && M.pisa(x, [a])) : [];
    const corto = sobre.length ? r4(Math.min(...sobre.map((a) => a.z0)) - 2 * AIRE) : 0;      // 1 cm de aire al tirante y 1 de juego en el travesaño
    return { x, len: corto || r4(m.techo(x) - p.holgura), corto: !!corto, junta: M.juntas.includes(x), corrido: medio && !corto && M.pisa(x) };
  });
}

/* EL DESPIECE (obras-3, 28-dic-2026). Mauro trabaja con placa de 1,20 × 1,80: dos no llegan al techo por 4,5 cm, y una tira tan angosta se rompe
   al atornillarla. Entonces va una tira de 14 cm abajo, que sale del recorte del ancho, y la placa de arriba se corta un poco más. */
export const TIRA = 0.14;          // el pedazo más angosto que se atornilla bien (guía de piso + montantes)
const TRABA = 0.30;                // distancia mínima entre las juntas horizontales de dos columnas vecinas
const juntasDe = (t) => t.slice(0, -1).reduce((o, x) => [...o, r4((o.at(-1) || 0) + x)], []);

/** De abajo hacia arriba, los pedazos que cubren `alto`: el primero que no deje una tira angosta y trabe con la columna de al lado. */
function apilar(alto, placa, vecina) {
  const llenar = (h) => { const t = []; for (let r = h; r > 0.005; r -= placa) t.push(r4(Math.min(r, placa))); return t; };
  const a = llenar(alto), formas = [a, [...a].reverse()];
  if (alto > placa / 2 + TIRA) formas.push([r4(placa / 2), ...llenar(alto - placa / 2)]);
  const sirve = (t) => t.every((x) => x >= TIRA - 1e-6);
  const trabada = (t) => juntasDe(t).every((z) => vecina.every((v) => Math.abs(v - z) >= TRABA));
  return formas.find((t) => sirve(t) && trabada(t)) || formas.filter(sirve).at(-1) || a;
}

/** Los cortes de placa: columnas de abajo hacia arriba, la tira de abajo si hace falta y de qué placa sale cada pedazo. */
export function placas(m, p) {
  if (modulo(m, p).izq) return placasIzq(m, p);
  const M = modulo(m, p), n = M.columnas.length, plano = m.hI === m.hD; let x = 0;
  const cols = M.columnas.map((w, i) => {
    const alto = r4(Math.max(m.techo(x), m.techo(x + w))), corte = r4(w - (i === 0 ? p.luzLado : 0) - (i === n - 1 ? p.luzLado : 0)); x += w;
    const util = r4(alto - p.luzPiso - p.luzTecho), resto = util % p.placaAlto;
    return { ancho: w, corte, alto, util, tira: util > p.placaAlto && resto > 0.005 && resto < TIRA ? TIRA : 0 };
  });
  let vecina = [];
  for (let i = n - 1; i >= 0; i--) { const c = cols[i]; c.tramos = apilar(r4(c.util - c.tira), p.placaAlto, vecina); vecina = juntasDe(c.tramos).map((z) => z + c.tira); }
  // La tira corre por todo el muro, desde la derecha: el largo de una placa deja la unión sobre un montante.
  const tiras = [];
  if (plano && cols[0].tira) for (let r = m.L - 2 * p.luzLado; r > 0.005; r -= p.placaAlto) tiras.unshift(r4(Math.min(r, p.placaAlto)));
  else for (const c of cols) if (c.tira) tiras.push(c.corte);
  return { cols, tiras, tiraAlto: tiras.length ? TIRA : 0, ...repartir(cols, tiras, TIRA, p) };
}

/** De qué placa sale cada pedazo: los altos juntos, y las tiras del recorte de ancho. */
function repartir(cols, tiras, altoTira, p) {
  const lista = [], cabe = (ancho) => Array(altoTira ? Math.floor((ancho + 1e-6) / (altoTira + 0.004)) : 0).fill(p.placaAlto);
  const pedazos = cols.flatMap((c, i) => c.tramos.map((alto, k) => ({ ancho: c.corte, alto, col: i + 1, fila: k + 1 }))).sort((a, b) => b.alto - a.alto);
  for (const q of pedazos) {
    const l = lista.find((y) => y.libre >= q.alto - 1e-9 && y.pedazos[0].ancho === q.ancho) || lista.find((y) => y.libre >= q.alto - 1e-9);
    if (l) { l.libre = r4(l.libre - q.alto); l.pedazos.push(q); } else lista.push({ libre: r4(p.placaAlto - q.alto), pedazos: [q], tiras: [] });
  }
  for (const l of lista) l.huecos = cabe(p.placaAncho - Math.max(...l.pedazos.map((q) => q.ancho)));
  for (const t of [...tiras].sort((a, b) => b - a)) {
    let l = lista.find((y) => y.huecos.some((h) => h >= t - 1e-9));
    if (!l) lista.push(l = { libre: 0, pedazos: [], tiras: [], huecos: cabe(p.placaAncho) });
    const k = l.huecos.findIndex((h) => h >= t - 1e-9); l.huecos[k] = r4(l.huecos[k] - t); l.tiras.push(t);
  }
  return { lista, enteras: lista.length * p.capas };
}

/** Muro plano, desde la izquierda: enteras abajo, el faltante en una franja contra el techo, y la cercha entera adentro del pedazo más chico. */
function placasIzq(m, p) {
  const M = modulo(m, p), n = M.columnas.length; let x = 0, vecina = [];
  const cols = M.columnas.map((w, i) => {
    const x0 = r4(x + (i === 0 ? p.luzLado : 0)), x1 = r4(x + w - (i === n - 1 ? p.luzLado : 0)), alto = r4(m.hI); x += w;
    const util = r4(alto - p.luzPiso - p.luzTecho), resto = r4(util % p.placaAlto), franja = util > p.placaAlto && resto < TIRA;
    const cubre = franja ? r4(util - resto) : util, relleno = franja && resto > 0.005 ? resto : 0, c = { ancho: w, corte: r4(x1 - x0), x0, alto, util, tira: 0, relleno };
    const cercha = m.aberturas.find((a) => a.tipo === 'agujero' && a.x < x1 && a.x + a.w > x0);
    if (cercha) {                                        // la unión, medio centímetro por debajo del aire de la cercha
      const abajo = r4(cercha.z0 - AIRE - 0.005 - p.luzPiso), arriba = r4(cubre - abajo), t = [];
      for (let q = abajo; q > 0.005; q -= p.placaAlto) t.unshift(r4(Math.min(q, p.placaAlto)));
      const js = juntasDe([...t, arriba]);
      if (arriba >= TIRA && arriba <= p.placaAlto && t.every((y) => y >= TIRA - 1e-6) && js.every((z) => vecina.every((v) => Math.abs(v - z) >= TRABA))) c.tramos = [...t, arriba];
    }
    c.tramos = c.tramos || apilar(cubre, p.placaAlto, vecina);
    vecina = juntasDe(c.tramos);
    return c;
  });
  const rell = cols[0].relleno, tiras = rell ? cols.map((c) => c.corte) : [], rep = repartir(cols, tiras, rell, p);
  // Las muescas, medidas sobre cada pedazo ya cortado y con el aire incluido.
  const muescas = [];
  rep.lista.forEach((l, k) => l.pedazos.forEach((q) => {
    const c = cols[q.col - 1], z0 = p.luzPiso + c.tramos.slice(0, q.fila - 1).reduce((a, b) => a + b, 0), z1 = z0 + q.alto;
    for (const a of m.aberturas) {
      const d = a.x - AIRE - c.x0, h = a.x + a.w + AIRE - c.x0, b = a.z0 - AIRE, t = a.tipo === 'muesca' ? z1 : a.z1 + AIRE;
      if (h <= 0 || d >= q.ancho || b >= z1 - 1e-6 || t <= z0 + 1e-6) continue;
      const alzada = t >= z1 - 1e-6 ? { lado: 'arriba', prof: r4(z1 - b) } : b - z0 < TIRA ? { lado: 'abajo', prof: r4(t - z0) } : { lado: 'agujero', prof: r4(t - b), desde: r4(b - z0) };
      muescas.push({ placa: k + 1, alto: q.alto, nombre: a.nombre + (a.tipo === 'muesca' ? ' ' + (1 + m.aberturas.filter((y) => y.tipo === 'muesca' && y.x < a.x).length) : ''), de: r4(Math.max(0, d)), a: r4(Math.min(q.ancho, h)), ...alzada });
    }
  }));
  return { cols, tiras, tiraAlto: rell, muescas, izq: true, ...rep };
}

/** Las tiras de aislante de 60 cm: con el lomo de cada montante hacia la izquierda en los muros planos (a la derecha en el inclinado), cuánto hay de lomo a lomo y a cuánto se corta. */
export const PET_ANCHO = 0.60;
export function tirasPet(m, p) {
  const xs = modulo(m, p).xs, n = xs.length - 1, lado = modulo(m, p).izq ? -1 : 1, lomo = (i) => (i === 0 || i === n ? xs[i] : xs[i] + lado * ALA / 2);
  return xs.slice(1).map((_, i) => {
    const luz = r4(lomo(i + 1) - lomo(i)), entera = luz > PET_ANCHO - 0.03, suplemento = luz > PET_ANCHO + 1e-6 ? r4(luz - PET_ANCHO + 0.005) : 0;
    return { luz, ancho: entera ? PET_ANCHO : r4(luz + 0.01), entera, suplemento, alto: r4(Math.max(m.techo(xs[i]), m.techo(xs[i + 1])) + 0.01) };
  });
}

/** Piezas de perfil de un muro: guías (piso, techo, cierres de aberturas) y montantes. */
export function piezas(m, p) {
  const ms = montantes(m, p);
  const largoTecho = Math.hypot(m.L, m.hD - m.hI);
  if (modulo(m, p).izq) {
    // La guía de techo se interrumpe en cada tirante, con el aire a los dos lados.
    const g = [{ nombre: 'guía de piso', len: r4(m.L) }], tir = m.aberturas.filter((a) => a.tipo === 'muesca'); let x = 0;
    for (const [i, a] of [...tir, null].entries()) {
      const hasta = a ? a.x - AIRE : m.L;
      if (hasta - x > 0.05) g.push({ nombre: tir.length ? `guía de techo, tramo ${i + 1}` : 'guía de techo', len: r4(hasta - x), desde: r4(x), hasta: r4(hasta) });
      if (a) x = a.x + a.w + AIRE;
    }
    // Travesaño del montante corto: de lomo a lomo entre los dos vecinos, más 5 cm por punta para doblar y atornillar.
    ms.forEach((q, i) => { if (q.corto && !ms[i - 1].corto) { let k = i; while (ms[k].corto) k++; const a = i === 1 ? 0 : ms[i - 1].x - ALA / 2, b = k === ms.length - 1 ? m.L : ms[k].x - ALA / 2;
      g.push({ nombre: 'travesaño bajo el tirante (5 cm doblados en cada punta)', len: r4(b - a + 0.10), z: r4(q.len + AIRE) }); } });
    // Detrás de cada unión horizontal va una faja de recorte de PLACA de 10 cm, no perfil: por eso no está en esta lista.
    return { montantes: ms, guias: g, largoTecho: r4(largoTecho) };
  }
  const guias = [{ nombre: 'guía de piso', len: r4(m.L) }, { nombre: 'guía de techo', len: r4(largoTecho) }];
  for (const a of m.aberturas) guias.push({ nombre: 'cierre de ' + a.nombre, len: r4(a.w + 0.10) });
  return { montantes: ms, guias, largoTecho: r4(largoTecho) };
}

/** Corte de barras (primero el más largo): una pieza que pasa de la barra se parte con solape. Devuelve barras y sobrante. */
export function cortes(largos, barra, empalme) {
  const piezas = [];
  for (const l of largos) {
    if (l <= barra) { piezas.push(l); continue; }
    let resto = l;
    while (resto > barra) { piezas.push(barra); resto = resto - barra + empalme; }
    piezas.push(resto);
  }
  piezas.sort((a, b) => b - a);
  const barras = [];
  for (const l of piezas) {
    const b = barras.find((x) => x.libre >= l - 1e-9);
    if (b) { b.libre -= l; b.cortes.push(l); } else barras.push({ libre: barra - l, cortes: [l] });
  }
  const empalmes = piezas.length - largos.length;
  return { barras: barras.length, empalmes, sobrante: r4(barras.reduce((s, b) => s + b.libre, 0)) };
}

/* EL CORTE DE LOS PERFILES (obras-4). Mauro, 28-dic: «Tengo 10 montantes de 3 m y 2 piezas de 3 m para las partes de abajo y encima… Optimiza el uso para
   ambas estructuras». Los dos muros planos se cortan juntos:
    · Montante contra la pared: se atornilla a ella en todo el alto, así que sus dos pedazos van uno arriba del otro, sin solape.
    · Montante del medio: con solape, el mayor que entre en lo que hay, entre 30 y 20 cm.
    · Guías: piso y los tramos que agarran un montante van enteros; se acortan sólo los tramos de techo de las puntas. */
const SOLAPE_MIN = 0.20;
export const SIGLA = { muro1: 'G', muro3: 'C' };
function empaquetar(l, barra) {
  const b = [];
  for (const q of [...l].sort((x, y) => y.len - x.len)) { const u = b.filter((y) => y.sobra >= q.len - 1e-6).sort((x, y) => x.sobra - y.sobra)[0]; if (u) { u.sobra = r4(u.sobra - q.len); u.cortes.push(q); } else b.push({ sobra: r4(barra - q.len), cortes: [q] }); }
  return b;
}
export function planPerfiles(M) {
  const { p } = M, ms = M.lista.filter((m) => SIGLA[m.id]), todos = ms.flatMap((m) => { const l = montantes(m, p); return l.map((q, i) => ({ ...q, sigla: SIGLA[m.id] + (i + 1), borde: i === 0 || i === l.length - 1 })); });
  const partir = (sol, luz) => todos.map((q) => { const largo = q.len > p.barra + 1e-9; return { ...q, solape: largo && !q.borde ? sol : 0, luz: largo && q.borde ? luz : 0, partes: largo ? [p.barra, r4(q.len - p.barra + (q.borde ? -luz : sol))] : [q.len] }; });
  const cortes = (l) => l.flatMap((q) => q.partes.map((len, k) => ({ len, t: q.sigla + (q.partes.length > 1 ? (k ? 'b' : 'a') : '') })));
  // ¿Entran en n barras? Se prueban todas las combinaciones (son menos de diez pedazos), con 1 cm libre por barra.
  const entran = (l, n) => {
    const q = [...l].sort((a, b) => b.len - a.len), b = Array.from({ length: n }, () => ({ sobra: p.barra, cortes: [] }));
    const va = (i) => { if (i === q.length) return true; const vistas = new Set();
      for (const y of b) { if (vistas.has(y.sobra) || y.sobra - q[i].len < 0.01 - 1e-6) continue; vistas.add(y.sobra); const s = y.sobra; y.sobra = r4(s - q[i].len); y.cortes.push(q[i]); if (va(i + 1)) return true; y.sobra = s; y.cortes.pop(); }
      return false; };
    return n > 0 && va(0) ? b.filter((y) => y.cortes.length) : null;
  };
  let plan = null;
  // Cede primero la pieza de arriba de los de PARED (hasta 10 cm de luz en la unión: ahí sostiene el tarugo) y sólo después el solape de los del medio.
  busca: for (let c = Math.round(p.empalme * 100); c >= Math.round(SOLAPE_MIN * 100); c--) for (let k = 0; k <= 20; k++) {
    const l = partir(c / 100, k / 200), t = cortes(l), enteras = t.filter((q) => q.len > p.barra - 0.01), resto = t.filter((q) => q.len <= p.barra - 0.01);
    if (resto.length > 12) break busca;
    const b = resto.length ? entran(resto, p.hayMontantes - enteras.length) : (enteras.length <= p.hayMontantes ? [] : null);
    if (b) { plan = { solape: c / 100, luz: k / 200, piezas: l, barras: [...enteras.map((q) => ({ sobra: r4(p.barra - q.len), cortes: [q] })), ...b] }; break busca; }
  }
  if (!plan) { const l = partir(p.empalme, 0); plan = { solape: p.empalme, luz: 0, piezas: l, barras: empaquetar(cortes(l), p.barra) }; }
  // Guías: se prueban todos los repartos en las barras que hay y se elige el que menos acorta.
  const g = ms.flatMap((m) => { const x = piezas(m, p), n = x.guias.filter((q) => q.desde !== undefined).length; return x.guias.map((q) => {
    const techo = q.desde !== undefined, medio = techo && x.montantes.slice(1, -1).some((y) => y.x > q.desde && y.x < q.hasta), punta = techo && n > 1 && (q.desde === 0 || q.hasta === r4(m.L));
    return { len: q.len, min: punta ? (medio ? Math.min(q.len, 0.30) : Math.min(q.len, 0.08)) : q.len, t: `${SIGLA[m.id]} ${techo ? 'techo' + (n > 1 ? ' ' + (1 + x.guias.filter((y) => y.desde < q.desde).length) : '') : q.nombre.startsWith('trav') ? 'travesaño' : 'piso'}`, desde: q.desde, hasta: q.hasta, izq: q.desde === 0 && n > 1 }; }); });
  const cap = p.barra - 0.01, N = Math.max(1, Math.round(p.hayGuias)); let mejor = null;
  if (g.length <= 10 && N <= 3) for (let k = 0; k < N ** g.length; k++) {
    const b = Array.from({ length: N }, () => []); let v = k; for (const q of g) { b[v % N].push(q); v = Math.floor(v / N); }
    let costo = 0; for (const x of b) { const falta = x.reduce((a, q) => a + q.len, 0) - cap; if (falta <= 0) continue; if (falta > x.reduce((a, q) => a + q.len - q.min, 0) + 1e-9) { costo = Infinity; break; } costo += falta + falta * falta; }
    if (costo < (mejor?.costo ?? Infinity) - 1e-9) mejor = { costo, b };
  }
  const guias = mejor ? mejor.b.map((x) => {
    let falta = Math.max(0, r4(x.reduce((a, q) => a + q.len, 0) - cap)); const o = x.map((q) => ({ ...q, ideal: q.len }));
    for (const q of o.sort((a, b) => (b.len - b.min) - (a.len - a.min))) { const c = Math.min(falta, q.len - q.min); q.len = r4(q.len - c); falta = r4(falta - c); if (c > 0 && q.izq) q.desde = r4(q.hasta - q.len); }
    return { sobra: r4(p.barra - o.reduce((a, q) => a + q.len, 0)), cortes: o.sort((a, b) => b.len - a.len) };
  }) : empaquetar(g.map((q) => ({ ...q, ideal: q.len })), p.barra);
  return { solape: plan.solape, luz: plan.luz, piezas: plan.piezas, montantes: plan.barras, guias, alcanza: plan.barras.length <= p.hayMontantes && guias.length <= N, faltanMontantes: Math.max(0, plan.barras.length - p.hayMontantes), faltanGuias: Math.max(0, guias.length - N) };
}

/** Lo que se mide en obra ANTES de cortar: la clave (con .N si es una lista), qué es y qué cambia si da distinto. Todo se escribe en centímetros. */
export const MEDIDAS = [
  { k: 'anchoM1', muro: 1, t: 'Ancho, abajo, al medio y arriba (la menor)', cambia: 'guías, montante G5 y ancho de las placas 3 y 4' },
  { k: 'alturaM1', muro: 1, t: 'Alto, en las dos puntas y al medio (la menor)', cambia: 'largo de los montantes y franja de arriba' },
  { k: 'tirM1.0', muro: 1, t: 'De la pared izquierda al tirante 1', cambia: 'lugar del montante G2 y muesca de la placa 2' },
  { k: 'tirM1.1', muro: 1, t: 'De la pared izquierda al tirante 2', cambia: 'guía de techo y muesca de la placa 4' },
  { k: 'tirM1.2', muro: 1, t: 'De la pared izquierda al tirante 3', cambia: 'guía de techo y muesca de la placa 4' },
  { k: 'tirZ', muro: 1, t: 'Del piso a la cara de abajo de los tirantes', cambia: 'hondo de las muescas de arriba' },
  { k: 'cerchaX', muro: 1, t: 'De la pared izquierda a la cercha', cambia: 'muesca de la cercha' },
  { k: 'cerchaZ', muro: 1, t: 'Del piso a la cara de abajo de la cercha', cambia: 'dónde se parte la placa 4' },
  { k: 'cerchaAlto', muro: 1, t: 'Alto del palo de la cercha', cambia: 'muesca de la cercha' },
  { k: 'anchoM3', muro: 3, t: 'Ancho, abajo, al medio y arriba (la menor)', cambia: 'guías y ancho de las placas' },
  { k: 'alturaM3', muro: 3, t: 'Alto, en las dos puntas y al medio (la menor)', cambia: 'largo de los montantes y franja de arriba' },
];
/** El valor con el que se está calculando esa medida, en metros. */
export function medida(k, X) { const [a, i] = k.split('.'); if (k === 'tirZ') return X.p.tirZ || X.m1.aberturas.find((y) => y.tipo === 'muesca').z0; return i === undefined ? X.p[a] : X.p[a][i]; }

const area = (m) => {
  const bruta = ((m.hI + m.hD) / 2) * m.L;
  return r4(bruta - m.aberturas.reduce((s, a) => s + a.w * (a.z1 - a.z0), 0));
};

/** Cálculo completo de un muro. */
export function calcularMuro(m, p, esp) {
  const pz = piezas(m, p);
  const g = pz.guias.map((x) => x.len);
  const a = area(m);
  const perim = r4(m.L + pz.largoTecho + m.hI + m.hD);       // lo que se fija a piso, techo y paredes laterales
  return {
    id: m.id, nombre: m.nombre, area: a, perimetro: perim, largoTecho: pz.largoTecho,
    nMontantes: pz.montantes.length, corridos: pz.montantes.filter((x) => x.corrido).length,
    montantes: pz.montantes, guias: pz.guias, placas: placas(m, p), pet: tirasPet(m, p),
    perfilGuia: cortes(g, p.barra, p.empalme),
    perfilMontante: cortes(pz.montantes.map((x) => x.len), p.barra, p.empalme),
    fijaciones: Math.ceil(perim / p.sep) + 4,
    tornillosPerfil: pz.montantes.length * 4 + m.aberturas.length * 4 + pz.montantes.filter((x) => x.corto).length * 8,
  };
}

/** Lista de materiales de todos los muros: una fila por material con la cantidad de cada uno. */
export function materiales(pIn = {}) {
  const M = muros(pIn), p = M.p;
  const c = M.lista.map((m) => calcularMuro(m, p, M.esp));
  const col = (f) => c.map(f);
  const suma = (a) => a.reduce((s, x) => s + x, 0);
  // Los muros 1 y 3 comparten barras: el total es el del plan y se reparte por ancho.
  const plan = planPerfiles(M), parte = (n) => { const a = Math.max(1, Math.round(n * M.m1.L / (M.m1.L + M.m3.L))); return [a, Math.max(0, n - a)]; };
  const repartidas = (n, i2) => { const [a, b] = parte(n); return [a, i2, b]; };
  // Placas enteras según el despiece de cada muro, no por superficie.
  const nPlacas = col((x) => x.placas.enteras);
  const filas = [
    { clave: 'guia48', rubro: 'Estructura', nombre: 'Guía de acero galvanizado 48 mm', unidad: `barra de ${p.barra} m`,
      por: repartidas(plan.guias.length, c[1].perfilGuia.barras), nota: 'Piso y techo. Los muros 1 y 3 se cortan juntos. Pedir con los montantes del mismo calibre.' },
    { clave: 'montante48', rubro: 'Estructura', nombre: 'Montante de acero galvanizado 48 mm', unidad: `barra de ${p.barra} m`,
      por: repartidas(plan.montantes.length, c[1].perfilMontante.barras), nota: `Alturas de hasta ${r4(Math.max(...c.flatMap((x) => x.montantes.map((y) => y.len))))} m: pasan de la barra, se empalman con ${p.empalme * 100} cm de solape (preguntar si hay de 4 m).` },
    { clave: 'pet50', rubro: 'Aislación', nombre: 'Lã de PET 50 mm (rellena el perfil de 48 mm)', unidad: 'm²',
      por: col((x) => Math.ceil(x.pet.reduce((t, y) => t + y.alto * PET_ANCHO, 0) - 1e-9)), nota: 'Rollo o manta de 60 cm de ancho: una tira entera por cada espacio entre montantes.' },
    { clave: 'placa125', rubro: 'Cierre', nombre: `Placa de yeso estándar 12,5 mm (${p.placaAncho} × ${p.placaAlto} m)`, unidad: 'placa',
      por: nPlacas, nota: `${p.capas} capa(s) en la cara a la vista, según el despiece del plano. No incluye repuesto: sumá una. Si el cliente prefiere RU/RF por humedad, otra fila.` },
    { clave: 'tornillo25', rubro: 'Fijaciones', nombre: 'Tornillo punta aguja placa-perfil 25 mm', unidad: 'un',
      por: col((x) => Math.ceil(x.area * p.capas * 25 * 1.05)), nota: 'Unos 25 por m² de placa.' },
    { clave: 'tornillo13', rubro: 'Fijaciones', nombre: 'Tornillo punta aguja perfil-perfil 13 mm (cabeza lenteja)', unidad: 'un',
      por: col((x) => Math.ceil(x.tornillosPerfil * 1.1)), nota: '4 por unión de perfil.' },
    { clave: 'bucha', rubro: 'Fijaciones', nombre: 'Bucha con tornillo para piso, techo y paredes laterales', unidad: 'un',
      por: col((x) => x.fijaciones), nota: 'Una cada 60 cm del perímetro, sólo en lo que toca la obra existente; NUNCA al otro muro.' },
    { clave: 'banda', rubro: 'Aislación', nombre: 'Banda acústica autoadhesiva (bajo cada guía y montante de borde)', unidad: 'm',
      por: col((x) => Math.ceil(x.perimetro * 1.05)), nota: 'Desacopla el perfil de la estructura: es la que corta la vibración.' },
    { clave: 'sellador', rubro: 'Aislación', nombre: 'Sellador acústico en cartucho', unidad: 'cartucho',
      por: col((x) => Math.ceil(x.perimetro / 8)), nota: 'Cordón en todo el perímetro y en las muescas de los tirantes.' },
    { clave: 'cinta', rubro: 'Terminación', nombre: 'Cinta de papel para juntas', unidad: 'm',
      por: col((x) => Math.ceil(x.area * 1.5)), nota: 'Unos 1,5 m por m².' },
    { clave: 'masilla', rubro: 'Terminación', nombre: 'Masilla para juntas', unidad: 'kg',
      por: col((x) => Math.ceil(x.area * p.capas * 0.6)), nota: 'Unos 0,6 kg por m².' },
  ];
  for (const f of filas) { f.cantidad = suma(f.por); f.proveedor = 'Artplac'; }
  return { ...M, c, plan, filas };
}

// ═══ Plata, pedido, stock ═══════════════════════════════════════════════
export const ESTADOS_PEDIDO = ['por_pedir', 'pedido', 'respondido', 'cotizado', 'sin_respuesta', 'descartado'];
export const ETIQUETA_PEDIDO = {
  por_pedir: 'Por pedir', pedido: 'Pedido enviado', respondido: 'Respondió', cotizado: 'Con precio',
  sin_respuesta: 'Sin respuesta', descartado: 'Descartado'
};

/** El estado de un pedido sólo avanza (no vuelve a «por pedir»); descartar y sin respuesta valen en cualquier momento. */
export const puedePasar = (de, a) => {
  if (!ESTADOS_PEDIDO.includes(a) || de === a) return false;
  if (a === 'descartado' || a === 'sin_respuesta') return true;
  return ESTADOS_PEDIDO.indexOf(a) > ESTADOS_PEDIDO.indexOf(de) && de !== 'descartado';
};

/** Un precio sólo se anota con número y moneda; si no, no hay precio. */
export function leerPrecio(x) {
  const precio = Number(x?.precio);
  if (!Number.isFinite(precio) || precio <= 0 || !x?.moneda) return null;
  return { precio, moneda: String(x.moneda).toUpperCase() };
}

/** Presupuesto por moneda: sólo suma lo que tiene precio; lo que no, queda dicho. Nunca mezcla monedas. */
export function presupuesto(filas, precios = {}) {
  const porMoneda = {}, sinPrecio = [];
  for (const f of filas) {
    const pr = leerPrecio(precios[f.clave]);
    if (!pr) { sinPrecio.push(f.clave); continue; }
    f.precio = pr; f.total = Math.round(pr.precio * f.cantidad * 100) / 100;
    porMoneda[pr.moneda] = Math.round(((porMoneda[pr.moneda] ?? 0) + f.total) * 100) / 100;
  }
  return { porMoneda, sinPrecio };
}

/** Stock de pedidos: lo pedido, lo recibido y lo que falta de cada material. */
export function stock(filas, recibido = {}) {
  return filas.map((f) => {
    const rec = Math.max(0, Number(recibido[f.clave]) || 0);
    return { clave: f.clave, pedir: f.cantidad, recibido: rec, falta: Math.max(0, f.cantidad - rec), completo: rec >= f.cantidad };
  });
}

/** Gastos reales por moneda. Un gasto sin monto o sin moneda no entra. */
export function gastado(gastos = []) {
  const t = {};
  for (const g of gastos) {
    const m = Number(g?.monto);
    if (!Number.isFinite(m) || m <= 0 || !g?.moneda) continue;
    const k = String(g.moneda).toUpperCase();
    t[k] = Math.round(((t[k] ?? 0) + m) * 100) / 100;
  }
  return t;
}

/** Presupuestado contra gastado, por moneda. */
export function control(presu, gast) {
  const out = {};
  for (const k of new Set([...Object.keys(presu), ...Object.keys(gast)])) {
    const a = presu[k] ?? 0, b = gast[k] ?? 0;
    out[k] = { presupuestado: a, gastado: b, diferencia: Math.round((a - b) * 100) / 100 };
  }
  return out;
}

/** Texto del pedido de presupuesto para el proveedor (portugués). Lo envía Mauro; Claude no escribe a proveedores. */
export function textoPedido(filas, p) {
  const l = filas.map((f) => `• ${f.nombre}: ${f.cantidad} ${f.unidad}`).join('\n');
  return `Olá! Tudo bem? Estou reformando uma pousada em Canasvieiras (Florianópolis) e preciso de um orçamento para a construção de 3 paredes falsas de drywall, autoportantes, para isolamento acústico (perfis de 48 mm, 1 placa de gesso standard de 12,5 mm, lã de PET de 50 mm dentro do perfil).\n\nLista estimada (confirmem as medidas na entrega):\n${l}\n\nPerguntas: 1) têm montantes de 4 m (algumas paredes passam de 3,6 m de altura)? 2) têm lã de PET 50 mm, fita/banda acústica e selante acústico? 3) fazem entrega em Canasvieiras e qual o prazo e o valor do frete? 4) o orçamento pode vir com preço unitário por item?\n\nObrigado!`;
}
