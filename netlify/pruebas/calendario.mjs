// Banco de interno/calendario-core.js — sin red ni npm:
//   node netlify/pruebas/calendario.mjs
// Lo que importa (2-dic-2026, Flor y Mauro): cada cabaña tiene su color Y su renglón, guardados juntos; en cada casilla del día la cabaña
// ocupa SIEMPRE su renglón, esté ocupada o no (queda el hueco); nunca «+N»; sin nada guardado todo se ve como siempre.
import assert from "node:assert/strict";
import fs from "node:fs";
import { lugaresDelCalendario, cantidadDeFilas, renglonesDelDia, colorValido, PALETA } from "../../interno/calendario-core.js";

let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const CABS = [{ id: "c1", orden: 1 }, { id: "c2", orden: 2 }, { id: "c3", orden: 3 }, { id: "c4", orden: 4 }];
const R = (cab, i, o) => ({ cabanaId: cab, checkIn: i, checkOut: o });

prueba("sin nada guardado, cada cabaña toma el renglón y el color de siempre (por su orden)", () => {
  const l = lugaresDelCalendario(CABS);
  assert.deepEqual(CABS.map((c) => l[c.id].fila), [1, 2, 3, 4]);
  assert.deepEqual(CABS.map((c) => l[c.id].color), PALETA.slice(0, 4));
  assert.equal(PALETA[0], "#2a9d8f"); assert.equal(PALETA[3], "#b8860b", "la Tiny, dorada, como hasta hoy");
});
prueba("lo guardado manda: color y renglón van juntos en `calendario`", () => {
  const l = lugaresDelCalendario([{ id: "c1", orden: 1, calendario: { color: "#112233", fila: 4 } }, { id: "c2", orden: 2 }, { id: "c3", orden: 3 }, { id: "c4", orden: 4 }]);
  assert.equal(l.c1.fila, 4); assert.equal(l.c1.color, "#112233");
  assert.deepEqual(["c2", "c3", "c4"].map((i) => l[i].fila), [1, 2, 3], "las otras toman los renglones libres, en su orden");
  assert.equal(l.c2.color, PALETA[0], "y el color que le toca a ese renglón");
});
prueba("dos cabañas no comparten renglón: gana la de menor orden y la otra pasa al primero libre", () => {
  const l = lugaresDelCalendario([{ id: "c1", orden: 1, calendario: { fila: 2 } }, { id: "c2", orden: 2, calendario: { fila: 2 } }, { id: "c3", orden: 3 }]);
  assert.deepEqual(["c1", "c2", "c3"].map((i) => l[i].fila), [2, 1, 3]);
  assert.equal(new Set(Object.values(l).map((x) => x.fila)).size, 3);
});
prueba("un color o un renglón inválidos se ignoran (no rompen el calendario)", () => {
  const l = lugaresDelCalendario([{ id: "c1", orden: 1, calendario: { color: "rojo", fila: "x" } }, { id: "c2", orden: 2, calendario: { color: "#ABCDEF", fila: 99 } }]);
  assert.equal(l.c1.fila, 1); assert.equal(l.c1.color, PALETA[0]);
  assert.equal(l.c2.fila, 2); assert.equal(l.c2.color, "#abcdef");
  assert.equal(colorValido("#12345"), null); assert.equal(colorValido(" #AABBCC "), "#aabbcc");
});
prueba("cada cabaña en SU renglón, esté o no ocupada: el hueco queda", () => {
  const l = lugaresDelCalendario(CABS);
  assert.equal(cantidadDeFilas(l), 4);
  // sólo la Tiny (c4) ocupada: su barra va en el renglón 4 y los tres de arriba son huecos
  const d = renglonesDelDia([R("c4", "2027-02-01", "2027-02-09")], l, "2027-02-03");
  assert.equal(d.length, 4); assert.deepEqual(d.map((x) => x === null), [true, true, true, false]);
  assert.equal(d[3].color, PALETA[3]);
  // sólo el departamento (c3): renglón 3
  assert.deepEqual(renglonesDelDia([R("c3", "2027-02-01", "2027-02-09")], l, "2027-02-03").map((x) => x === null), [true, true, false, true]);
  // un día sin reservas: cuatro huecos, la casilla igual de alta
  assert.equal(renglonesDelDia([], l, "2027-02-03").length, 4);
});
prueba("las cuatro ocupadas: cuatro barras, ninguna se esconde, en el orden de los renglones aunque lleguen desordenadas", () => {
  const l = lugaresDelCalendario(CABS);
  const d = renglonesDelDia([R("c4", "2027-02-01", "2027-02-09"), R("c2", "2027-02-01", "2027-02-09"), R("c1", "2027-02-01", "2027-02-09"), R("c3", "2027-02-01", "2027-02-09")], l, "2027-02-01");
  assert.deepEqual(d.map((x) => x.color), PALETA.slice(0, 4));
  assert.ok(d.every((x) => x.entrada), "el 1 de febrero entran las cuatro");
  assert.ok(!renglonesDelDia([R("c1", "2027-02-01", "2027-02-09")], l, "2027-02-02")[0].entrada, "el día siguiente ya no es de entrada");
});
prueba("un choque (dos reservas de la misma cabaña el mismo día) se marca; una cabaña que ya no existe va en un renglón de más", () => {
  const l = lugaresDelCalendario(CABS);
  const d = renglonesDelDia([R("c1", "2027-02-01", "2027-02-09"), R("c1", "2027-02-05", "2027-02-12"), R("cX", "2027-02-01", "2027-02-09")], l, "2027-02-06");
  assert.equal(d[0].doble, true); assert.equal(d.length, 5); assert.ok(d[4] && d[4].color);
});
prueba("la pantalla usa el núcleo: renglones fijos, nunca «+N» ni el corte en tres, y «Datos de cabañas» guarda color y renglón juntos", () => {
  const cal = fs.readFileSync("interno/calendario.html", "utf8"), cab = fs.readFileSync("interno/cabanas.html", "utf8");
  assert.match(cal, /renglonesDelDia\(activasEn\(fecha\), lugares, fecha\)/); assert.match(cal, /barra vacia/);
  assert.ok(!/slice\(0, *3\)/.test(cal) && !/'<span class="n">\+'/.test(cal));
  assert.match(cab, /calendario: \{ color: colorValido\(\$\('fColorCal'\)\.value\)[^}]*fila: filaCal \}/, "los dos se guardan juntos");
  assert.match(cab, /ya es de «/, "dos cabañas no comparten renglón");
  assert.ok(/\.\/calendario-core\.js/.test(fs.readFileSync("interno/sw.js", "utf8")), "el núcleo está en el SHELL");
});

console.log(`\n  ${pasadas} pasan, ${fallidas} fallan\n`);
process.exit(fallidas ? 1 : 0);
