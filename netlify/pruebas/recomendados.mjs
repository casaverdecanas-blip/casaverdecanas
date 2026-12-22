// Banco de interno/recomendados-core.js — sin red ni npm:  node netlify/pruebas/recomendados.mjs
// Datos INVENTADOS. Lo que importa: el sitio público muestra sólo lo publicado y con título, agrupado por categoría en su orden;
// una lengua sin traducir cae en otra; los enlaces y fotos que no son http(s) se descartan; subir/bajar renumera dentro de la categoría.
import assert from "node:assert/strict";
import { leerItem, validar, agrupar, mover, ordenNuevo, textoDe, trad, urlValida, paraGuardar, nombreCategoria, dominio, MAX_FOTOS, CATEGORIAS } from "../../interno/recomendados-core.js";
let ok = 0, mal = 0;
const prueba = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + "\n      " + e.message); } };

const D = [
  { id: "a", categoria: "playas", orden: 20, publicado: true, titulo: { es: "Playa Uno" }, texto: { es: "Linda" } },
  { id: "b", categoria: "playas", orden: 10, publicado: true, titulo: { es: "Playa Dos", en: "Beach Two" }, texto: { es: "Tranquila" } },
  { id: "c", categoria: "comer", orden: 10, publicado: false, titulo: { es: "Borrador" }, texto: { es: "x" } },
  { id: "d", categoria: "inventada", orden: 5, publicado: true, titulo: { pt: "Só em português" }, texto: { pt: "Texto" } },
  { id: "e", categoria: "experiencias", orden: 10, publicado: true, titulo: {}, texto: { es: "sin título" } },
];

prueba("el sitio público: sólo lo publicado y con título, por categoría y por orden", () => {
  const g = agrupar(D, { soloPublicados: true });
  assert.deepEqual(g.map((x) => x.cat.id), ["playas", "lugares"]);
  assert.deepEqual(g[0].items.map((i) => i.id), ["b", "a"]);
  assert.deepEqual(g[1].items.map((i) => i.id), ["d"]);          // categoría inventada → «lugares»
});
prueba("el panel ve todas las categorías aunque estén vacías", () => {
  assert.equal(agrupar(D, { soloPublicados: false }).length, CATEGORIAS.length);
});
prueba("una lengua sin traducir cae en otra", () => {
  assert.equal(textoDe({ es: "Hola", en: "Hi" }, "pt"), "Hola");
  assert.equal(textoDe({ pt: "Olá" }, "en"), "Olá");
  assert.equal(textoDe(null, "es"), "");
  assert.equal(nombreCategoria("playas", "en"), "Beaches");
});
prueba("enlaces y fotos: sólo http(s); se recortan y se limitan", () => {
  assert.equal(urlValida("https://ejemplo.com/a"), true); assert.equal(urlValida("javascript:alert(1)"), false); assert.equal(urlValida("//x.com"), false);
  const it = leerItem({ titulo: { es: "x" }, fotos: ["https://a.com/1.jpg", "data:image/png;base64,AAA", ...Array(20).fill("https://a.com/z.jpg")],
    links: [{ texto: "Sitio", url: "https://sitio.com" }, { texto: "Malo", url: "javascript:x" }], mapa: "ftp://m" }, "z");
  assert.equal(it.fotos.length, MAX_FOTOS); assert.equal(it.links.length, 1); assert.equal(it.mapa, "");
  assert.equal(dominio("https://www.sitio.com/x"), "sitio.com");
});
prueba("se valida y se guarda sólo lo de la regla", () => {
  assert.equal(validar(leerItem({ categoria: "playas", titulo: {} }, "q")), "Falta el título (en al menos un idioma).");
  assert.equal(validar(leerItem({ categoria: "playas", titulo: { es: "x" }, publicado: true }, "q")), "Para publicarlo falta el texto.");
  assert.equal(validar(leerItem({ categoria: "playas", titulo: { es: "x" } }, "q")), "");
  assert.deepEqual(Object.keys(paraGuardar(leerItem({ titulo: { es: "x" } }, "q"))).sort(), ["categoria", "comentario", "dato", "fotos", "links", "mapa", "orden", "publicado", "texto", "titulo"]);
  assert.deepEqual(trad({ es: "  hola  ", pt: "", en: "x".repeat(300) }, 120), { es: "hola", en: "x".repeat(120) });
});
prueba("subir y bajar renumera dentro de la categoría y no toca las demás", () => {
  assert.deepEqual(mover(D, "a", -1), [{ id: "a", orden: 10 }, { id: "b", orden: 20 }]);
  assert.deepEqual(mover(D, "b", -1), []);                        // ya es el primero
  assert.deepEqual(mover(D, "a", 1), []);                         // ya es el último
  assert.equal(ordenNuevo(D, "playas"), 30); assert.equal(ordenNuevo(D, "noche"), 10);
});
console.log(`\n${ok} pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
