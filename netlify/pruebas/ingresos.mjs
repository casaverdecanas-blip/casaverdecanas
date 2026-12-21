// Banco de interno/ingresos-core.js — sin red ni npm:  node netlify/pruebas/ingresos.mjs
// Datos INVENTADOS (nunca importes reales). Lo que importa: las anuladas no cuentan; el total del grupo se reparte por noches;
// «por llegada» cuenta la reserva entera y «por noches» la prorratea; reales→dólares con el cambio dado; la revisión marca
// sin grupo, importe en cero, solapes y fechas raras.
import assert from "node:assert/strict";
import { lineas, analizar, cobrado, porMes, revisar, nochesDentro, mesesEntre, CAMBIO_BASE } from "../../interno/ingresos-core.js";

let ok = 0, mal = 0;
const prueba = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + "\n      " + e.message); } };

const cabanas = [{ id: "a", nombre: { es: "Uno" } }, { id: "b", nombre: "Dos" }, { id: "z", nombre: "Apagada", activa: false }];
const R = [
  { id: "r1", cabanaId: "a", checkIn: "2027-01-10", checkOut: "2027-01-14", estado: "confirmada", grupoId: "g1", origen: "directa" },
  { id: "r2", cabanaId: "b", checkIn: "2027-01-28", checkOut: "2027-02-04", estado: "confirmada", grupoId: "g2", origen: "airbnb" },
  { id: "r3", cabanaId: "a", checkIn: "2027-02-01", checkOut: "2027-02-03", estado: "anulada", grupoId: "g3" },
  { id: "r4", cabanaId: "a", checkIn: "2027-02-10", checkOut: "2027-02-12", estado: "confirmada", grupoId: "g4" },
  { id: "r5", cabanaId: "b", checkIn: "2027-02-10", checkOut: "2027-02-14", estado: "confirmada", grupoId: "g4" },
];
const G = [
  { id: "g1", total: 400, moneda: "USD" }, { id: "g2", total: 1400, moneda: "BRL" }, { id: "g3", total: 999, moneda: "BRL" },
  { id: "g4", total: 600, moneda: "BRL" },
];

prueba("las anuladas no cuentan y el total de un grupo se reparte por noches", () => {
  const l = lineas(R, G);
  assert.equal(l.length, 4);
  assert.equal(l.find((x) => x.id === "r4").monto, 200);
  assert.equal(l.find((x) => x.id === "r5").monto, 400);
});
prueba("por llegada: cuenta entera la reserva que llega dentro; reales a dólares con el cambio dado", () => {
  const a = analizar(R, G, { desde: "2027-01-01", hasta: "2027-01-31", cabanas, cambio: 5 });
  const uno = a.filas.find((f) => f.id === "a"), dos = a.filas.find((f) => f.id === "b");
  assert.equal(uno.usd, 400); assert.equal(dos.brl, 1400); assert.equal(dos.brlUsd, 280); assert.equal(a.suma.total, 680);
  assert.equal(a.filas.length, 2, "la cabaña apagada no figura");
});
prueba("por noches: prorratea lo que cae dentro de la franja", () => {
  const a = analizar(R, G, { desde: "2027-02-01", hasta: "2027-02-28", cabanas, cambio: 5, modo: "noches" });
  const dos = a.filas.find((f) => f.id === "b");
  assert.equal(dos.brl, 400 + 1400 * 3 / 7, "3 de las 7 noches de r2 caen en febrero, más r5");
  assert.equal(nochesDentro("2027-01-28", "2027-02-04", "2027-02-01", "2027-02-28"), 3);
});
prueba("un monto en cero se avisa y no suma", () => {
  const a = analizar([{ id: "x", cabanaId: "a", checkIn: "2027-03-01", checkOut: "2027-03-03", estado: "confirmada", grupoId: "gx", origen: "airbnb" }], [{ id: "gx", total: 0, moneda: "BRL" }], { desde: "2027-03-01", hasta: "2027-03-31", cabanas });
  assert.equal(a.suma.total, 0); assert.equal(a.suma.sinPrecio, 1); assert.ok(a.avisos[0].includes("sin precio"));
});
prueba("el cambio vacío usa el cambio base", () => {
  const a = analizar(R, G, { desde: "2027-01-01", hasta: "2027-01-31", cabanas, cambio: "" });
  assert.equal(a.cambio, CAMBIO_BASE.brlPorUsd);
});
prueba("lo cobrado se junta por moneda de la reserva", () => {
  const c = cobrado([{ grupoId: "g1", monto: 100, moneda: "USD" }, { grupoId: "g2", monto: 500, moneda: "BRL" }, { grupoId: "g3", monto: 50, moneda: "BRL" }], R, G, { desde: "2027-01-01", hasta: "2027-01-31", modo: "llegada" });
  assert.deepEqual(c, { USD: 100, BRL: 500 });
});
prueba("por mes: la suma de los meses es la de la franja", () => {
  const o = { desde: "2027-01-01", hasta: "2027-02-28", cabanas, cambio: 5, modo: "llegada" };
  const m = porMes(R, G, o);
  assert.deepEqual(mesesEntre(o.desde, o.hasta), ["2027-01", "2027-02"]);
  assert.equal(Math.round(m.reduce((s, x) => s + x.total, 0) * 100), Math.round(analizar(R, G, o).suma.total * 100));
});
prueba("la revisión marca sin grupo, importe en cero, solapes y fechas raras; y no marca lo sano", () => {
  assert.deepEqual(revisar(R, G).filter((x) => x.tipo !== "grupo-huerfano"), []);
  const mala = [
    { id: "s1", cabanaId: "a", checkIn: "2027-05-01", checkOut: "2027-05-05", estado: "confirmada", grupoId: "falta" },
    { id: "s2", cabanaId: "a", checkIn: "2027-05-04", checkOut: "2027-05-06", estado: "confirmada", grupoId: "g0" },
    { id: "s3", cabanaId: "b", checkIn: "2027-05-04", checkOut: "2027-05-04", estado: "confirmada", grupoId: "g0" },
  ];
  const t = revisar(mala, [{ id: "g0", total: 0, moneda: "BRL" }]).map((x) => x.tipo);
  for (const k of ["sin-grupo", "sin-precio", "solape", "fechas"]) assert.ok(t.includes(k), k);
});
prueba("el filtro por origen separa Airbnb de directas y las dos partes suman el total", () => {
  const o = { desde: "2027-01-01", hasta: "2027-02-28", cabanas, cambio: 5 };
  const t = analizar(R, G, o).suma, ab = analizar(R, G, { ...o, origen: "airbnb" }).suma, di = analizar(R, G, { ...o, origen: "directa" }).suma;
  assert.equal(ab.reservas, 1); assert.equal(ab.brl, 1400); assert.equal(ab.usd, 0);
  assert.equal(di.usd, 400); assert.equal(di.reservas, 3);
  assert.equal(Math.round((ab.total + di.total) * 100), Math.round(t.total * 100));
  assert.deepEqual(cobrado([{ grupoId: "g1", monto: 100, moneda: "USD" }, { grupoId: "g2", monto: 500, moneda: "BRL" }], R, G, { ...o, origen: "airbnb", modo: "llegada" }), { USD: 0, BRL: 500 });
});
console.log(`\n${ok} pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
