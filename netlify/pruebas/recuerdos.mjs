// netlify/pruebas/recuerdos.mjs — Banco del camino del QR: guía (la-casa.html) → libro de visitas (recuerdos.html) → panel de claves
// (interno/recuerdos.html). recuerdos-2 / la-casa-2, 7-dic-2026; la-casa-3 / recuerdos-3, 7-dic-2026 (pestañas, parrillero,
// permiso Huéspedes). Sin red, sin npm y sin navegador:
//   node netlify/pruebas/recuerdos.mjs
// Lo que importa, porque cada punto ya falló una vez:
//  1. recuerdos.html ESPERA al SDK (cargarFirebase) ANTES de verificar la clave. Desde el 15-nov se verificaba antes: `doc` valía
//     undefined, el error se leía como «sin conexión» y NINGUNA clave dejaba escribir un recuerdo (se vio recién al ir a imprimir).
//  2. recuerdos.html está en los tres idiomas con las MISMAS claves, y su aviso legal dice lo que se guarda.
//  3. la-casa.html avisa cuando la clave no sirve, recuerda 45 días renovables y ofrece «Dejar mi recuerdo» arriba.
//  4. El panel de claves sólo acepta una dirección que termine en la-casa.html (con recuerdos.html el QR se saltea la guía) y el pie
//     de la hoja del QR está en los tres idiomas.
//  5. Todo el JS de las tres páginas parsea como módulo.
//  6. (la-casa-3) La guía va en pestañas; el libro de visitas está en la bienvenida; cada texto nuevo existe en los tres idiomas.
//  7. (la-casa-3) El turno del parrillero es PÚBLICO y la clave del QR NO va en él: viaja en parrillero_claves/ en el MISMO lote,
//     y liberar borra los dos. La regla lo exige igual (reglas-huespedes.mjs, en el emulador).
//  8. (la-casa-3) El panel entra con Huéspedes, Reservas o Contenido —como atiendeHuespedes() de las reglas— y las claves del QR
//     siguen siendo de Contenido o Huéspedes.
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
const reglas = leer("interno/firestore.rules"), nucleo = leer("interno/nucleo.js");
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

await prueba("la-casa.html: avisa si la clave no sirve, recuerda 45 días y el libro de visitas está en la bienvenida", () => {
  assert.match(casa, /id="avisoClave"/);
  assert.match(casa, /FALLO_CLAVE\s*=\s*true/);
  assert.match(casa, /avisoClave'\)\.hidden = !\(FALLO_CLAVE \|\| general\(\)\)/);
  assert.match(casa, /45 \* 86400000/);
  assert.match(casa, /removeItem\(MEMORIA\)/, "una clave que no sirve se olvida");
  const inicio = casa.slice(casa.indexOf('data-panel="inicio"'), casa.indexOf('data-panel="alojamiento"'));
  assert.match(inicio, /id="btnLibro" href="\.\/recuerdos\.html"/, "el libro de visitas no está en la bienvenida");
  // sin red NO se acusa a la clave: el catch no marca el fallo
  const catchFinal = casa.slice(casa.indexOf("} catch (e) { console.warn('alojamiento'"));
  assert.ok(!/^[^\n]*FALLO_CLAVE\s*=\s*true/.test(catchFinal.split("\n")[0]), "el catch de red no tiene que culpar a la clave");
});

await prueba("la-casa-5: esconder textos no destapa lo que otra función escondió (el aviso de la clave le salía a todos)", () => {
  const f = casa.slice(casa.indexOf("function ponerOculto("), casa.indexOf("function aplicarOcultos("));
  const ponerOculto = new Function(f + "; return ponerOculto;")();
  const nodo = (hidden) => { const c = new Set(); return { hidden, classList: { contains: (x) => c.has(x), toggle: (x, si) => { si ? c.add(x) : c.delete(x); } } }; };
  const aviso = nodo(true); ponerOculto(aviso, false); assert.equal(aviso.hidden, true, "el aviso escondido tiene que seguir escondido");
  const regla = nodo(false); ponerOculto(regla, true); assert.equal(regla.hidden, true); ponerOculto(regla, false); assert.equal(regla.hidden, false, "lo que se sacó del sitio vuelve");
  assert.doesNotMatch(casa, /\.hidden = (todos|esconder);/);
});

await prueba("la-casa-5: «Lo que ve el huésped» va por el id del alojamiento, nunca por la clave del QR", () => {
  const editor = leer("interno/editar.html"), nucleo = leer("interno/nucleo.js");
  assert.match(nucleo, /id: 'lo-que-ve'.*editar\.html\?p=la-casa\.html&cab=1.*permiso: 'contenido', grupo: 'huespedes'/);
  assert.doesNotMatch(editor, /claves_recuerdos|[?&]k=/);
  assert.match(casa, /if \(EDITAR\) \{ await elegirCabana\(\); return; \}/);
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

await prueba("la-casa-3: las cinco pestañas, cada una con su panel, y los textos nuevos en pt, es y en", () => {
  for (const p of ["inicio", "alojamiento", "espacios", "acuerdo", "casa"]) {
    assert.match(casa, new RegExp('data-p="' + p + '"'), "falta la pestaña " + p);
    assert.match(casa, new RegExp('class="panel[^"]*" data-panel="' + p + '"'), "falta el panel " + p);
  }
  // 22-dic-2026 (Mauro): en el editor se navega como un visitante y se corrige lo que se ve; las pestañas quedan.
  assert.doesNotMatch(casa, /\.cv-ed \.pestanas\s*\{\s*display:\s*none/, "en el editor las pestañas se tienen que ver");
  assert.match(casa, /\.cv-ed \.pestanas button[^{]*\{[^}]*pointer-events:auto/, "en el editor las pestañas se tienen que poder tocar");
  for (const id of ["piscina", "parrillero", "tele"]) assert.match(casa, new RegExp('id="' + id + '"'), "falta #" + id);
  const pedidas = new Set([...casa.matchAll(/data-t="(casa_(?:tab|pile|parr|tv|r_tv|vistazo|at|donde|tel)[a-z0-9_]*)"/g)].map((m) => m[1]));
  assert.ok(pedidas.size >= 15, "pocos textos nuevos: " + pedidas.size);
  for (const k of pedidas) assert.equal((textos.match(new RegExp("'" + k + "'\\s*:", "g")) || []).length, 3, k + " no está en los tres idiomas");
});

await prueba("parrillero: el turno es público y SIN la clave; la clave va aparte, en el mismo lote; liberar borra los dos", () => {
  const parr = fs.readFileSync(new URL("../../interno/parrillero.html", import.meta.url), "utf8");
  assert.match(nucleo, /id: 'parrillero'[^\n]*permiso: \['huespedes', 'reservas', 'contenido'\]/); assert.doesNotMatch(panel, /'parrillero', id/, "el parrillero vive en UNA pantalla");
  assert.doesNotMatch(parr.match(/b\.set\(doc\(db, 'parrillero'[^\n]*/)[0], /clienteNombre|clave/, "el turno es público: sin nombres");
  const js = modulos(casa).join("\n");
  const set = js.match(/b\.set\(doc\(db, 'parrillero', id\), (\{[^}]*\})\)/);
  assert.ok(set, "no encuentro el alta del turno");
  assert.ok(!/clave/i.test(set[1]), "la clave del QR NO puede ir en el documento público");
  assert.match(js, /b\.set\(doc\(db, 'parrillero_claves', id\), \{ clave: CLAVE/);
  assert.match(js, /b\.delete\(doc\(db, 'parrillero', id\)\);\s*b\.delete\(doc\(db, 'parrillero_claves', id\)\)/);
  assert.match(parr, /b\.delete\(doc\(db, 'parrillero', id\)\);\s*b\.delete\(doc\(db, 'parrillero_claves', id\)\)/, "el panel tiene que liberar los dos");
  assert.match(parr, /origen: 'equipo'/, "lo que anota el equipo va con origen 'equipo'");
  // la regla: el público no admite una clave y la de las claves la lee sólo quien atiende
  const pub = reglas.slice(reglas.indexOf("match /parrillero/{id}"), reglas.indexOf("match /parrillero_claves/{id}"));
  assert.ok(pub.includes("hasOnly(['fecha', 'franja', 'cabanaId', 'uid', 'creadoEn', 'origen'])") || /hasOnly\(\['fecha',\s*'franja',\s*'cabanaId',\s*'uid',\s*'creadoEn',\s*'origen'\]\)/.test(pub), "el turno público admite otros campos");
  const priv = reglas.slice(reglas.indexOf("match /parrillero_claves/{id}"));
  assert.match(priv.split("\n").find((l) => /allow read/.test(l)) || "", /allow read: if atiendeHuespedes\(\);/);
});

await prueba("hasta cuándo se quedan: la reserva de hoy, sin sumar las pegadas de otra gente (28-dic: decía 29/01 y se iban el 3)", () => {
  const f = new Function(casa.match(/function finDeEstadia[\s\S]*?\n\}\n/)[0] + "return finDeEstadia")();
  const dep = [["2026-12-20", "2026-12-28"], ["2026-12-28", "2027-01-03"], ["2027-01-03", "2027-01-14"], ["2027-01-14", "2027-01-29"]].map(([d, h]) => ({ d, h }));
  assert.equal(f(dep, "2026-12-28", 18), "2027-01-03"); assert.equal(f(dep, "2026-12-28", 9), "2026-12-28", "a la mañana del cambio, quien se va");
  assert.equal(f(dep, "2026-12-30", 9), "2027-01-03"); assert.equal(f(dep, "2027-02-05", 9), "");
  const loft = [{ d: "2026-12-20", h: "2026-12-28" }, { d: "2026-12-28", h: "2026-12-30", sigue: true }];
  assert.equal(f(loft, "2026-12-22", 9), "2026-12-30", "la misma familia con otra reserva pegada"); assert.equal(f(loft, "2026-12-28", 9), "2026-12-30");
});

await prueba("permiso Huéspedes: existe, abre el panel y no abre las claves con Reservas solo", () => {
  assert.match(nucleo, /id: 'huespedes', label: 'Huéspedes'/);
  assert.match(nucleo, /href: '\.\/recuerdos\.html'[^\n]*permiso: \['huespedes', 'reservas', 'contenido'\]/);
  assert.match(reglas, /function atiendeHuespedes\(\) \{\s*return tiene\('huespedes'\) \|\| tiene\('reservas'\) \|\| tiene\('contenido'\);/);
  assert.match(panel, /CV2\.puedeAlguno\(\['huespedes', 'reservas', 'contenido'\]\)/);
  assert.match(panel, /const VE_CLAVES = CV2\.puedeAlguno\(\['contenido', 'huespedes'\]\)/);
  assert.match(panel, /if \(VE_CLAVES\) await cargarClaves\(\)/);
});

await prueba("recuerdos.html registra el idioma que el huésped ELIGIÓ (es/pt/en), no el del teléfono", () => {
  assert.match(rec, /idioma: \(lang \|\| navigator\.language \|\| ''\)\.slice\(0, 12\)/);
});

await prueba("el JS de las tres páginas parsea como módulo", () => {
  for (const [n, h] of [["recuerdos.html", rec], ["la-casa.html", casa], ["interno/recuerdos.html", panel]]) {
    const ms = modulos(h); assert.ok(ms.length, n + ": sin módulos");
    for (const j of ms) execFileSync("node", ["--input-type=module", "--check"], { input: j, stdio: ["pipe", "pipe", "pipe"] });
  }
});

console.log(`\n${pasadas} pasan, ${fallidas} fallan`);
process.exit(fallidas ? 1 : 0);
