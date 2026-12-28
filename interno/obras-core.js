// ═════════════════════════════════════════════════
//  obras-core.js — los falsos muros de aislación acústica: geometría, cortes, materiales, plata.
//  Sello: obras-3 (28-dic-2026: placa de 1,20 × 1,80 con su despiece y el muro 3, de 95 cm; 26-dic-2026: montantes a módulo de placa y de PET; obras-1, 13-dic-2026). Sin Firebase, sin DOM, sin three.js: lo importan la pantalla (obras.html) y su banco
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

export const SELLO_OBRAS = 'obras-3';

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
  cerchaZ: 2.645, cerchaX: 1.979,
};

const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : d);
const r4 = (n) => Math.round(n * 10000) / 10000;

/** Parámetros de la pantalla sobre los de siempre; lo que no sea un número válido vuelve al de siempre. */
export function parametros(p = {}) {
  const o = { ...PARAMS, m2: { ...PARAMS.m2 }, tirM1: [...PARAMS.tirM1], tirM2: [...PARAMS.tirM2] };
  for (const k of ['perfil', 'placa', 'sep', 'barra', 'empalme', 'holgura', 'desperdicio', 'anchoM1', 'alturaM1', 'anchoM3', 'alturaM3', 'placaAncho', 'placaAlto', 'cerchaZ', 'cerchaX']) {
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
  for (const x of p.tirM1) m1.aberturas.push({ x, w: p.tirB, z0: r4(techo(m1, x) - dm), z1: techo(m1, x), tipo: 'muesca', nombre: 'tirante' });
  m1.aberturas.push({ x: p.cerchaX, w: p.tirB, z0: p.cerchaZ, z1: r4(p.cerchaZ + p.tirH), tipo: 'agujero', nombre: 'cercha (palo horizontal)' });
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
export function modulo(m, p) {
  const paso = p.placaAncho / Math.ceil(p.placaAncho / p.sep - 1e-9), L = m.L;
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
  return M.xs.map((x, i) => ({ x, len: r4(m.techo(x) - p.holgura), junta: M.juntas.includes(x), corrido: i > 0 && i < M.xs.length - 1 && M.pisa(x) }));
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
  // De qué placa sale cada pedazo: los altos juntos, y las tiras del recorte de ancho.
  const lista = [];
  const pedazos = cols.flatMap((c, i) => c.tramos.map((alto, k) => ({ ancho: c.corte, alto, col: i + 1, fila: k + 1 }))).sort((a, b) => b.alto - a.alto);
  for (const q of pedazos) {
    const l = lista.find((y) => y.libre >= q.alto - 1e-9 && y.pedazos[0].ancho === q.ancho) || lista.find((y) => y.libre >= q.alto - 1e-9);
    if (l) { l.libre = r4(l.libre - q.alto); l.pedazos.push(q); } else lista.push({ libre: r4(p.placaAlto - q.alto), pedazos: [q], tiras: [] });
  }
  for (const l of lista) l.huecos = Array(Math.floor((p.placaAncho - Math.max(...l.pedazos.map((q) => q.ancho)) + 1e-6) / (TIRA + 0.004))).fill(p.placaAlto);
  for (const t of [...tiras].sort((a, b) => b - a)) {
    let l = lista.find((y) => y.huecos.some((h) => h >= t - 1e-9));
    if (!l) lista.push(l = { libre: 0, pedazos: [], tiras: [], huecos: Array(Math.floor(p.placaAncho / (TIRA + 0.004))).fill(p.placaAlto) });
    const k = l.huecos.findIndex((h) => h >= t - 1e-9); l.huecos[k] = r4(l.huecos[k] - t); l.tiras.push(t);
  }
  return { cols, tiras, lista, enteras: lista.length * p.capas };
}

/** Las tiras de aislante de 60 cm: con el lomo de cada montante hacia la derecha, cuánto hay de lomo a lomo y a cuánto se corta. */
export const PET_ANCHO = 0.60;
export function tirasPet(m, p) {
  const xs = modulo(m, p).xs, n = xs.length - 1, lomo = (i) => (i === 0 || i === n ? xs[i] : xs[i] + ALA / 2);
  return xs.slice(1).map((_, i) => {
    const luz = r4(lomo(i + 1) - lomo(i)), entera = luz > PET_ANCHO - 0.03;
    return { luz, ancho: entera ? PET_ANCHO : r4(luz + 0.01), entera, alto: r4(Math.max(m.techo(xs[i]), m.techo(xs[i + 1])) + 0.01) };
  });
}

/** Piezas de perfil de un muro: guías (piso, techo, cierres de aberturas) y montantes. */
export function piezas(m, p) {
  const ms = montantes(m, p);
  const largoTecho = Math.hypot(m.L, m.hD - m.hI);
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
    tornillosPerfil: pz.montantes.length * 4 + m.aberturas.length * 4,
  };
}

/** Lista de materiales de todos los muros: una fila por material con la cantidad de cada uno. */
export function materiales(pIn = {}) {
  const M = muros(pIn), p = M.p;
  const c = M.lista.map((m) => calcularMuro(m, p, M.esp));
  const col = (f) => c.map(f);
  const suma = (a) => a.reduce((s, x) => s + x, 0);
  // Placas enteras según el despiece de cada muro, no por superficie.
  const nPlacas = col((x) => x.placas.enteras);
  const filas = [
    { clave: 'guia48', rubro: 'Estructura', nombre: 'Guía de acero galvanizado 48 mm', unidad: `barra de ${p.barra} m`,
      por: col((x) => x.perfilGuia.barras), nota: 'Piso, techo y cierre de cada abertura. Pedir con los montantes del mismo calibre.' },
    { clave: 'montante48', rubro: 'Estructura', nombre: 'Montante de acero galvanizado 48 mm', unidad: `barra de ${p.barra} m`,
      por: col((x) => x.perfilMontante.barras), nota: `Alturas de hasta ${r4(Math.max(...c.flatMap((x) => x.montantes.map((y) => y.len))))} m: pasan de la barra, se empalman con ${p.empalme * 100} cm de solape (preguntar si hay de 4 m).` },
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
  return { ...M, c, filas };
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
