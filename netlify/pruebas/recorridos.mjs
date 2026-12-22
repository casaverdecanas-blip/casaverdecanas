// Banco de interno/recorridos-core.js — sin red ni npm:  node netlify/pruebas/recorridos.mjs
// Datos INVENTADOS. Lo que importa: la agenda de una persona trae sólo lo suyo y lo activo, ordenado y con días 1=lunes…7=domingo;
// un pedido «a todos» o «a personas» le llega a quien corresponde y no a quien lo mandó; lo vencido o hecho no se avisa; lo ya avisado no se repite.
import assert from "node:assert/strict";
import { leerRecorrido, validarRecorrido, agendaPara, textoDias, validarPedido, paraGuardarPedido, estadoMio, pedidosParaMi, pendientesMios, porAvisar, avisoDePedido, esParaMi, rutaValida, idNumerico } from "../../interno/recorridos-core.js";

let ok = 0, mal = 0;
const prueba = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + "\n      " + e.message); } };

const R = [
  { id: "r1", titulo: "Regar", texto: "Las plantas del frente", hora: "9:30", dias: [1, 3, 5], para: "todos", activo: true },
  { id: "r2", titulo: "Piscina", hora: "08:00", dias: [], para: "personas", paraUids: ["ana"], activo: true, ruta: "actividades.html" },
  { id: "r3", titulo: "Apagado", hora: "10:00", para: "todos", activo: false },
  { id: "r4", titulo: "De otro", hora: "07:00", para: "personas", paraUids: ["beto"], activo: true },
  { id: "r5", titulo: "Hora mala", hora: "25:99", para: "todos" },
];

prueba("la agenda de una persona: lo suyo, lo activo, ordenado por hora, con la hora separada", () => {
  const a = agendaPara(R, "ana");
  assert.deepEqual(a.map((x) => x.id), ["r2", "r1"]);
  assert.deepEqual([a[1].h, a[1].m, a[1].dias], [9, 30, [1, 3, 5]]);
  assert.equal(a[0].ruta, "actividades.html");
  assert.deepEqual(agendaPara(R, "beto").map((x) => x.id), ["r4", "r1"]);
});
prueba("se validan los recorridos y se limpia una ruta de afuera", () => {
  assert.equal(validarRecorrido(leerRecorrido(R[4], "r5")), "Falta la hora (HH:MM).");
  assert.equal(validarRecorrido(leerRecorrido({ titulo: "x", hora: "07:00", para: "personas" }, "q")), "Elegí a quién va, o ponelo para todos.");
  assert.equal(leerRecorrido({ titulo: "x", hora: "07:00", ruta: "https://malo.com/x" }, "q").ruta, "");
  assert.equal(rutaValida("../x"), false); assert.equal(rutaValida("recorridos.html?ver=pedidos"), true);
});
prueba("los días se dicen en castellano", () => {
  assert.equal(textoDias([]), "todos los días"); assert.equal(textoDias([5, 4, 3, 2, 1]), "de lunes a viernes");
  assert.equal(textoDias([7, 6]), "sábados y domingos"); assert.equal(textoDias([1, 4]), "lun, jue");
});
prueba("un pedido se valida y se guarda con los campos exactos", () => {
  assert.equal(validarPedido({ titulo: "", para: "todos" }), "Falta el título.");
  assert.equal(validarPedido({ titulo: "x", para: "personas", paraUids: [] }), "Elegí a quién va, o mandalo a todos.");
  const g = paraGuardarPedido({ titulo: " Llevar toallas ", texto: "Al Loft", para: "todos", paraUids: ["x"], vence: "2026-12-30" }, { uid: "mau", nombre: "Mauro" });
  assert.deepEqual(Object.keys(g).sort(), ["creadoNombre", "creadoPor", "para", "paraUids", "respuestas", "ruta", "texto", "titulo", "vence"]);
  assert.deepEqual(g.paraUids, []); assert.equal(g.titulo, "Llevar toallas");
});
const P = [
  { id: "p1", titulo: "Toallas", para: "todos", creadoPor: "mau", creadoNombre: "Mauro", creadoEn: 3, respuestas: {} },
  { id: "p2", titulo: "Llaves", texto: "Al buzón", para: "personas", paraUids: ["ana"], creadoPor: "mau", creadoNombre: "Mauro", creadoEn: 2, respuestas: { ana: { estado: "visto" } } },
  { id: "p3", titulo: "Hecho", para: "todos", creadoPor: "mau", creadoEn: 1, respuestas: { ana: { estado: "hecho" } } },
  { id: "p4", titulo: "Vencido", para: "todos", creadoPor: "mau", creadoEn: 4, vence: "2026-12-01", respuestas: {} },
  { id: "p5", titulo: "De Ana", para: "todos", creadoPor: "ana", creadoEn: 5, respuestas: {} },
];
prueba("a quién le llega un pedido: a quien corresponde, no a quien lo mandó, y no el vencido", () => {
  assert.deepEqual(pedidosParaMi(P, "ana", "2026-12-22").map((p) => p.id), ["p1", "p2", "p3"]);
  assert.deepEqual(pedidosParaMi(P, "beto", "2026-12-22").map((p) => p.id), ["p5", "p1", "p3"]);
  assert.equal(esParaMi(P[1], "beto"), false);
  assert.deepEqual(pendientesMios(P, "ana", "2026-12-22").map((p) => p.id), ["p1", "p2"]);
  assert.equal(estadoMio(P[1], "ana"), "visto"); assert.equal(estadoMio(P[0], "ana"), "nuevo");
});
prueba("se avisa lo nuevo una sola vez: ni lo visto, ni lo hecho, ni lo ya avisado", () => {
  assert.deepEqual(porAvisar(P, "ana", "2026-12-22", new Set()).map((p) => p.id), ["p1"]);
  assert.deepEqual(porAvisar(P, "ana", "2026-12-22", new Set(["p1"])), []);
});
prueba("el aviso del teléfono dice quién pide y qué", () => {
  const a = avisoDePedido(P[1]);
  assert.equal(a.titulo, "Mauro te pide"); assert.equal(a.texto, "Llaves — Al buzón"); assert.equal(a.ruta, "recorridos.html?ver=pedidos");
  assert.equal(idNumerico("p1"), idNumerico("p1")); assert.notEqual(idNumerico("p1"), idNumerico("p2"));
});
console.log(`\n${ok} pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
