// Banco de interno/instagram-core.js — sin red ni npm:  node netlify/pruebas/instagram.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import * as I from "../../interno/instagram-core.js";
let ok = 0, mal = 0;
const t = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + " — " + e.message); } };
const N = "https://res.cloudinary.com/dnwfu8ffn/", F = N + "image/upload/f_auto,q_auto,w_2000/v12/foto.jpg", V = N + "video/upload/q_auto,vc_h264,w_1280,c_limit/v12/video.mp4";
t("la foto sale en JPG, recortada, sin las transformaciones viejas", () => {
  assert.equal(I.paraPublicar(F), N + "image/upload/c_fill,g_auto,ar_4:5,w_1080/q_90,f_jpg/v12/foto.jpg");
  assert.match(I.paraPublicar(F, "3:2"), /ar_3:2/); assert.match(I.paraPublicar(F, "raro"), /ar_4:5/);
  assert.equal(I.paraPublicar(N + "image/upload/v1/a_b/c.jpg"), N + "image/upload/c_fill,g_auto,ar_4:5,w_1080/q_90,f_jpg/v1/a_b/c.jpg");
});
t("el video sale como está; su miniatura es un cuadro", () => { assert.equal(I.paraPublicar(V), V); assert.equal(I.miniatura(V), N + "video/upload/so_1,c_limit,w_500,q_auto/v12/video.jpg"); });
t("bajar agrega el adjunto adelante", () => { assert.match(I.paraBajar(F), /upload\/fl_attachment\/c_fill/); assert.match(I.paraBajar(V), /upload\/fl_attachment\/q_auto/); assert.equal(I.nombreArchivo(V, 1), "casaverde-2.mp4"); });
t("sólo entran archivos de nuestra nube", () => { assert.deepEqual(I.leerPosteo({ medios: ["javascript:1", "https://otra.com/x.jpg", F + '"x', F] }, "a").medios, [F]); assert.equal(I.leerPosteo({ medios: Array(14).fill(F) }).medios.length, 10); });
t("sin nada, no rompe", () => { const p = I.leerPosteo(undefined, "x"); assert.equal(p.estado, "material"); assert.equal(p.forma, "4:5"); });
t("no sale sin foto, sin texto ni con más de 5 hashtags", () => {
  const p = { medios: [F], texto: "Hola #uno #dos #três #cuatro #cinco" }; assert.equal(I.porQueNo(p), "");
  assert.match(I.porQueNo({ ...p, medios: [] }), /foto/); assert.match(I.porQueNo({ ...p, texto: "  " }), /texto/); assert.match(I.porQueNo({ ...p, texto: p.texto + " #seis" }), /5/);
});
t("aprueba sólo un administrador; quien edita el contenido puede devolverlo", () => { assert.ok(I.puedePasar("aprobar", "aprobado", true)); assert.ok(!I.puedePasar("aprobar", "aprobado", false)); assert.ok(I.puedePasar("aprobar", "material", false)); assert.ok(!I.puedePasar("aprobado", "material", false)); });
t("lo que espera va de lo más viejo a lo nuevo; lo publicado, al revés", () => {
  const l = [{ id: 1, estado: "aprobar", creadoEn: 5 }, { id: 2, estado: "aprobar", creadoEn: 3 }, { id: 3, estado: "publicado", atendidoEn: 1 }, { id: 4, estado: "publicado", atendidoEn: 9 }];
  assert.deepEqual(I.deEstado(l, "aprobar").map((x) => x.id), [2, 1]); assert.deepEqual(I.deEstado(l, "publicado").map((x) => x.id), [4, 3]);
});
t("los límites del motor son los de la regla, y la pantalla está en el menú y en el shell", () => {
  const l = (f) => fs.readFileSync(new URL("../../interno/" + f, import.meta.url), "utf8"), r = l("firestore.rules");
  assert.match(r, /get\('texto', ''\)\.size\(\) <= 2200/); assert.match(r, /medios\.size\(\) <= 10/); for (const e of I.ESTADOS) assert.ok(r.includes("'" + e + "'"));
  assert.match(l("nucleo.js"), /id: 'instagram'/); assert.match(l("sw.js"), /instagram-core\.js/);
});
t("el texto sobre la foto viaja con ella, se corrige y se saca", () => {
  const a = I.conRotulo(F, "Hola, 50% / más 🌿", "arriba"); assert.ok(I.medioValido(a)); assert.deepEqual(I.rotuloDe(a), { url: F, texto: "Hola, 50% / más", lugar: "arriba" });
  assert.match(I.paraPublicar(a), /l_text:Montserrat_66_bold_center:Hola%252C%252050%2525%2520%252F%2520m%25C3%25A1s,co_white/); assert.match(I.paraPublicar(a), /g_north,y_80\/q_90,f_jpg\/v12\/foto\.jpg$/);
  assert.match(I.miniatura(a), /l_text/); assert.equal(I.conRotulo(a, "Otro").split("#").length, 2); assert.equal(I.conRotulo(a, "  "), F); assert.equal(I.conRotulo(V, "x"), V);
  assert.ok(I.medioValido(I.conRotulo(F, "ñ'\"<b>(x)*!".repeat(9), "raro"))); assert.equal(I.rotuloDe(F + "#abajo:%E0%A4%A").texto, "");
});
t("el texto se corta como en Instagram", () => { assert.deepEqual(I.recortado("Corto"), { texto: "Corto", sigue: false }); assert.deepEqual(I.recortado("Uno\n\nDos"), { texto: "Uno", sigue: true }); assert.ok(I.recortado("palabra ".repeat(40)).texto.length <= 125); });
console.log(`\n${ok} pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
