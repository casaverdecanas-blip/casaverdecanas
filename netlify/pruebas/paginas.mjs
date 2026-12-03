// netlify/pruebas/paginas.mjs — Banco de las páginas públicas por alojamiento (alojamiento-1, 3-dic-2026), sin red ni npm.
//   node netlify/pruebas/paginas.mjs
// Lo que importa: cada alojamiento tiene SU página (título, descripción, canonical y h1 propios), el texto fijo no escribe precios
// ni cantidades (eso lo trae alojamiento.js de la base), las cuatro comparten cabecera y pie, el sitemap las lista (y a
// opiniones.html, que faltaba), la portada y las cuatro se enlazan entre sí, y el JS parsea como módulo.
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const raiz = new URL("../../", import.meta.url).pathname;
const leer = (f) => fs.readFileSync(raiz + f, "utf8");
const DOMINIO = "https://casaverdecanas.com.br/";
// id del documento de `cabanas/` → su página. Es la MISMA lista que FICHAS de index.html.
const PAGINAS = {
  c1: "alquiler-cabana-vista-bosque.html", c2: "alquiler-loft-terraza.html",
  c3: "alquiler-departamento-familias.html", c4: "alquiler-studio-tiny-house.html",
};

let pasadas = 0, fallidas = 0;
const prueba = async (n, f) => { try { await f(); pasadas++; console.log("  ✓ " + n); }
  catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const meta = (h, re) => (h.match(re) || [])[1];
const bloque = (h, re) => { const m = h.match(re); assert.ok(m, "no está: " + re); return m[0]; };

const htmls = Object.fromEntries(Object.entries(PAGINAS).map(([id, a]) => [id, leer(a)]));

await prueba("cada alojamiento tiene su archivo, su data-cab y su canonical propio", () => {
  for (const [id, a] of Object.entries(PAGINAS)) {
    const h = htmls[id];
    assert.equal(meta(h, /<body data-cab="([^"]+)"/), id, a);
    assert.equal(meta(h, /<link rel="canonical" href="([^"]+)"/), DOMINIO + a, a);
    assert.equal(meta(h, /<meta property="og:url" content="([^"]+)"/), DOMINIO + a, a);
    assert.match(h, /<html lang="es">/);
  }
});

await prueba("título, descripción y h1 son propios de cada página (nunca repetidos) y entran en un resultado de búsqueda", () => {
  const titulos = new Set(), descs = new Set(), h1s = new Set();
  for (const [id, a] of Object.entries(PAGINAS)) {
    const h = htmls[id];
    const ti = meta(h, /<title>([^<]+)<\/title>/), de = meta(h, /<meta name="description" content="([^"]+)"/);
    assert.ok(ti && ti.length <= 70, a + ": título " + (ti || "").length);
    assert.ok(de && de.length >= 90 && de.length <= 175, a + ": descripción " + (de || "").length);
    assert.ok(/Canasvieiras/.test(ti) && /Casa Verde Canas/.test(ti), a + ": el título dice dónde y de quién");
    assert.equal((h.match(/<h1[ >]/g) || []).length, 1, a + ": un solo h1");
    titulos.add(ti); descs.add(de); h1s.add(meta(h, /<h1>([^<]+)<\/h1>/));
  }
  assert.equal(titulos.size, 4); assert.equal(descs.size, 4); assert.equal(h1s.size, 4);
});

await prueba("el JSON-LD parsea, apunta a la misma dirección y trae la miga", () => {
  for (const [id, a] of Object.entries(PAGINAS)) {
    const j = JSON.parse(meta(htmls[id], /<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/));
    const g = j["@graph"];
    const miga = g.find((x) => x["@type"] === "BreadcrumbList");
    assert.equal(miga.itemListElement[1].item, DOMINIO + a);
    const casa = g.find((x) => x["@type"] !== "BreadcrumbList");
    assert.equal(casa.url, DOMINIO + a);
    assert.equal(casa.containedInPlace["@type"], "LodgingBusiness");
    assert.ok(casa.containedInPlace.geo.latitude < 0 && casa.containedInPlace.geo.longitude < 0);
  }
});

await prueba("el texto fijo no escribe precios ni cantidades: eso viene de la base", () => {
  for (const [id, a] of Object.entries(PAGINAS)) {
    const visible = htmls[id].replace(/<script[\s\S]*?<\/script>/g, "").replace(/<style[\s\S]*?<\/style>/g, "");
    assert.ok(!/R\$|reales|\bBRL\b/i.test(visible), a + ": un precio escrito a mano");
    assert.ok(!/\b\d+\s*(personas|huéspedes|dormitorios|baños|m2|m²)\b/i.test(visible), a + ": una cantidad escrita a mano");
  }
});

await prueba("las cuatro comparten cabecera, pie y estructura (salen del mismo molde)", () => {
  const partes = (h) => ({
    cab: bloque(h, /<header>[\s\S]*?<\/header>/).replace(/c[1-4]/g, "cX"),
    pie: bloque(h, /<footer>[\s\S]*?<\/footer>/),
    css: meta(h, /<link rel="stylesheet" href="([^"]+)"/), js: meta(h, /<script type="module" src="([^"]+)"/),
  });
  const base = partes(htmls.c1);
  for (const id of ["c2", "c3", "c4"]) assert.deepEqual(partes(htmls[id]), base, id);
  assert.match(base.css, /^\.\/alojamiento\.css\?v=alojamiento-\d+$/); assert.match(base.js, /^\.\/alojamiento\.js\?v=alojamiento-\d+$/);
});

await prueba("cada página enlaza a las otras tres, a la portada con su alojamiento y a la consulta; todo relativo", () => {
  for (const [id, a] of Object.entries(PAGINAS)) {
    const h = htmls[id];
    for (const [o, b] of Object.entries(PAGINAS)) assert.equal(h.includes(`href="./${b}"`), o !== id, `${a} → ${b}`);
    assert.ok(h.includes(`href="./?c=${id}"`), a + ": ver fechas");
    assert.ok(!/href="https?:\/\/casaverdecanas/.test(h.split("</head>")[1]), a + ": enlaces propios absolutos en el cuerpo (el canonical sí es absoluto)");
  }
});

await prueba("sitemap.xml lista la portada, las páginas, opiniones y cada alojamiento, y cada dirección existe como archivo", () => {
  const locs = [...leer("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const a of ["", "la-casa.html", "opiniones.html", "recuerdos.html", ...Object.values(PAGINAS)]) assert.ok(locs.includes(DOMINIO + a), "falta " + a);
  assert.equal(new Set(locs).size, locs.length, "una dirección repetida");
  for (const l of locs) { const f = l.slice(DOMINIO.length) || "index.html"; assert.ok(fs.existsSync(raiz + f), "no existe " + f); }
  assert.ok(!locs.some((l) => /interno/.test(l)), "el panel no va al sitemap");
});

await prueba("la portada enlaza cada alojamiento (en su tarjeta y en el pie) con la misma lista", () => {
  const idx = leer("index.html");
  const mapa = bloque(idx, /const FICHAS = \{[\s\S]*?\};/);
  for (const [id, a] of Object.entries(PAGINAS)) {
    assert.ok(mapa.includes(`${id}: './${a}'`), "FICHAS no tiene " + id);
    assert.ok(idx.includes(`<a href="./${a}">`), "el pie no enlaza " + a);
  }
  assert.equal([...mapa.matchAll(/c\d: '/g)].length, 4);
});

await prueba("robots.txt no bloquea las páginas y nomina el sitemap", () => {
  const r = leer("robots.txt");
  assert.match(r, /Sitemap:\s*https:\/\/casaverdecanas\.com\.br\/sitemap\.xml/);
  for (const a of Object.values(PAGINAS)) assert.ok(!new RegExp("Disallow:\\s*/" + a.replace(".", "\\.")).test(r), a);
});

await prueba("alojamiento.js parsea como módulo, usa sólo lectura pública (cabanas y config/sitio) y no toca el SDK por su cuenta", () => {
  execFileSync(process.execPath, ["--input-type=module", "--check"], { input: leer("alojamiento.js") });
  const j = leer("alojamiento.js");
  assert.ok(!/gstatic\.com/.test(j), "el único contacto con el SDK es firebase-init.js");
  assert.ok(!/setDoc|addDoc|updateDoc|deleteDoc|writeBatch/.test(j), "esta página no escribe");
  assert.ok(/cabanas/.test(j) && /config/.test(j));
  assert.ok(/await cargarFirebase\(\)/.test(j), "el SDK se pide diferido, dentro de una función");
});

console.log(`\n  ${pasadas} pasadas, ${fallidas} fallidas\n`);
process.exit(fallidas ? 1 : 0);
