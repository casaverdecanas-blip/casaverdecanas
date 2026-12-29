// netlify/pruebas/parrillero.mjs — las reservas del parrillero en palabras y su aviso (parrillero-core-1, 28-dic-2026). Datos inventados.
import assert from "node:assert/strict"; import fs from "node:fs";
import { tramos, cuandoDe, apura, textoDelAviso } from "../../interno/parrillero-core.js";
const leer = (n) => fs.readFileSync(new URL("../../interno/" + n, import.meta.url), "utf8");
let ok = 0, mal = 0; const prueba = (n, f) => { try { f(); ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + "\n    " + e.message); } };
const T = (fecha, franja, cabanaId = "c1", origen = "equipo") => ({ fecha, franja, cabanaId, origen });
prueba("noches seguidas del mismo alojamiento son una sola reserva, también al cambiar de mes", () => {
  const l = tramos([T("2027-02-01", "noche"), T("2027-01-31", "noche"), T("2027-01-30", "noche"), T("2027-02-03", "noche")]);
  assert.equal(l.length, 2); assert.deepEqual([l[0].desde, l[0].hasta, l[0].dias], ["2027-01-30", "2027-02-01", 3]); });
prueba("dos alojamientos, o el equipo y un huésped, no se mezclan; los dos turnos son «todo el día»", () => {
  assert.equal(tramos([T("2027-01-01", "noche"), T("2027-01-02", "noche", "c2")]).length, 2); assert.equal(tramos([T("2027-01-01", "noche"), T("2027-01-02", "noche", "c1", "huesped")]).length, 2);
  assert.match(cuandoDe(tramos([T("2027-01-01", "noche"), T("2027-01-01", "mediodia")])[0]), /todo el día/); });
prueba("cuándo: hoy, mañana o la fecha; apura si es hoy o mañana", () => {
  const [t] = tramos([T("2027-01-01", "noche")]); assert.equal(cuandoDe(t, "2027-01-01"), "HOY a la noche"); assert.equal(cuandoDe(t, "2026-12-31"), "MAÑANA a la noche"); assert.equal(cuandoDe(t, "2026-12-20"), "vie 1/1 a la noche");
  assert.ok(apura(t, "2026-12-31") && !apura(t, "2026-12-30") && !apura(t, "2027-01-02")); });
prueba("el aviso dice qué, dónde, cuándo y quién, corto", () => {
  const x = textoDelAviso([T("2027-01-01", "noche")], () => "Loft", "Ana"); assert.match(x, /reservado\nLoft · vie 1\/1 a la noche\nLo anotó Ana/); assert.match(textoDelAviso([T("2027-01-01", "noche")], () => "Loft", "Ana", true), /liberado[\s\S]*Lo liberó Ana/); assert.ok(x.length < 300); });
prueba("reservar y liberar avisan DESPUÉS de guardar, y el aviso se puede apagar en Mis avisos", () => {
  const p = leer("parrillero.html"); assert.equal((p.match(/await b\.commit\(\);[^\n]*\n[^\n]*avisar\(/g) || []).length, 2); assert.match(leer("nucleo.js"), /id: 'parrillero', label: 'Reservas del parrillero'/); });
prueba("está en el Inicio y en lo que espera de Timón", () => { for (const n of ["index.html", "pendientes.js"]) assert.match(leer(n), /parrillero-core\.js/, n); });
console.log(`\n${ok} pasadas, ${mal} fallidas`); process.exit(mal ? 1 : 0);
