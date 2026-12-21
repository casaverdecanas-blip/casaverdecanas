// Banco de interno/seguimiento-core.js — sin red ni npm:  node netlify/pruebas/seguimiento.mjs
import assert from "node:assert/strict";
import { taparContactos, promptChat, leerRespuestaIA, leerChat, ordenarChat, extraerInteres, idMensaje, paraSeguir, seguimientoSugerido, mensajeSeguimiento, soloDigitos } from "../../interno/seguimiento-core.js";
let ok = 0, mal = 0;
const prueba = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + "\n     " + e.message.split("\n")[0]); } };
const CHAT = `[17/12, 23:58] +54 9 11 5555-0101: ¡Hola! Vi esta propiedad en Parairnos y me interesa del 17/01/2027 al 27/01/2027 (somos 4). En Parairnos figura a u$s 500 por las 10 noches: https://www.parairnos.com/alquiler/1.html
[17/12, 23:58] +54 9 11 5555-0101: Hola buenas noches
[18/12, 09:11] Casa Verde Canasvieiras: Hola buen día
[18/12, 09:13] Casa Verde Canasvieiras: No tengo disponible en esa fecha
Si tienen flexibilidad puedo ofrecerles 10 noches después del 21 recien
[18/12, 09:13] Casa Verde Canasvieiras: O tengo 8 noches desde el 3 hasta el 12
[18/12, 09:53] +54 9 11 5555-0101: Muchísimas gracias
[18/12, 10:26] Casa Verde Canasvieiras: Merece`;
const HOY = "2026-12-21";
prueba("lee los siete mensajes y une las líneas de continuación", () => {
  const m = leerChat(CHAT, { hoy: HOY });
  assert.equal(m.length, 7);
  assert.match(m[3].texto, /^No tengo disponible en esa fecha\nSi tienen flexibilidad/);
  assert.equal(m[0].cuando, "2026-12-17 23:58");
});
prueba("sin año: lo que sería del futuro es del año anterior", () => {
  assert.equal(leerChat("[30/12, 10:00] Ana: hola", { hoy: "2027-01-02" })[0].cuando, "2026-12-30 10:00");
});
prueba("el contacto es el teléfono (sin nombre) y la casa se reconoce", () => {
  const o = ordenarChat(leerChat(CHAT, { hoy: HOY }));
  assert.equal(o.contacto.telefono, "5491155550101"); assert.equal(o.contacto.nombre, "");
  assert.deepEqual(o.mensajes.map((x) => x.de), ["cliente", "cliente", "casa", "casa", "casa", "cliente", "casa"]);
});
prueba("si el chat trae nombre, es el nombre", () => {
  const o = ordenarChat(leerChat("[1/12, 10:00] Mayra López: hola\n[1/12, 10:05] Casa Verde Canasvieiras: hola", { hoy: HOY }));
  assert.equal(o.contacto.nombre, "Mayra López"); assert.equal(o.contacto.telefono, "");
});
prueba("sugiere fechas y personas del primer mensaje", () => {
  const o = ordenarChat(leerChat(CHAT, { hoy: HOY }));
  assert.deepEqual(extraerInteres(o.mensajes, { hoy: HOY }), { desde: "2027-01-17", hasta: "2027-01-27", personas: 4, canal: "parairnos" });
});
prueba("pegar dos veces el mismo chat da los mismos ids (no duplica) y uno nuevo se suma", () => {
  const a = ordenarChat(leerChat(CHAT, { hoy: HOY })).mensajes.map((m) => idMensaje(m, "c1"));
  const b = ordenarChat(leerChat(CHAT + "\n[19/12, 08:00] +54 9 11 5555-0101: Gracias, vemos", { hoy: HOY })).mensajes.map((m) => idMensaje(m, "c1"));
  assert.equal(new Set(a).size, 7); assert.deepEqual(b.slice(0, 7), a); assert.equal(b.length, 8);
});
prueba("formatos Android e iPhone exportado", () => {
  assert.equal(leerChat("17/12/2026 9:05 p. m. - Ana: hola", { hoy: HOY })[0].cuando, "2026-12-17 21:05");
  assert.equal(leerChat("[17/12/2026, 23:58:10] Ana: hola", { hoy: HOY })[0].cuando, "2026-12-17 23:58");
});
prueba("para seguir: vence su fecha, o espera hace días; las cerradas nunca", () => {
  assert.equal(paraSeguir({ estado: "esperando", proximoSeguimiento: "2026-12-20" }, HOY), true);
  assert.equal(paraSeguir({ estado: "esperando", proximoSeguimiento: "2026-12-30" }, HOY), false);
  assert.equal(paraSeguir({ estado: "nueva", ultimoMensaje: "2026-12-17 10:00" }, HOY), true);
  assert.equal(paraSeguir({ estado: "nueva", ultimoMensaje: "2026-12-20 10:00" }, HOY), false);
  assert.equal(paraSeguir({ estado: "reservo", proximoSeguimiento: "2026-12-01" }, HOY), false);
});
prueba("seguimiento sugerido: una semana antes de llegar, nunca en el pasado", () => {
  assert.equal(seguimientoSugerido({ interes: { desde: "2027-01-17" } }, HOY), "2027-01-10");
  assert.equal(seguimientoSugerido({ interes: { desde: "2026-12-24" } }, HOY), "2026-12-22");
  assert.equal(seguimientoSugerido({}, HOY), "2026-12-24");
});
prueba("el mensaje de seguimiento lleva el primer nombre y las fechas, sin precios", () => {
  const t = mensajeSeguimiento({ nombre: "Mayra López", interes: { desde: "2027-01-17", hasta: "2027-01-27" } });
  assert.match(t, /Hola Mayra,/); assert.match(t, /17\/01\/2027 al 27\/01\/2027/); assert.doesNotMatch(t, /\$|R\$|u\$s/i);
});
prueba("otro chat real: fechas con el mes en letras, «persona sola» y el nombre que se presenta", () => {
  const C = `[17/12, 12:42] +54 9 11 5555-0202: Hola Flor cómo estás buenas tardes, acá te habla Tomás
[17/12, 12:43] +54 9 11 5555-0202: Necesitaría alquilar para el 6 de febrero al 20 de febrero
[17/12, 12:43] +54 9 11 5555-0202: Una persona sola
[17/12, 13:12] Casa Verde Canasvieiras: Hola Tomás
tengo disponible solo desde el 11 en adelante
[17/12, 13:20] Casa Verde Canasvieiras: 300 reales la diaria`;
  const o = ordenarChat(leerChat(C, { hoy: HOY }));
  assert.equal(o.mensajes.length, 5);
  assert.deepEqual(extraerInteres(o.mensajes, { hoy: HOY }), { desde: "2027-02-06", hasta: "2027-02-20", personas: 1, nombre: "Tomás" });
});
prueba("antes de salir a la IA se tapan teléfonos y mails, pero no las fechas ni las horas", () => {
  const x = taparContactos("[17/12, 12:42] +54 9 11 5555-0202: mi mail es ana@correo.com y el 17/01/2027 al 27/01/2027");
  assert.doesNotMatch(x, /5555|correo/); assert.match(x, /\[tel\]/); assert.match(x, /\[mail\]/); assert.match(x, /17\/01\/2027 al 27\/01\/2027/); assert.match(x, /\[17\/12, 12:42\]/);
  assert.doesNotMatch(promptChat("+54 9 11 5555-0202: hola"), /5555/);
});
prueba("lee la respuesta de la IA aunque venga con comillas de código; descarta lo inservible", () => {
  const r = leerRespuestaIA("```json\n" + JSON.stringify({ nombre: "Tomás", mensajes: [{ cuando: "2026-12-17 12:42", de: "cliente", texto: "hola" }, { cuando: "mal", de: "casa", texto: "x" }, { cuando: "2026-12-17 13:12", de: "casa", texto: "" }],
    interes: { desde: "2027-02-06", hasta: "2027-02-20", personas: 1 }, estado: "presupuesto", proximoSeguimiento: "2027-01-30", resumen: "Quiere febrero, se le dio precio" }) + "\n```", { hoy: HOY });
  assert.equal(r.mensajes.length, 1); assert.equal(r.estado, "presupuesto"); assert.equal(r.interes.desde, "2027-02-06"); assert.equal(r.proximoSeguimiento, "2027-01-30");
});
prueba("una respuesta rota o con valores inventados no se cuela", () => {
  assert.equal(leerRespuestaIA("no pude", { hoy: HOY }), null);
  const r = leerRespuestaIA('{"estado":"raro","proximoSeguimiento":"2020-01-01","interes":{"desde":"2027-03-10","hasta":"2027-03-01","personas":99},"mensajes":"x"}', { hoy: HOY });
  assert.equal(r.estado, "en_conversacion"); assert.equal(r.proximoSeguimiento, ""); assert.equal(r.interes.desde, null); assert.equal(r.interes.personas, null); assert.deepEqual(r.mensajes, []);
});
prueba("lo que escribía el botón del sitio: fechas AAAA-MM-DD, «(8 noches)» y «2 personas»", () => {
  const o = ordenarChat(leerChat(`[19/12, 20:37] +595 971 555-0303: Hola! Quisiera consultar por Acogedor Studio estilo Tiny House — 2027-02-11 hasta 2027-02-19 (8 noches), 2 personas. (Precio de referencia R$ 3.920) ¿Me pasan un presupuesto?
[19/12, 21:56] Casa Verde Canasvieiras: Sería un total de 2900 reales`, { hoy: HOY }));
  assert.deepEqual(extraerInteres(o.mensajes, { hoy: HOY }), { desde: "2027-02-11", hasta: "2027-02-19", personas: 2 });
});
console.log(`\n${ok} pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
