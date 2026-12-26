// Banco de la continuidad de una estadía (interno/continuidad-core.js, continuidad-1): node netlify/pruebas/continuidad.mjs
import assert from "node:assert/strict"; import fs from "node:fs";
import { anteriorDe, siguienteDe, pegadaAntes, planContinuidad } from "../../interno/continuidad-core.js";
let ok = 0, mal = 0; const t = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + "\n    " + e.message); } };
const R = (id, cab, a, b, x = {}) => ({ id, cabanaId: cab, checkIn: a, checkOut: b, estado: "confirmada", clienteNombre: "Ana", adultos: 4, ninos: 0, ...x });
const A = R("a", "c2", "2026-12-20", "2026-12-28", { grupoId: "g1", clienteId: "k1" }), B = R("b", "c2", "2026-12-28", "2026-12-30", { grupoId: "g1", clienteId: "k1", adultos: 6, ninos: 2 });
const plan = (rs, as = [], hoy = "2026-12-26") => planContinuidad(rs, as, () => "Loft", hoy), abre = (id, x = {}) => ({ id, hecho: false, ...x });
t("mismo acuerdo o mismo cliente, pegadas: sigue", () => { assert.equal(anteriorDe(B, [A, B]).id, "a"); assert.equal(siguienteDe(A, [A, B]).id, "b"); assert.equal(anteriorDe({ ...B, grupoId: "g9" }, [A, B]).id, "a"); });
t("otra gente no sigue, salvo que se marque; y se puede decir que no", () => {
  const o = { ...B, grupoId: "g9", clienteId: null }; assert.equal(anteriorDe(o, [A, o]), null); assert.equal(pegadaAntes(o, [A, o]).id, "a");
  assert.equal(anteriorDe({ ...o, continuaDe: "a" }, [A]).id, "a"); assert.equal(anteriorDe({ ...B, continuaDe: "" }, [A]), null); assert.equal(anteriorDe({ ...B, continuaDe: "otra" }, [A]), null);
  assert.equal(anteriorDe({ ...o, clienteId: null, grupoId: null }, [{ ...A, clienteId: null, grupoId: null }]), null);
});
t("otra cabaña, un día en el medio, presupuesto o anulada: no", () => { for (const x of [{ cabanaId: "c3" }, { checkIn: "2026-12-29" }, { estado: "presupuesto" }, { estado: "anulada" }]) assert.equal(anteriorDe({ ...B, ...x }, [A]), null); assert.equal(anteriorDe(B, [{ ...A, estado: "anulada" }]), null); });
t("saca el check-out y la limpieza del medio, y pone la tarea y la salida de verdad", () => {
  const p = plan([A, B], [abre("checkout-a"), abre("limp-b"), abre("limp-a", { hecho: true })]);
  assert.deepEqual(p.borrar.sort(), ["checkout-a", "limp-b"]); assert.deepEqual(p.crear.map((x) => [x.id, x.datos.fase, x.datos.fechaInicio]), [["interno-b", "interno", "2026-12-28"], ["checkout-b", "salida", "2026-12-30"]]);
  assert.match(p.crear[0].datos.detalle, /de 4 a 8 personas/);
});
t("es estable: lo que ya está no se reescribe, ni el texto corregido a mano; lo hecho no se toca", () => {
  const as = [abre("interno-b", { cabanaId: "c2", fechaInicio: "2026-12-28", fechaVencimiento: "2026-12-28", titulo: "A mano" }), abre("checkout-b", { cabanaId: "c2", fechaInicio: "2026-12-30", fechaVencimiento: "2026-12-30" }), abre("limp-b", { hecho: true }), abre("checkout-a", { hecho: true })];
  assert.deepEqual(plan([A, B], as), { crear: [], corregir: [], borrar: [] });
  assert.deepEqual(plan([A, { ...B, checkOut: "2026-12-31" }], as).corregir, [{ id: "checkout-b", datos: { fechaInicio: "2026-12-31", fechaVencimiento: "2026-12-31" } }]);
});
t("si se desmarca o se anula, vuelve el control de salida de la primera", () => {
  for (const x of [{ continuaDe: "" }, { estado: "anulada" }]) { const p = plan([A, { ...B, ...x }], [abre("limp-a", { hecho: true }), abre("interno-b")]); assert.deepEqual(p.crear.map((y) => y.id), ["checkout-a"]); assert.deepEqual(p.borrar, ["interno-b"]); }
});
t("tres seguidas: una sola salida, la última; lejos todavía no se crea", () => {
  const C = R("c", "c2", "2026-12-30", "2027-01-05", { grupoId: "g1" }); assert.deepEqual(plan([A, B, C]).crear.map((x) => x.id), ["interno-b", "interno-c", "checkout-c"]);
  assert.deepEqual(plan([A, B], [], "2026-12-10").crear.map((x) => x.id), ["interno-b"]);
});
t("sin continuidad no propone nada", () => assert.deepEqual(plan([A, R("z", "c2", "2026-12-28", "2027-01-02")], [abre("checkout-a"), abre("limp-z")]), { crear: [], corregir: [], borrar: [] }));
t("las pantallas la usan", () => { const l = (f) => fs.readFileSync(new URL("../../interno/" + f, import.meta.url), "utf8"); assert.match(l("reservas-core.js"), /planContinuidad\(/); assert.match(l("reservas.html"), /datos\.continuaDe =/); for (const f of ["index.html", "calendario.html", "sw.js"]) assert.match(l(f), /continuidad-core\.js/); });
console.log(`\n${ok} pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
