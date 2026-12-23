// Banco de interno/recambio-core.js — sin red ni npm:  node netlify/pruebas/recambio.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { cadaCuanto, recambiosDe, planRecambios } from "../../interno/recambio-core.js";
import { sinResponder, diaEsperado } from "../../interno/hoy-core.js";
const leer = (r) => fs.readFileSync(new URL("../../interno/" + r, import.meta.url), "utf8");
let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const R = (x) => ({ id: "R1", cabanaId: "c2", estado: "confirmada", clienteNombre: "Ana", checkIn: "2026-12-20", checkOut: "2026-12-28", ...x });
const dias = (r, c) => recambiosDe(r, c, "Loft").map((x) => x.datos.fechaInicio.slice(5));
const nom = () => "Loft", plan = (r, ex = [], hoy = "2026-12-20", cab = []) => planRecambios([r], ex, cab, nom, hoy);
prueba("cada 4 días, y nunca con una sola noche por delante", () => {
  assert.deepEqual(dias(R()), ["12-24"]); assert.deepEqual(dias(R({ checkOut: "2026-12-25" })), []); assert.deepEqual(dias(R({ checkOut: "2026-12-26" })), ["12-24"]);
  assert.deepEqual(dias(R({ checkOut: "2027-01-04" })), ["12-24", "12-28", "01-01"]);
});
prueba("los días se eligen por cabaña; 0 es no recordar", () => {
  assert.equal(cadaCuanto({}), 4); assert.equal(cadaCuanto({ recambioDias: 0 }), 0); assert.equal(cadaCuanto({ recambioDias: "x" }), 4);
  assert.deepEqual(dias(R(), { recambioDias: 3 }), ["12-23", "12-26"]); assert.deepEqual(dias(R(), { recambioDias: 0 }), []);
});
prueba("se crea una vez; correrlo de nuevo no hace nada; lo ya pasado no se inventa", () => {
  const p = plan(R()); assert.equal(p.crear.length, 1);
  const ya = p.crear.map((x) => ({ id: x.id, ...x.datos })), q = plan(R(), ya);
  assert.deepEqual([q.crear, q.corregir, q.borrar], [[], [], []]); assert.equal(plan(R(), [], "2026-12-25").crear.length, 0);
});
prueba("si cambian las fechas se corrige o se saca; lo hecho no se toca; anulada, se va", () => {
  const ya = plan(R()).crear.map((x) => ({ id: x.id, ...x.datos }));
  assert.equal(plan(R({ checkIn: "2026-12-21" }), ya).corregir[0].datos.fechaInicio, "2026-12-25");
  assert.deepEqual(plan(R({ checkOut: "2026-12-25" }), ya).borrar, ["recambio-R1-1"]);
  assert.deepEqual(plan(R({ estado: "anulada" }), ya).borrar, ["recambio-R1-1"]);
  const h = plan(R({ estado: "anulada" }), ya.map((x) => ({ ...x, hecho: true }))); assert.deepEqual([h.borrar, h.corregir], [[], []]);
});
prueba("aparece en Tareas de hoy y sigue pendiente hasta que alguien contesta", () => {
  const a = plan(R()).crear.map((x) => ({ id: x.id, ...x.datos }));
  assert.equal(diaEsperado(a[0]), "2026-12-24"); assert.equal(sinResponder(a, "ana", "2026-12-23").length, 0);
  assert.equal(sinResponder(a, "ana", "2026-12-26")[0].atraso, 2); assert.equal(sinResponder([{ ...a[0], hecho: true }], "ana", "2026-12-26").length, 0);
});
prueba("está enganchado: motor, Tareas de hoy, Datos de cabañas y el shell", () => {
  assert.match(leer("reservas-core.js"), /planRecambios\(/); assert.match(leer("hoy.html"), /lo-lava/); assert.match(leer("cabanas.html"), /recambioDias:/); assert.match(leer("sw.js"), /recambio-core\.js/);
});
console.log(`\n  ${pasadas} pasan, ${fallidas} fallan`); process.exit(fallidas ? 1 : 0);
