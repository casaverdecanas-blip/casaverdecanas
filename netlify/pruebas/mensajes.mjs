// netlify/pruebas/mensajes.mjs — un mensaje, una sola vez (CV2.avisar, 29-dic-2026). Sin red: base y envíos de mentira.
import assert from "node:assert/strict"; import fs from "node:fs";
const leer = (n) => fs.readFileSync(new URL("../../interno/" + n, import.meta.url), "utf8"), n = leer("nucleo.js");
const trozo = (de, a) => n.slice(n.indexOf(de), n.indexOf(a, n.indexOf(de)));
let ok = 0, mal = 0; const prueba = async (t, f) => { try { await f(); ok++; console.log("  ✓ " + t); } catch (e) { mal++; console.log("  ✗ " + t + "\n    " + e.message); } };
const U = {
  mau: { nombre: "Mauro", activo: true, rol: "admin", email: "m@x", notif: { canalEmail: true, canalWhatsapp: true } },
  mau2: { nombre: "Mauro", activo: true, rol: "admin", email: "m2@x", notif: { canalWhatsapp: true } },
  flor: { nombre: "Florencia", activo: true, rol: "admin", email: "f@x", notif: { canalEmail: true, canalWhatsapp: true } },
  est: { nombre: "Esteban", activo: true, rol: "colaborador", email: "e@x", permisos: {} },
  ex: { nombre: "Ex", activo: false, email: "z@x" }, ana: { nombre: "Ana", activo: true, email: "a@x", notif: { mensaje: false, parrillero: false } } };
const C = { mau: { telefono: "+598 99 000 111", apikey: "k" }, mau2: { telefono: "59899000111", apikey: "k" }, flor: { telefono: "59899000222", apikey: "k" } };
let wa, mail, dejados, falla = false, sinRegla = false;
const CV2 = { usuario: { uid: "yo" }, enviarWhatsApp: async (t, c) => { wa.push(c.telefono.replace(/\D/g, "")); return falla ? { ok: false, motivo: "clave" } : { ok: true }; }, enviarMail: async (a, b, para) => { mail.push(para); return { ok: true }; } };
const foto = (o) => ({ forEach: (f) => Object.entries(o).forEach(([id, d]) => f({ id, data: () => d })) });
new Function("CV2", "getDocs", "collection", "db", "addDoc", "serverTimestamp", "location",
  n.match(/^CV2\.EVENTOS = \[[\s\S]*?^\];/m)[0] + trozo("CV2._cuerpoMail = ", "// ¿A esta persona") + trozo("CV2._leToca = ", "/**") + n.match(/^CV2\.avisar = async function[\s\S]*?^\};/m)[0])(
  CV2, async (c) => foto(c === "usuarios" ? U : C), (_, c) => c, {}, async (c, d) => { if (sinRegla) throw { code: "permission-denied" }; assert.equal(c, "avisos"); dejados[d.uid] = d; }, () => "ahora", { href: "https://x/interno/" });
const correr = async (op) => { wa = []; mail = []; dejados = {}; return CV2.avisar({ texto: "hola", excluir: "yo", enlace: "./parrillero.html", ...op }); };

await prueba("lo que no es importante no va por WhatsApp: queda en Mensajes, sin leer", async () => {
  await correr({ evento: "mensaje" }); assert.deepEqual(wa, []); assert.deepEqual(mail.sort(), ["f@x", "m@x"]);
  assert.deepEqual(Object.keys(dejados).sort(), ["est", "flor", "mau", "mau2"]); assert.ok(Object.values(dejados).every((d) => d.leido === false && d.de === "yo" && d.texto === "hola")); });
await prueba("lo importante va por WhatsApp, un número una vez aunque tenga dos cuentas, y sin repetirlo por correo", async () => {
  await correr({ evento: "parrillero" }); assert.deepEqual(wa.sort(), ["59899000111", "59899000222"]); assert.deepEqual(mail, []);
  assert.equal(dejados.flor.leido, true); assert.equal(dejados.mau.leido, true); });
await prueba("quien no tiene Timón ni prendió nada sólo lo ve en la página", async () => {
  const r = await correr({ evento: "parrillero" }); assert.equal(dejados.est.leido, false); assert.ok(!mail.includes("e@x"));
  assert.ok(r.informe.filter((x) => x.uid === "est" && x.estado === "enviado").every((x) => x.canal === "mensajes")); });
await prueba("si el WhatsApp falla, en Mensajes queda sin leer", async () => { falla = true; await correr({ evento: "parrillero" }); falla = false; assert.equal(dejados.flor.leido, false); });
await prueba("a quien apagó ese aviso, al que se fue y a quien lo hizo no les queda nada; el ensayo no escribe", async () => {
  await correr({ evento: "parrillero", excluir: "est" }); assert.ok(!dejados.ana && !dejados.ex && !dejados.est);
  const r = await correr({ evento: "parrillero", simular: true }); assert.deepEqual([wa, mail, dejados], [[], [], {}]); assert.equal(r.informe.filter((x) => x.canal === "whatsapp" && x.estado === "iría").length, 2); });
await prueba("sin la regla publicada, lo demás sale igual y se dice", async () => { sinRegla = true; const r = await correr({ evento: "parrillero" }); sinRegla = false; assert.equal(wa.length, 2); assert.ok(r.informe.some((x) => x.canal === "mensajes" && x.estado === "falló")); });
await prueba("la forma de lo que se guarda es la de la regla, y sólo el parrillero va por WhatsApp", () => {
  const r = fs.readFileSync(new URL("../../interno/firestore.rules", import.meta.url), "utf8"), b = r.slice(r.indexOf("match /avisos/{id}"));
  assert.deepEqual(Object.keys(dejados.flor || { uid: 1, sitio: 1, tema: 1, texto: 1, creadoEn: 1, leido: 1, de: 1, enlace: 1 }).sort(), [...b.match(/hasOnly\(\[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]).sort());
  assert.deepEqual(CV2.EVENTOS.filter((e) => e.whatsapp).map((e) => e.id), ["parrillero"]); });
await prueba("un recuerdo nuevo ya no sale por WhatsApp", () => assert.doesNotMatch(fs.readFileSync(new URL("../../recuerdos.html", import.meta.url), "utf8"), /notify-whatsapp'/));
console.log(`\n${ok} pasadas, ${mal} fallidas`); process.exit(mal ? 1 : 0);
