// Banco de interno/mei-core.js — sin red ni npm:
//   node netlify/pruebas/mei.mjs
// Lo que importa (30-nov-2026, Mauro): el conteo de los depósitos en la cuenta de Esteban arranca HOY y no mira para atrás;
// un depósito «en camino» no suma hasta que llega; el acumulado = depósitos contados + lo que declara Esteban; el límite es un
// dato editable; lo que se pasa del límite se avisa en tres escalones (75 %, 100 %, +20 %); traer los pagos de Airbnb no repite.
import assert from "node:assert/strict";
import fs from "node:fs";
import { leerAnio, leerEstimado, leerDeposito, paraGuardarAnio, paraGuardarDeposito, cuenta, nivel, resumen, describirCambio,
  llegadaEstimada, pagosNuevos, depositoDeCobro, inicioPorDefecto, LIMITE_MEI, TOLERANCIA } from "../../interno/mei-core.js";

let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };

const D = (fecha, monto, extra = {}) => leerDeposito({ fecha, monto, estado: "recibido", origen: "airbnb", ...extra }, "x" + fecha + monto);
const cfg26 = (extra = {}) => leerAnio({ limite: 81000, contarDesde: "2026-11-30", estimados: [], ...extra }, 2026);

prueba("el conteo de 2026 arranca el 30-nov-2026 y no mira para atrás; los otros años, el 1 de enero", () => {
  assert.equal(inicioPorDefecto(2026), "2026-11-30");
  assert.equal(inicioPorDefecto(2027), "2027-01-01");
  const c = leerAnio(null, 2026);
  assert.equal(c.contarDesde, "2026-11-30"); assert.equal(c.limite, LIMITE_MEI); assert.equal(c.existe, false);
  assert.ok(cuenta(D("2026-11-30", 100), c), "el día de hoy ya cuenta");
  assert.ok(!cuenta(D("2026-11-29", 100), c), "lo de antes no cuenta");
  assert.ok(!cuenta(D("2025-12-15", 100), c), "ni lo de otro año");
});
prueba("un depósito «en camino» se muestra pero no suma hasta que llega", () => {
  const c = cfg26();
  const r = resumen(c, [D("2026-12-04", 400.76, { estado: "esperado" }), D("2026-12-10", 1000)], "2026-12-05");
  assert.equal(r.recibido, 1000); assert.equal(r.enCamino, 400.76); assert.equal(r.acumulado, 1000);
  assert.equal(r.proyeccion, 1400.76, "la proyección sí cuenta lo que está en camino");
});
prueba("acumulado = depósitos contados + lo que declara Esteban; lo «esperado» sólo mueve la proyección", () => {
  const c = cfg26({ estimados: [
    { tipo: "declarado", concepto: "Actividad personal", monto: 20000 },
    { tipo: "esperado", concepto: "Airbnb dic", monto: 30000 }] });
  const r = resumen(c, [D("2026-12-02", 5000), D("2026-12-20", 7000)], "2026-12-21");
  assert.equal(r.declarado, 20000); assert.equal(r.esperado, 30000);
  assert.equal(r.acumulado, 32000, "12.000 de depósitos + 20.000 declarados");
  assert.equal(r.proyeccion, 50000, "declarado + lo mayor entre lo recibido y lo esperado de Airbnb");
  assert.equal(r.restante, 49000);
  // si ya entró más de lo esperado, manda lo que entró
  const r2 = resumen(c, [D("2026-12-02", 40000)], "2026-12-21");
  assert.equal(r2.proyeccion, 60000);
});
prueba("los escalones del límite: 75 % atención, 90 % cerca, más de 100 % excedido, más de 120 % retroactivo", () => {
  assert.equal(nivel(0, 81000), "ok"); assert.equal(nivel(60749, 81000), "ok");
  assert.equal(nivel(60750, 81000), "atencion"); assert.equal(nivel(72899, 81000), "atencion");
  assert.equal(nivel(72900, 81000), "cerca"); assert.equal(nivel(81000, 81000), "cerca", "justo en el límite todavía se puede");
  assert.equal(nivel(81000.01, 81000), "excedido"); assert.equal(nivel(97200, 81000), "excedido", "hasta el 20 % más se sigue como MEI");
  assert.equal(nivel(97200.01, 81000), "retroactivo");
  assert.equal(TOLERANCIA, 0.2);
  assert.equal(nivel(500, 0), "ok", "sin límite cargado no se inventa una alarma");
});
prueba("el límite es un dato: si cambia la ley, se edita y la cuenta lo sigue (no está escrito en la cuenta)", () => {
  const c = cfg26({ limite: 100000, estimados: [{ tipo: "declarado", concepto: "x", monto: 85000 }] });
  const r = resumen(c, [], "2026-12-01");
  assert.equal(r.limite, 100000); assert.equal(r.nivel, "atencion"); assert.equal(r.tope, 120000);
  assert.equal(leerAnio({ limite: -5 }, 2026).limite, LIMITE_MEI, "un límite inválido vuelve al valor inicial");
  const src = fs.readFileSync("interno/mei-core.js", "utf8");
  assert.equal((src.match(/81000/g) || []).length, 1, "el 81000 está escrito UNA sola vez (el valor inicial)");
});
prueba("cuánto se puede seguir recibiendo por mes hasta el 31/12", () => {
  const c = cfg26({ estimados: [{ tipo: "declarado", concepto: "x", monto: 60000 }] });
  const r = resumen(c, [], "2026-12-15");
  assert.equal(r.restante, 21000);
  assert.ok(r.mesesQueQuedan > 0.5 && r.mesesQueQuedan < 0.6, "quedan 17 días: " + r.mesesQueQuedan);
  assert.equal(r.porMes, 21000, "con menos de un mes, es todo lo que queda");
  const r1 = resumen(c, [], "2026-12-01");
  assert.ok(r1.porMes > 20000 && r1.porMes < 21000, "con 31 días, un poco menos de lo que queda: " + r1.porMes);
  const p = resumen(cfg26(), [], "2026-01-15");
  assert.ok(p.mesesQueQuedan > 11 && p.mesesQueQuedan < 12, "a mitad de enero quedan casi 12 meses: " + p.mesesQueQuedan);
  assert.equal(resumen(cfg26(), [], "2025-06-01").mesesQueQuedan, 12, "un año que todavía no empezó tiene los 12");
  assert.equal(resumen(cfg26({ estimados: [{ tipo: "declarado", concepto: "x", monto: 90000 }] }), [], "2026-12-01").porMes, 0, "pasado el límite no hay margen");
  assert.equal(resumen(cfg26(), [], "2027-01-10").mesesQueQuedan, 0, "un año que ya terminó no tiene meses por delante");
});
prueba("los depósitos por mes (las barras) suman sólo lo contado", () => {
  const r = resumen(cfg26(), [D("2026-11-29", 999), D("2026-11-30", 100), D("2026-12-03", 250.5), D("2026-12-20", 49.5), D("2026-12-25", 70, { estado: "esperado" })], "2026-12-26");
  assert.equal(r.mensual[10], 100); assert.equal(r.mensual[11], 300); assert.equal(r.cantidad, 3);
});
prueba("lo que se guarda: filas vacías no, montos sin negativos, tipos y orígenes conocidos", () => {
  assert.equal(leerEstimado({}), null); assert.equal(leerEstimado({ concepto: "  ", monto: 0 }), null);
  const e = leerEstimado({ tipo: "raro", concepto: "  Mi   actividad ", monto: "-30" });
  assert.equal(e.tipo, "declarado"); assert.equal(e.concepto, "Mi actividad"); assert.equal(e.monto, 0);
  assert.equal(leerEstimado({ monto: "1.234,5".replace(".", "") }).monto, 1234.5, "acepta la coma decimal");
  assert.equal(leerDeposito({ fecha: "2026-13-40", monto: 5 }), null); assert.equal(leerDeposito({ fecha: "2026-12-01", monto: 0 }), null);
  assert.equal(leerDeposito({ fecha: "2026-12-01", monto: 5, origen: "x", estado: "?" }, "i").origen, "otro");
  const g = paraGuardarAnio(cfg26({ estimados: [{ tipo: "declarado", concepto: "a", monto: 1 }, {}] }));
  assert.deepEqual(Object.keys(g).sort(), ["anio", "contarDesde", "estimados", "limite", "registro"]); assert.equal(g.estimados.length, 1);
  assert.deepEqual(Object.keys(paraGuardarDeposito(D("2026-12-01", 10))).sort(), ["estado", "fecha", "monto", "nota", "origen"]);
  const reg = Array.from({ length: 40 }, (_, i) => ({ en: "x", por: "p", que: "c" + i }));
  assert.equal(leerAnio({ registro: reg }, 2026).registro.length, 30, "el registro de cambios guarda los últimos 30");
});
prueba("el registro de cambios dice qué cambió", () => {
  const a = cfg26(), b = cfg26({ estimados: [{ tipo: "declarado", concepto: "x", monto: 12000 }], limite: 90000 });
  const t = describirCambio(a, b);
  assert.match(t, /declarado R\$ 0 → R\$ 12\.000/); assert.match(t, /límite R\$ 81\.000 → R\$ 90\.000/);
  assert.equal(describirCambio(a, cfg26()), "");
});
prueba("«llegada estimada 4-dic» se lee como fecha; si el mes cae antes, es del año siguiente", () => {
  assert.equal(llegadaEstimada("Enviado · llegada estimada 4-dic", "2026-11-29"), "2026-12-04");
  assert.equal(llegadaEstimada("Enviado · llegada estimada 3-ene", "2026-12-30"), "2027-01-03");
  assert.equal(llegadaEstimada("Enviado", "2026-11-02"), null);
  assert.equal(llegadaEstimada("llegada estimada 4-xyz", "2026-11-29"), null);
});
prueba("traer los pagos de Airbnb: desde la fecha de inicio, en camino si falta llegada, y sin repetir", () => {
  const inf = [{ id: "2026-11-pagos", pagos: [
    { fecha: "2026-11-29", monto: 400.76, estado: "Enviado · llegada estimada 4-dic" },
    { fecha: "2026-11-02", monto: 2979.5, estado: "Enviado" }] },
    { id: "2026-05", pagos: [] }, { id: "2025" }];
  const c = cfg26();
  const n = pagosNuevos(inf, c, [], "2026-11-30");
  assert.equal(n.length, 1, "el pago anterior al 30-nov no entra");
  assert.deepEqual([n[0].fecha, n[0].monto, n[0].estado, n[0].origen], ["2026-12-04", 400.76, "esperado", "airbnb"]);
  assert.equal(n[0].id, "ab-2026-11-29-40076");
  assert.equal(pagosNuevos(inf, c, [{ id: n[0].id }], "2026-11-30").length, 0, "ya cargado: no se repite");
  assert.equal(pagosNuevos(inf, c, [{ id: "otro", ref: n[0].ref }], "2026-11-30").length, 0, "ni por la referencia");
  const viejo = pagosNuevos([{ id: "i", pagos: [{ fecha: "2026-12-01", monto: 50, estado: "Enviado" }] }], c, [], "2026-12-20");
  assert.equal(viejo[0].estado, "recibido", "sin llegada y con más de 7 días, ya llegó");
  assert.equal(pagosNuevos(inf, cfg26({ contarDesde: "2026-12-05" }), [], "2026-12-06").length, 0, "si el conteo empieza después, no entra");
});

prueba("un pago registrado en Impuestos es UN depósito: ni se duplica con el que ya estaba ni lo trae de nuevo la captura", () => {
  const p = { fecha: "2026-12-04", monto: 400.76, liqId: "L1" };
  const solo = depositoDeCobro(p, []);
  assert.equal(solo.existente, null); assert.equal(solo.nuevo.id, "liq-L1"); assert.equal(solo.nuevo.estado, "recibido");
  const camino = D("2026-12-03", 400.76, { estado: "esperado", ref: "airbnb:x" });
  assert.equal(depositoDeCobro(p, [camino]).existente, camino, "el que estaba en camino se marca recibido");
  assert.equal(depositoDeCobro(p, [D("2026-12-03", 400.76, { ref: "liq:otro" })]).existente, null, "otro pago ya registrado no se pisa");
  assert.equal(depositoDeCobro(p, [D("2026-12-03", 400.76, { origen: "directo" }), D("2026-10-03", 400.76), D("2026-12-03", 400)]).existente, null);
  const inf = [{ id: "i", pagos: [{ fecha: "2026-11-29", monto: 400.76, estado: "Enviado · llegada estimada 4-dic" }] }];
  assert.equal(pagosNuevos(inf, cfg26(), [leerDeposito({ ...solo.nuevo, fecha: "2026-12-05" }, "liq-L1")], "2026-12-20").length, 0);
});

console.log(`\n  ${pasadas} pasan, ${fallidas} fallan\n`);
process.exit(fallidas ? 1 : 0);
