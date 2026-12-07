// netlify/pruebas/recuerdos.mjs — Banco del camino del QR: guía (la-casa.html) → libro de visitas (recuerdos.html) → panel de claves
// (interno/recuerdos.html). recuerdos-2 / la-casa-2, 7-dic-2026. Sin red, sin npm y sin navegador:
//   node netlify/pruebas/recuerdos.mjs
// Lo que importa, porque cada punto ya falló una vez:
//  1. recuerdos.html ESPERA al SDK (cargarFirebase) ANTES de verificar la clave. Desde el 15-nov se verificaba antes: `doc` valía
//     undefined, el error se leía como «sin conexión» y NINGUNA clave dejaba escribir un recuerdo (se vio recién al ir a imprimir).
//  2. recuerdos.html está en los tres idiomas con las MISMAS claves, y su aviso legal dice lo que se guarda.
//  3. la-casa.html avisa cuando la clave no sirve, recuerda 45 días renovables y ofrece «Dejar mi recuerdo» arriba.
//  4. El panel de claves sólo acepta una dirección que termine en la-casa.html (con recuerdos.html el QR se saltea la guía) y el pie
//     de la hoja del QR está en los tres idiomas.
//  5. Todo el JS de las tres páginas parsea como módulo.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const raiz = new URL("../../", import.meta.url).pathname;
const leer = (f) => fs.readFileSync(raiz + f, "utf8");
let pasadas = 0, fallidas = 0;
const prueba = async (n, f) => { try { await f(); pasadas++; console.log("  ✓ " + n); }
  catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };

const rec = leer("recuerdos.html"), casa = leer("la-casa.html"), panel = leer("interno/recuerdos.html"), textos = leer("interno/textos-sitio.js");
const modulos = (h) => [...h.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map((m) => m[1]);

await prueba("recuerdos.html espera al SDK ANTES de verificar la clave", () => {
  const js = modulos(rec).join("\n");
  const espera = js.indexOf("await cargarFirebase()");
  const usa = js.indexOf("await verificarClave(");
  assert.ok(espera > 0, "no espera a cargarFirebase()");
  assert.ok(usa > 0, "no verifica la clave");
  assert.ok(espera < usa, "verifica la clave antes de esperar al SDK (doc/getDoc valen undefined)");
  // y sin SDK no se intenta tocar la base: se marca SIN_RED
  assert.match(js, /sdkOk\s*\?\s*await verificarClave\(/);
});

await prueba("recuerdos.html: es / pt / en con las MISMAS claves y ninguna vacía", () => {
  const js = modulos(rec).join("\n");
  const ini = js.indexOf("const TR = {");
  const fin = js.indexOf("\n};", ini) + 3;
  const TR = vm.runInNewContext("(" + js.slice(ini + "const TR = ".length, fin).replace(/;\s*$/, "") + ")");
  const claves = (i) => Object.keys(TR[i]).sort();
  assert.deepEqual(claves("pt"), claves("es"), "pt difiere de es");
  assert.deepEqual(claves("en"), claves("es"), "en difiere de es");
  for (const i of ["es", "pt", "en"]) for (const [k, v] of Object.entries(TR[i])) assert.ok(String(v).trim(), i + "." + k + " vacío");
  // lo que el HTML pide con data-r / data-r-ph existe
  const pedidas = new Set([...rec.matchAll(/data-r(?:-ph)?="([^"]+)"/g)].map((m) => m[1]));
  for (const k of pedidas) assert.ok(k in TR.es, "data-r=\"" + k + "\" no está en el diccionario");
  // un código de puerta (CODIGOS) tiene su título y su párrafo
  for (const c of ["SIN_CLAVE", "CLAVE_DESCONOCIDA", "CLAVE_INACTIVA", "CLAVE_VENCIDA", "SIN_RED"]) {
    assert.ok(TR.es[c + "_t"] && TR.es[c + "_p"], "falta " + c);
  }
});

await prueba("el aviso legal dice qué se guarda (nombre, idioma, alojamiento; el mail sólo si se tilda) en los tres idiomas", () => {
  const js = modulos(rec).join("\n");
  const ini = js.indexOf("const TR = {");
  const fin = js.indexOf("\n};", ini) + 3;
  const TR = vm.runInNewContext("(" + js.slice(ini + "const TR = ".length, fin).replace(/;\s*$/, "") + ")");
  assert.match(TR.es.legal, /idioma/i); assert.match(TR.es.legal, /alojamiento/i);
  assert.match(TR.pt.legal, /idioma/i); assert.match(TR.pt.legal, /hospedagem/i);
  assert.match(TR.en.legal, /language/i); assert.match(TR.en.legal, /accommodation/i);
});

await prueba("recuerdos.html: memoria de la clave de 45 días que se renueva al servir", () => {
  assert.match(rec, /const DIAS = 45\b/);
  assert.match(rec, /if \(acceso\.ok\) recordarClave\(acceso\.clave\)/);
});

await prueba("la-casa.html: avisa si la clave no sirve, recuerda 45 días y deja el botón de recuerdos arriba", () => {
  assert.match(casa, /id="avisoClave"/);
  assert.match(casa, /FALLO_CLAVE\s*=\s*true/);
  assert.match(casa, /avisoClave'\)\.hidden = !\(FALLO_CLAVE \|\| EDITAR\)/);
  assert.match(casa, /45 \* 86400000/);
  assert.match(casa, /removeItem\(MEMORIA\)/, "una clave que no sirve se olvida");
  assert.match(casa, /href="\.\/recuerdos\.html"[^>]*>' \+ esc\(t\('casa_libro_btn'\)\)/, "falta el botón de arriba");
  // sin red NO se acusa a la clave: el catch no marca el fallo
  const catchFinal = casa.slice(casa.indexOf("} catch (e) { console.warn('alojamiento'"));
  assert.ok(!/^[^\n]*FALLO_CLAVE\s*=\s*true/.test(catchFinal.split("\n")[0]), "el catch de red no tiene que culpar a la clave");
});

await prueba("textos-sitio.js: casa_clave_t / casa_clave_p en pt, es y en, sin puntos en las claves", () => {
  for (const k of ["casa_clave_t", "casa_clave_p"]) assert.equal((textos.match(new RegExp("'" + k + "'\\s*:", "g")) || []).length, 3, k);
  assert.ok(!/'casa\.[a-z_]+'\s*:/.test(textos), "claves con punto");
  assert.match(casa, /data-t="casa_clave_t"/); assert.match(casa, /data-t="casa_clave_p"/);
});

await prueba("panel «Claves y QR»: la dirección base tiene que terminar en la-casa.html y el pie de la hoja está en tres idiomas", () => {
  assert.match(panel, /const BASE_DEF = 'https:\/\/casaverdecanas\.com\.br\/la-casa\.html'/);
  const m = panel.match(/if \(!(\/\^https\?[^\n]+\/)\.test\(v\)\)/);
  assert.ok(m, "no encuentro el validador de la dirección");
  const re = eval(m[1]);
  assert.ok(re.test("https://casaverdecanas.com.br/la-casa.html"));
  assert.ok(!re.test("https://casaverdecanas.com.br/recuerdos.html"), "recuerdos.html saltearía la guía");
  assert.ok(!re.test("https://casaverdecanas.com.br/"));
  // una dirección vieja guardada en el navegador (recuerdos.html) no manda
  assert.match(panel, /!\/recuerdos\\\.html\$\/\.test\(g\)/);
  const pie = panel.match(/<p class="pie">([^<]*(?:<br>[^<]*)*)<\/p>/)[1];
  assert.match(pie, /Tu alojamiento/); assert.match(pie, /Seu alojamento/); assert.match(pie, /Your stay/);
});

await prueba("el JS de las tres páginas parsea como módulo", () => {
  for (const [n, h] of [["recuerdos.html", rec], ["la-casa.html", casa], ["interno/recuerdos.html", panel]]) {
    const ms = modulos(h); assert.ok(ms.length, n + ": sin módulos");
    for (const j of ms) execFileSync("node", ["--input-type=module", "--check"], { input: j, stdio: ["pipe", "pipe", "pipe"] });
  }
});

console.log(`\n${pasadas} pasan, ${fallidas} fallan`);
process.exit(fallidas ? 1 : 0);
