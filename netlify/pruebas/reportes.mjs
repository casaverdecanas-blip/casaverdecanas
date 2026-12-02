// Banco de «Reportar una falla» con capturas (interno/nucleo.js) y del calendario — sin red ni npm:
//   node netlify/pruebas/reportes.mjs
// Lo que importa (2-dic-2026, Flor y Mauro): un reporte puede llevar hasta tres capturas que se suben AL ENVIAR (no al elegirlas);
// si una no sube no se manda nada; el reporte lleva `imagen` e `imagenes`; el calendario dibuja una barra por cabaña, nunca «+N».
import assert from "node:assert/strict";
import fs from "node:fs";

let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const nu = fs.readFileSync("interno/nucleo.js", "utf8");
const cal = fs.readFileSync("interno/calendario.html", "utf8");
const regla = fs.readFileSync("interno/firestore.rules", "utf8");

prueba("el reporte tiene su lugar para capturas: hasta tres, con el selector de cámara o archivos", () => {
  assert.match(nu, /CV2\.MAX_FOTOS_REPORTE = 3;/);
  assert.match(nu, /id="cv-rep-foto">📎 Agregar captura o foto/);
  assert.match(nu, /CV2\.pedirImagen\(\{ titulo: 'Captura de pantalla o foto del problema' \}\)/, "la misma hoja de siempre (cámara o archivos)");
  assert.match(nu, /data-quitar/, "se pueden sacar");
});
prueba("las capturas se suben AL ENVIAR y, si una falla, no se manda nada", () => {
  const env = nu.slice(nu.indexOf("CV2._enviarReporte = async function"), nu.indexOf("CV2.avisarClaude('casaverde', ref.id)"));
  assert.ok(env.indexOf("subirImagen") > 0 && env.indexOf("subirImagen") < env.indexOf("addDoc(collection(db, 'reportes')"), "sube antes de guardar el reporte");
  assert.match(env, /No se mandó nada/);
  assert.match(env, /\.\.\.\(imagenes\.length \? \{ imagen: imagenes\[0\], imagenes \} : \{\}\)/, "imagen (la primera) + imagenes; sin capturas, nada");
  assert.equal((nu.match(/subirImagen\(fotos\[i\]/g) || []).length, 1);
  // elegir NO sube: el click del botón sólo guarda el archivo
  const elegir = nu.slice(nu.indexOf("hoja.querySelector('#cv-rep-foto').addEventListener"), nu.indexOf("hoja.querySelector('#cv-rep-fotos').addEventListener"));
  assert.ok(!/subirImagen/.test(elegir), "elegir una captura no sube nada");
});
prueba("al abrir la hoja las capturas anteriores no quedan, y la regla de reportes/ no limita los campos (no hay que publicar)", () => {
  assert.match(nu, /CV2\._repFotos = \[\];\s+CV2\._pintarFotosReporte\(\);/);
  const r = regla.slice(regla.indexOf("match /reportes/{id}"), regla.indexOf("match /reportes/{id}") + 600);
  assert.ok(/allow create: if activo\(\)/.test(r) && !/hasOnly|keys\(\)/.test(r));
});
prueba("calendario: una barra por cada cabaña ocupada, en el orden de las cabañas, y nunca «+N»", () => {
  assert.ok(!/slice\(0, *3\)/.test(cal), "ya no se cortan en tres");
  assert.ok(!/'<span class="n">\+'/.test(cal), "ya no hay «+N»");
  assert.match(cal, /activasEn\(fecha\)\.sort\(\(a, b\) => ordenCab\(a\.cabanaId\) - ordenCab\(b\.cabanaId\)\)/);
  assert.match(cal, /const barras = acts\.map\(/);
});

console.log(`\n  ${pasadas} pasan, ${fallidas} fallan\n`);
process.exit(fallidas ? 1 : 0);
