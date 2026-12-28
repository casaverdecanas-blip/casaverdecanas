// Banco de interno/obras-core.js — sin red ni npm:
//   node netlify/pruebas/obras.mjs
// Lo que importa (13-dic-2026, Mauro): dos muros separados de 5 cm, del piso al techo; la pendiente sale del croquis 2;
// la muesca del tirante suma el plomo y el espesor; los montantes no caen sobre una abertura; una pieza que pasa de la barra
// se empalma; los precios sólo cuentan con número y moneda; las monedas no se suman; un pedido no vuelve atrás.
import assert from "node:assert/strict";
import { PARAMS, parametros, pendiente, altoMuesca, espesor, muros, montantes, cortes, materiales, presupuesto, stock,
  modulo, placas, tirasPet, planPerfiles, MEDIDAS, medida, gastado, control, puedePasar, leerPrecio, textoPedido } from "../../interno/obras-core.js";

let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const cerca = (a, b, t = 0.001) => assert.ok(Math.abs(a - b) <= t, a + " ≉ " + b);

prueba("la pendiente del techo es (3,86 − 2,79) / 2,79 = 38,35 % = 20,98°", () => {
  const s = pendiente(PARAMS);
  cerca(s.porciento, 38.35, 0.01); cerca(s.grados, 20.98, 0.01);
});
prueba("la muesca de un tirante de 9,5 en un muro de 5 cm es de 12,09 cm; con 8, 13,24; con 15, 15,93", () => {
  cerca(altoMuesca(PARAMS, 0.05), 0.1209, 0.0002);
  cerca(altoMuesca(PARAMS, 0.08), 0.1324, 0.0002);
  cerca(altoMuesca(PARAMS, 0.15), 0.1593, 0.0002);
});
prueba("el espesor es perfil + placa y se compara con los 5 cm", () => {
  cerca(espesor(PARAMS), 0.0605, 1e-9);
  cerca(espesor(parametros({ capas: 2 })), 0.073, 1e-9);
});
prueba("hay tres muros separados: el 1 y el 3 son planos y el 2 es trapecio", () => {
  const M = muros();
  assert.equal(M.lista.length, 3); assert.equal(M.m3.L, 0.95);
  assert.equal(M.m1.hI, M.m1.hD); assert.equal(M.m1.hI, 3.645);
  assert.equal(M.m2.L, 2.79); assert.equal(M.m2.hI, 2.79); assert.equal(M.m2.hD, 3.86);
  assert.equal(M.m1.aberturas.filter((a) => a.tipo === "muesca").length, 3);
  assert.equal(M.m1.aberturas.filter((a) => a.tipo === "agujero").length, 1);
  assert.equal(M.m2.aberturas.length, 2);
});
prueba("la abertura de la cercha está a 2,645 del piso, alineada con el inicio del tercer tirante", () => {
  const h = muros().m1.aberturas.find((a) => a.tipo === "agujero");
  assert.equal(h.z0, 2.645); assert.equal(h.x, 1.979); cerca(h.z1 - h.z0, 0.095, 1e-9);
});
prueba("los montantes van a no más de 60 cm, llegan a los extremos y ninguno cae sobre una abertura", () => {
  for (const m of muros().lista) {
    const ms = montantes(m, parametros());
    assert.equal(ms[0].x, 0); cerca(ms.at(-1).x, m.L, 1e-3);
    for (let i = 1; i < ms.length; i++) assert.ok(ms[i].x - ms[i - 1].x <= 0.6 + 0.09, m.id + " separación " + (ms[i].x - ms[i - 1].x));
    for (const a of m.aberturas) for (const s of ms) assert.ok(!(s.x > a.x - 0.0274 && s.x < a.x + a.w + 0.0274), "montante sobre abertura en " + m.id);
  }
});
prueba("la unión de dos placas cae SIEMPRE en el centro de un montante y el PET de 60 entra sin que sobre hueco (26-dic)", () => {
  for (const anchoM1 of [2.262, 2.25, 2.4, 3.1, 4.262]) for (const m of muros({ anchoM1 }).lista) {
    const p = parametros({ anchoM1 }), ms = montantes(m, p), cols = placas(m, p).cols; let x = 0;
    for (const c of cols.slice(0, -1)) { x += c.ancho; const s = ms.find((y) => Math.abs(y.x - x) < 1e-3); assert.ok(s && s.junta, `${m.id} ${anchoM1}: junta en ${x} sin montante`); }
    for (const c of cols) { assert.ok(c.corte <= 1.2001); cerca(c.tramos.reduce((a, b) => a + b, c.tira + (c.relleno || 0)) + p.luzPiso + p.luzTecho, c.alto); }
    cerca(cols.reduce((a, c) => a + c.ancho, 0), m.L); assert.equal(ms.filter((y) => y.corrido).length, 0, m.id + " " + anchoM1);
    for (const t of tirasPet(m, p)) assert.ok(t.luz <= 0.68 && t.ancho + t.suplemento >= t.luz - 1e-6, `${m.id}: espacio de ${t.luz}`);
  }
  assert.deepEqual(modulo(muros().m1, parametros()).xs, [0, 0.6455, 1.205, 1.805, 2.262]);
});
prueba("enteras desde la izquierda, el faltante arriba y todos los recortes de la cercha en el pedazo más chico (28-dic, Mauro en obra)", () => {
  const M = muros(), a = placas(M.m1, M.p), c = placas(M.m3, M.p);
  assert.deepEqual(a.cols.map((x) => [x.corte, x.tramos, x.relleno]), [[1.2, [1.8, 1.8], 0.03], [1.052, [0.82, 1.8, 0.98], 0.03]]);
  assert.equal(a.enteras, 4); assert.equal(c.enteras, 2); assert.deepEqual(c.cols[0].tramos, [1.8, 1.8]);
  assert.equal(a.muescas.length, 4); assert.equal(a.muescas.filter((q) => q.alto === 0.98).length, 3);
  assert.deepEqual(a.muescas.filter((q) => q.lado === "abajo").map((q) => [q.de, q.a, q.prof]), [[0.764, 0.824, 0.12]]);
});
prueba("con 10 montantes y 2 guías de 3 m salen los dos muros, sin pasarse de ninguna barra y con el solape de 30 en los del medio (28-dic)", () => {
  const P = planPerfiles(muros());
  assert.ok(P.alcanza); assert.equal(P.montantes.length, 10); assert.equal(P.guias.length, 2); assert.equal(P.solape, 0.3); assert.ok(P.luz <= 0.1);
  for (const b of [...P.montantes, ...P.guias]) assert.ok(b.cortes.reduce((s, q) => s + q.len, 0) <= 3 + 1e-6);
  for (const q of P.piezas) cerca(q.partes.reduce((s, y) => s + y, 0) - q.solape + q.luz, q.len);
  const techo = P.guias.flatMap((b) => b.cortes).filter((q) => q.t.startsWith("G techo"));                    // los montantes del medio quedan siempre agarrados arriba
  for (const x of [0.6455, 1.205, 1.805]) assert.ok(techo.some((q) => q.desde <= x - 0.017 && q.desde + q.len >= x + 0.017), "sin guía arriba en " + x);
  assert.ok(!planPerfiles(muros({ hayMontantes: 9 })).alcanza); assert.equal(planPerfiles(muros({ hayMontantes: 9 })).faltanMontantes > 0, true);
});
prueba("si en obra se mide distinto, los cortes se rehacen y siguen dando la altura y el ancho", () => {
  for (const [anchoM1, alturaM1, cerchaZ, d] of [[2.25, 3.62, 2.60, 0], [2.27, 3.66, 2.70, 0.02], [2.262, 3.58, 2.645, -0.03], [2.24, 3.645, 2.50, 0.01]]) {
    const M = muros({ anchoM1, alturaM1, cerchaZ, tirM1: [0.578 + d, 1.272 + d, 1.979 + d], cerchaX: 1.979 + d }), a = placas(M.m1, M.p);
    for (const c of a.cols) cerca(c.tramos.reduce((x, y) => x + y, c.relleno) + 0.015, alturaM1, 0.0051);
    assert.equal(montantes(M.m1, M.p).filter((q) => q.corrido).length, 0); assert.ok(a.muescas.length >= 4);
  }
  const X = materiales(); for (const q of MEDIDAS) assert.ok(medida(q.k, X) > 0, q.k);
});
prueba("ningún despiece deja una tira angosta, ni pide de una placa más de lo que tiene", () => {
  for (const placaAlto of [1.8, 2.4]) for (let h = 2.5; h < 4; h += 0.05) { const M = muros({ placaAlto, alturaM1: h, alturaM3: h });
    for (const m of M.lista) { const q = placas(m, M.p);
      for (const x of q.cols) for (const t of x.tramos) assert.ok(t >= 0.1399 && t <= placaAlto + 1e-6, `${m.id} ${placaAlto} ${h}: ${t}`);
      for (const l of q.lista) { assert.ok(l.pedazos.reduce((s, y) => s + y.alto, 0) <= placaAlto + 1e-6); assert.ok(l.huecos.every((y) => y > -1e-6)); } } }
});
prueba("el montante va 1 cm más corto que el alto del muro en su lugar (el 2 sube con la pendiente)", () => {
  const M = muros(); const ms = montantes(M.m2, M.p);
  cerca(ms[0].len, 2.78, 1e-3); cerca(ms.at(-1).len, 3.85, 1e-3);
});
prueba("una pieza de 3,85 m con barras de 3 m se empalma con 30 cm de solape: 2 barras, 1 empalme", () => {
  const r = cortes([3.85], 3, 0.3);
  assert.equal(r.empalmes, 1); assert.equal(r.barras, 2);
});
prueba("el corte junta lo que cabe en una barra", () => {
  assert.equal(cortes([1.5, 1.5], 3, 0.3).barras, 1);
  assert.equal(cortes([2, 2], 3, 0.3).barras, 2);
});
prueba("los materiales traen las cantidades de cada muro por separado y sumadas, todas enteras", () => {
  const X = materiales();
  for (const f of X.filas) {
    assert.equal(f.por.length, 3); assert.equal(f.cantidad, f.por.reduce((a, b) => a + b, 0));
    assert.ok(Number.isInteger(f.cantidad) && f.cantidad > 0, f.clave);
  }
  assert.ok(["guia48", "montante48", "pet50", "placa125", "banda", "sellador"].every((k) => X.filas.some((f) => f.clave === k)));
});
prueba("más capas de placa piden más placas y más tornillos; el ancho editable cambia el área", () => {
  const a = materiales(), b = materiales({ capas: 2 }), c = materiales({ anchoM1: 4.262 });
  const g = (X, k) => X.filas.find((f) => f.clave === k).cantidad;
  assert.ok(g(b, "placa125") > g(a, "placa125")); assert.ok(g(b, "tornillo25") > g(a, "tornillo25"));
  assert.ok(c.c[0].area > a.c[0].area);
});
prueba("un parámetro inválido vuelve al de siempre", () => {
  const p = parametros({ sep: -1, barra: "x", capas: 9, anchoM1: NaN });
  assert.equal(p.sep, 0.6); assert.equal(p.barra, 3); assert.equal(p.capas, 3); assert.equal(p.anchoM1, 2.262);
});
prueba("un precio sólo cuenta con número y moneda", () => {
  assert.equal(leerPrecio({ precio: 10 }), null); assert.equal(leerPrecio({ precio: "x", moneda: "BRL" }), null);
  assert.equal(leerPrecio({ precio: 0, moneda: "BRL" }), null);
  assert.deepEqual(leerPrecio({ precio: "12.5", moneda: "brl" }), { precio: 12.5, moneda: "BRL" });
});
prueba("el presupuesto suma por moneda, no mezcla y dice qué falta de precio", () => {
  const X = materiales();
  const r = presupuesto(X.filas, { guia48: { precio: 10, moneda: "BRL" }, pet50: { precio: 1, moneda: "USD" }, placa125: { precio: 5 } });
  assert.ok(r.porMoneda.BRL > 0); assert.ok(r.porMoneda.USD > 0); assert.ok(r.sinPrecio.includes("placa125"));
  assert.equal(r.porMoneda.BRL, Math.round(10 * X.filas.find((f) => f.clave === "guia48").cantidad * 100) / 100);
});
prueba("el stock dice cuánto falta; recibir de más no da negativo", () => {
  const X = materiales(); const s = stock(X.filas, { guia48: 1000, pet50: 1 });
  assert.equal(s.find((x) => x.clave === "guia48").falta, 0); assert.ok(s.find((x) => x.clave === "guia48").completo);
  assert.ok(s.find((x) => x.clave === "pet50").falta > 0);
});
prueba("los gastos suman por moneda; sin monto o sin moneda no entran; la diferencia es presupuesto − gastado", () => {
  const g = gastado([{ monto: 100, moneda: "BRL" }, { monto: 50.5, moneda: "brl" }, { monto: 9 }, { monto: -3, moneda: "BRL" }, { monto: 4, moneda: "USD" }]);
  assert.deepEqual(g, { BRL: 150.5, USD: 4 });
  const c = control({ BRL: 200 }, g);
  assert.equal(c.BRL.diferencia, 49.5); assert.equal(c.USD.diferencia, -4);
});
prueba("un pedido sólo avanza; descartar y sin respuesta valen siempre; uno descartado no revive", () => {
  assert.ok(puedePasar("por_pedir", "pedido")); assert.ok(puedePasar("pedido", "cotizado"));
  assert.ok(!puedePasar("cotizado", "pedido")); assert.ok(!puedePasar("pedido", "por_pedir"));
  assert.ok(puedePasar("cotizado", "descartado")); assert.ok(!puedePasar("descartado", "pedido")); assert.ok(!puedePasar("pedido", "pedido"));
});
prueba("el texto para el proveedor lista cada material y no trae precios ni datos personales", () => {
  const t = textoPedido(materiales().filas);
  assert.ok(t.includes("Placa de yeso") && t.includes("Canasvieiras"));
  assert.ok(!/@|R\$|\d{5}-?\d{4}/.test(t));
});

console.log(`\n${pasadas} pasaron, ${fallidas} fallaron`);
process.exit(fallidas ? 1 : 0);
