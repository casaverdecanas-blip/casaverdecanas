// Banco de la flechita (interno/detalle-core.js y detalle-vista.js) — sin red ni npm:   node netlify/pruebas/detalle.mjs
// Lo que importa (Mauro, 23-dic-2026): todo ítem de una lista puede desplegar qué está pasando con él, y lo que se cuenta sale de un solo lugar.
import assert from "node:assert/strict";
import fs from "node:fs";
import { datosDe, datosDeCompra, datosDeReserva, notaDeCompra, textoDe, fechaDicha } from "../../interno/detalle-core.js";
const leer = (r) => fs.readFileSync(new URL("../../interno/" + r, import.meta.url), "utf8");
let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const H = "2026-12-23", de = (l) => Object.fromEntries(l.map((d) => [d.k, d.v]));

prueba("las fechas se dicen como las dice una persona", () => {
  assert.deepEqual([H, "2026-12-24", "2026-12-22", "2026-12-28", "2027-02-03", "", null].map((d) => fechaDicha(d, H)), ["hoy", "mañana", "ayer", "lunes 28/12", "3/2/2027", "", ""]);
  assert.equal(fechaDicha({ toMillis: () => new Date(2026, 11, 23, 9).getTime() }, H), "hoy");
});
const compra = { id: "c", titulo: "Cocina: lo que falta", esCompra: true, detalle: "olla\ncolador", parentId: "p", proveedor: "Bazar", creadoNombre: "Ana", creadoEn: "2026-12-22T10:00:00Z", notasCompra: { olla: "de 24 cm" } };
const porId = { p: { id: "p", titulo: "Compras pendientes", detalle: "Lo que falta para las reparaciones" }, c: compra };
prueba("una cosa para comprar dice de qué compra es, con qué va, dónde, de qué viene y quién la anotó", () => {
  assert.deepEqual(de(datosDeCompra(compra, "olla", ["olla", "colador"], { porId, hoy: H })), { "Es de la compra": "Cocina: lo que falta", "Va con": "colador", "Se compra en": "Bazar",
    "Viene de «Compras pendientes»:": "Lo que falta para las reparaciones", "La anotó": "Ana, ayer" });
  assert.equal(notaDeCompra(compra, "olla"), "de 24 cm"); assert.equal(notaDeCompra(compra, "colador"), ""); assert.equal(textoDe(compra), "", "en una compra la descripción es la lista");
  assert.deepEqual(datosDeCompra({ id: "x", titulo: "hamacas", esCompra: true }, "hamacas", ["hamacas"], { hoy: H }), [], "sin nada que contar no se inventa nada");
});
prueba("una actividad dice cuándo, cada cuánto, quién, la última vez y lo último que se contestó", () => {
  const a = { id: "a", titulo: "Piscina", parentId: "p", recurrenciaDias: 3, fechaInicio: "2026-12-24", alcance: "asignados", competencias: ["b"], ultimaRealizacion: "2026-12-22", ultimaRealizacionNombre: "Beto",
    respuestaDia: { estado: "manana", nombre: "Ana", dia: "2026-12-22", texto: "llueve" } };
  const d = de(datosDe(a, { porId: { ...porId, a, h: { id: "h", parentId: "a", titulo: "Cloro" }, y: { id: "y", parentId: "a", titulo: "Ya", hecho: true } }, nombres: { b: "Beto" }, hoy: H }));
  assert.equal(d["Para"], "mañana"); assert.equal(d["Se repite"], "cada 3 días"); assert.equal(d["Quién:"], "Beto"); assert.equal(d["La última vez:"], "ayer, Beto"); assert.equal(d["Adentro tiene"], "Cloro");
  assert.match(d["Lo último que se contestó:"], /Queda para mañana.*Ana.*llueve.*\(ayer\)/);
  assert.equal(de(datosDe({ ...a, postergadaA: "2026-12-26" }, { hoy: H }))["Quedó para"], "sábado 26/12");
});
prueba("un árbol que se muerde la cola no cuelga la pantalla", () => { const l = { x: { id: "x", titulo: "X", parentId: "y" }, y: { id: "y", titulo: "Y", parentId: "x" } }; assert.ok(datosDe(l.x, { porId: l, hoy: H })); });
prueba("una reserva cuenta lo que hace falta para recibirla, sin montos, teléfonos ni correos", () => {
  const r = { clienteNombre: "Ana", cabanaId: "k", checkIn: "2026-12-28", checkOut: "2027-01-02", adultos: 2, ninos: 1, mascotas: "un perro", pedidos: [{ texto: "cuna" }, { texto: "ya está", estado: "resuelto" }], origen: "Airbnb", estado: "confirmada",
    total: 999, contacto: { telefono: "099", email: "a@b" } };
  const l = datosDeReserva(r, { cabanas: { k: { nombre: "Loft" } }, hoy: H }), d = de(l);
  assert.equal(d["Entra"], "lunes 28/12, 14:00"); assert.equal(d["Sale"], "sábado 2/1/2027, 10:00 (5 noches)".replace("/2027", "")); assert.equal(d["Son"], "2 adultos, 1 chico"); assert.equal(d["Pidieron:"], "cuna");
  assert.doesNotMatch(JSON.stringify(l), /999|099|a@b/);
});
prueba("las listas de Casa Verde la llevan: Tareas de hoy, Inicio y Compras (en la vista y en la compra abierta)", () => {
  const h = leer("hoy.html"), i = leer("index.html"), a = leer("actividades.html");
  assert.ok((h.match(/D\.flecha\(/g) || []).length >= 2 && (h.match(/D\.pliegue\(/g) || []).length >= 2, "hoy.html");
  assert.match(i, /o\.act \?.*D\.flecha/); for (const m of i.matchAll(/href: aActividad\([\w.]+\)(.{0,14})/g)) assert.match(m[1], /^, act: /, "un renglón de tarea del Inicio, sin flechita");
  assert.equal((a.match(/compraHTML\(it, t, cp\)/g) || []).length, 2); assert.equal((a.match(/class="compra-it/g) || []).length, 1, "un solo renglón de compra");
  for (const x of [h, i, a]) assert.match(x, /D\.enganchar\(/);
  const v = leer("detalle-vista.js"); assert.doesNotMatch(v, /updateDoc|setDoc/, "escribe el motor"); assert.match(leer("sw.js"), /'\.\/detalle-vista\.js'/); assert.match(leer("sw.js"), /'\.\/detalle-core\.js'/);
});
prueba("anotar va por texto con merge, y en una compra la descripción no se toca", () => {
  const c = leer("actividades-core.js"); assert.match(c, /notasCompra: \{ \[txt\]: v \|\| deleteField\(\) \}[^\n]*\{ merge: true \}/); assert.match(c, /if \(s\.data\(\)\.esCompra\) throw/);
});
console.log(`\n${pasadas} pasadas, ${fallidas} fallidas`);
process.exit(fallidas ? 1 : 0);
