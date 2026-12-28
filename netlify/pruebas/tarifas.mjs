// Banco de interno/tarifas-core.js — sin red ni npm:
//   node netlify/pruebas/tarifas.mjs
// Lo que importa (30-nov-2026): la diaria de cada noche sale de la base y de UNA temporada (la más
// específica) más los modificadores por día; nunca sale del piso y el techo; la sugerencia dice por qué;
// la calibración con el historial de Airbnb no inventa con pocos datos y no guarda nombres.
import assert from "node:assert/strict";
import fs from "node:fs";
import { leerTarifa, leerRegla, paraGuardarPublico, paraGuardarPrivado, precioDesde, precioDelDia, sugerencia, cotizar, agruparNoches, lugarAlrededor, reglaQueManda, pascua, temporadasIniciales,
  leerCsvAirbnb, numeroDe, fechaDe, calibrar, reglasDeCalibracion, aplicarCalibracion, sumarDias } from "../../interno/tarifas-core.js";

let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };

const cab = { tarifas: { noche: 300, limpieza: 250, extraPersona: 50, moneda: "BRL" }, capacidad: { base: 6 } };
const T = (extra = {}) => leerTarifa({ reglas: [], ...extra }, cab);

prueba("tarifas-2: TODO lo público vive en cabanas/{id}.tarifas y manda sobre lo viejo de tarifas/{id}", () => {
  const c = { tarifas: { noche: 300, limpieza: 250, extraPersona: 50, moneda: "BRL", piso: 280, techo: 2000,
    reglas: [{ nombre: "Enero", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo: "porc", valor: 100 }] }, capacidad: { base: 6 } };
  const t = leerTarifa({ reglas: [{ nombre: "Vieja", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo: "porc", valor: 900 }], piso: 1, ajustes: { ultimoMinuto: { dias: 3, porc: 5 } } }, c);
  assert.deepEqual(t.reglas.map((r) => r.nombre), ["Enero"]); assert.equal(t.piso, 280); assert.equal(t.techo, 2000);
  assert.equal(t.ajustes.ultimoMinuto.dias, 3, "los ajustes siguen siendo privados");
  const pub = paraGuardarPublico(t), priv = paraGuardarPrivado(t);
  assert.deepEqual(Object.keys(pub).sort(), ["extraPersona", "limpieza", "moneda", "noche", "piso", "reglas", "techo"]);
  assert.equal(pub.noche, 300); assert.ok(!("ajustes" in pub) && !("calibracion" in pub));
  assert.deepEqual(Object.keys(priv), ["ajustes"]);
  const legado = leerTarifa({ reglas: [{ nombre: "Vieja", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo: "porc", valor: 50 }], piso: 100 }, cab);
  assert.deepEqual(legado.reglas.map((r) => r.nombre), ["Vieja"], "si la cabaña todavía no tiene reglas, se leen las de tarifas-1"); assert.equal(legado.piso, 100);
});
prueba("para el sitio: «desde» es la diaria más baja de la semana que viene, sólo con las reglas", () => {
  const t = leerTarifa(null, { tarifas: { noche: 300, limpieza: 250, reglas: [
    { nombre: "Enero", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo: "porc", valor: 150 },
    { nombre: "Fin de semana", tipo: "dias", dias: [5, 6], modo: "porc", valor: 10 } ] } });
  assert.equal(precioDesde(t, "2027-01-10"), 750); assert.equal(precioDesde(t, "2026-12-20"), 300);
  assert.equal(precioDesde(t, "2026-12-29"), 300, "las noches de diciembre que quedan en la semana");
  const q = cotizar(t, "2027-01-08", "2027-01-11", 2);
  assert.equal(q.subtotal, 825 + 825 + 750, "viernes y sábado de enero + domingo"); assert.equal(q.total, q.subtotal + 250);
});
prueba("sin documento propio, la base es la diaria publicada de la cabaña y la limpieza la suya", () => {
  const t = T();
  assert.equal(t.base, 300); assert.equal(t.limpieza, 250); assert.equal(t.personasBase, 6);
  assert.equal(precioDelDia(t, "2026-06-10").precio, 300);
});
prueba("una temporada sube o baja por porcentaje, por monto o fija el precio", () => {
  const r = (modo, valor) => T({ reglas: [{ nombre: "X", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo, valor }] });
  assert.equal(precioDelDia(r("porc", 150), "2027-01-10").precio, 750);
  assert.equal(precioDelDia(r("monto", -50), "2027-01-10").precio, 250);
  assert.equal(precioDelDia(r("fijo", 999), "2027-01-10").precio, 1000, "se redondea de a 5");
  assert.equal(precioDelDia(r("porc", 150), "2027-02-01").precio, 300, "fuera del rango, la base");
});
prueba("gana UNA temporada: la fecha puntual antes que el rango, y entre rangos el más corto (Réveillon le gana a Diciembre)", () => {
  const t = T({ reglas: [
    { id: "a", nombre: "Diciembre", tipo: "rango", desde: "2026-12-01", hasta: "2026-12-31", modo: "porc", valor: 50 },
    { id: "b", nombre: "Réveillon", tipo: "rango", desde: "2026-12-27", hasta: "2027-01-02", modo: "porc", valor: 300 },
    { id: "c", nombre: "Navidad", tipo: "fecha", desde: "2026-12-31", modo: "fijo", valor: 2000 } ] });
  assert.equal(reglaQueManda(t, "2026-12-10").nombre, "Diciembre");
  assert.equal(reglaQueManda(t, "2026-12-28").nombre, "Réveillon");
  assert.equal(reglaQueManda(t, "2026-12-31").nombre, "Navidad");
  assert.equal(precioDelDia(t, "2026-12-28").precio, 1200);
});
prueba("el fin de semana se SUMA a la temporada (el sábado de enero es enero y sábado)", () => {
  const t = T({ reglas: [
    { nombre: "Enero", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo: "porc", valor: 100 },
    { nombre: "Fin de semana", tipo: "dias", dias: [5, 6], modo: "porc", valor: 10 } ] });
  const sab = "2027-01-09", mie = "2027-01-06";
  assert.equal(new Date(sab + "T00:00:00Z").getUTCDay(), 6);
  assert.equal(precioDelDia(t, mie).precio, 600);
  const s = precioDelDia(t, sab);
  assert.equal(s.precio, 660); assert.deepEqual(s.ajustes, ["Fin de semana"]); assert.equal(s.temporada, "Enero");
});
prueba("un PRECIO FIJO de temporada no lo mueve el fin de semana", () => {
  const t = T({ reglas: [
    { nombre: "Réveillon", tipo: "rango", desde: "2026-12-27", hasta: "2027-01-02", modo: "fijo", valor: 1500 },
    { nombre: "Fin de semana", tipo: "dias", dias: [5, 6], modo: "porc", valor: 10 } ] });
  assert.equal(new Date("2027-01-01T00:00:00Z").getUTCDay(), 5);
  assert.equal(precioDelDia(t, "2027-01-01").precio, 1500); assert.deepEqual(precioDelDia(t, "2027-01-01").ajustes, []);
});
prueba("piso y techo: lo calculado nunca sale de ahí, y se dice", () => {
  const t = T({ piso: 280, techo: 1000, reglas: [
    { nombre: "Baja", tipo: "rango", desde: "2027-05-01", hasta: "2027-05-31", modo: "porc", valor: -30 },
    { nombre: "Locura", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo: "porc", valor: 900 } ] });
  assert.deepEqual([precioDelDia(t, "2027-05-10").precio, precioDelDia(t, "2027-05-10").tope], [280, "piso"]);
  assert.deepEqual([precioDelDia(t, "2027-01-10").precio, precioDelDia(t, "2027-01-10").tope], [1000, "techo"]);
});
prueba("el mínimo de noches sale de la temporada que manda", () => {
  const t = T({ reglas: [{ nombre: "Réveillon", tipo: "rango", desde: "2026-12-27", hasta: "2027-01-02", modo: "porc", valor: 300, minNoches: 5 }] });
  assert.equal(precioDelDia(t, "2026-12-30").minNoches, 5); assert.equal(precioDelDia(t, "2026-11-30").minNoches, 1);
});
prueba("la sugerencia: noche libre cercana baja, casa llena sube, ocupada no se toca; siempre dice por qué y respeta el piso", () => {
  const t = T({ piso: 280 });
  const cerca = sugerencia(t, "2026-12-03", { hoy: "2026-11-30" });
  assert.equal(cerca.precio, 280, "300 −10% = 270, pero el piso es 280"); assert.ok(cerca.motivos.some((m) => /noche libre a 3 días/.test(m)));
  const llena = sugerencia(t, "2026-12-03", { hoy: "2026-11-30", otrasOcupadas: 1 });
  assert.equal(llena.precio, 330); assert.ok(llena.motivos.some((m) => /resto de la casa/.test(m)));
  assert.equal(sugerencia(t, "2026-12-03", { hoy: "2026-11-30", ocupada: true }).precio, 300);
  assert.deepEqual(sugerencia(t, "2027-06-10", { hoy: "2026-11-30" }).motivos, ["precio base (baja temporada)"]);
});
prueba("cotizar: noche a noche + limpieza + personas extra, y avisa si no llega al mínimo", () => {
  const t = T({ reglas: [{ nombre: "Enero", tipo: "rango", desde: "2027-01-01", hasta: "2027-01-31", modo: "porc", valor: 100, minNoches: 5 }] });
  const c = cotizar(t, "2027-01-04", "2027-01-07", 8);
  assert.equal(c.cantidad, 3); assert.equal(c.subtotal, 1800); assert.equal(c.limpieza, 250);
  assert.equal(c.extra, 2 * 50 * 3); assert.equal(c.total, 1800 + 250 + 300); assert.equal(c.cumpleMinimo, false); assert.equal(c.minNoches, 5);
  assert.equal(cotizar(t, "2027-01-07", "2027-01-04"), null);
});
prueba("Pascua y Carnaval se calculan solos (2027: Pascua 28-mar, carnaval 6 a 10-feb)", () => {
  assert.equal(pascua(2027), "2027-03-28"); assert.equal(pascua(2026), "2026-04-05"); assert.equal(pascua(2028), "2028-04-16");
  const ini = temporadasIniciales(2026);
  const carn = ini.find((r) => r.nombre === "Carnaval"), rev = ini.find((r) => r.nombre === "Réveillon"), ss = ini.find((r) => r.nombre === "Semana Santa");
  assert.deepEqual([carn.desde, carn.hasta], ["2027-02-06", "2027-02-10"]);
  assert.deepEqual([rev.desde, rev.hasta], ["2026-12-27", "2027-01-02"]);
  assert.deepEqual([ss.desde, ss.hasta], ["2027-03-25", "2027-03-28"]);
  assert.ok(ini.every((r) => r.provisoria && r.origen === "inicial"));
  const t = T({ reglas: ini });
  assert.equal(reglaQueManda(t, "2027-02-08").nombre, "Carnaval", "carnaval le gana a febrero");
});
prueba("las reglas se limpian: fechas inválidas, rango al revés y días vacíos se descartan", () => {
  assert.equal(leerRegla({ tipo: "rango", desde: "2027-02-30", hasta: "2027-03-01" }), null);
  assert.equal(leerRegla({ tipo: "rango", desde: "2027-03-01", hasta: "2027-02-01" }), null);
  assert.equal(leerRegla({ tipo: "dias", dias: [] }), null);
  assert.equal(leerRegla({ tipo: "fecha", desde: "2027-01-01" }).hasta, "2027-01-01");
  const g = paraGuardarPublico(T({ reglas: [{ tipo: "rango", desde: "2027-01-01", hasta: "2027-01-02", valor: "10" }, { tipo: "dias" }] }));
  assert.equal(g.reglas.length, 1); assert.equal(g.reglas[0].valor, 10);
});
prueba("números y fechas del CSV en los tres idiomas", () => {
  assert.equal(numeroDe("R$ 1.234,56"), 1234.56); assert.equal(numeroDe("1,234.56"), 1234.56); assert.equal(numeroDe("850"), 850);
  assert.equal(fechaDe("01/15/2025", false), "2025-01-15"); assert.equal(fechaDe("15/01/2025", true), "2025-01-15");
  assert.equal(fechaDe("2025-01-15", true), "2025-01-15"); assert.equal(fechaDe("13/02/2025", false), "2025-02-13", "un día > 12 se acomoda solo");
});
const CSV_EN = `Date,Type,Confirmation Code,Start Date,Nights,Guest,Listing,Details,Reference Code,Currency,Amount,Paid Out,Host Fee,Cleaning Fee,Gross Earnings
01/20/2025,Reservation,HM1,01/03/2025,10,Fulano De Tal,Loft en Canasvieiras,,,BRL,"6,500.00",,,"300.00","7,300.00"
02/10/2025,Payout,,,,,,,,BRL,,"6,500.00",,,
06/02/2025,Reservation,HM2,06/01/2025,5,Mengana,Loft en Canasvieiras,,,BRL,1500.00,,,250.00,"1,750.00"
06/20/2025,Reservation,HM3,06/15/2025,4,Otro,Loft en Canasvieiras,,,BRL,1200.00,,,250.00,"1,450.00"
12/31/2024,Reservation,HM4,12/30/2024,4,Uno,Loft en Canasvieiras,,,BRL,4000.00,,,250.00,"4,250.00"`;
prueba("lee el CSV de Ganancias de Airbnb: sólo reservas, por noche SIN limpieza, y sin nombres de huéspedes", () => {
  const r = leerCsvAirbnb(CSV_EN);
  assert.equal(r.error, ""); assert.equal(r.filas.length, 4); assert.equal(r.descartadas, 1);
  assert.equal(r.filas[0].porNoche, 700, "(7300 − 300) / 10"); assert.deepEqual(r.anuncios, ["Loft en Canasvieiras"]);
  assert.ok(!JSON.stringify(r).includes("Fulano"), "se coló el nombre de un huésped");
});
prueba("lee el CSV en portugués con punto y coma y fechas día/mes", () => {
  const pt = "Data;Tipo;Data de início;Noites;Hóspede;Anúncio;Valor;Taxa de limpeza;Ganhos brutos\n20/01/2025;Reserva;03/01/2025;2;Fulano;Cabana;\"1.000,00\";\"200,00\";\"1.200,00\"";
  const r = leerCsvAirbnb(pt);
  assert.equal(r.filas.length, 1); assert.equal(r.filas[0].inicio, "2025-01-03"); assert.equal(r.filas[0].porNoche, 500);
});
prueba("un CSV que no es de Airbnb lo dice en vez de inventar", () => {
  assert.match(leerCsvAirbnb("a,b\n1,2").error, /columnas/);
  assert.match(leerCsvAirbnb("").error, /vacío/);
});
prueba("calibrar: diaria media por mes repartiendo cada estadía en los meses que toca; un mes con pocas noches no da factor", () => {
  const { filas } = leerCsvAirbnb(CSV_EN);
  const cal = calibrar(filas, 300, 5);
  const m = (n) => cal.meses[n - 1];
  assert.equal(m(1).noches, 12, "10 de enero + 2 de la de fin de año"); assert.equal(m(12).noches, 2);
  assert.equal(m(6).noches, 9); assert.equal(m(6).adr, 300); assert.equal(m(6).factor, 1);
  assert.equal(m(12).factor, null, "2 noches no alcanzan");
  assert.equal(m(1).adr, 750, "(10 × 700 + 2 × 1000) / 12"); assert.equal(m(1).factor, 2.5);
  assert.equal(cal.reservas, 4);
});
prueba("sin base, la referencia es la mediana de los meses más baratos", () => {
  const { filas } = leerCsvAirbnb(CSV_EN);
  assert.equal(calibrar(filas, 0, 5).referencia, 300);
});
prueba("la calibración reemplaza las reglas iniciales de esos meses; Réveillon, Carnaval y lo hecho a mano se quedan", () => {
  const { filas } = leerCsvAirbnb(CSV_EN);
  const nuevas = reglasDeCalibracion(calibrar(filas, 300, 5), 2026);
  assert.deepEqual(nuevas.map((r) => [r.nombre, r.desde, r.hasta, r.valor]), [["Enero (calibrado)", "2027-01-01", "2027-01-31", 150]]);
  const mano = { id: "m", nombre: "Feriado de Floripa", tipo: "fecha", desde: "2027-03-23", hasta: "2027-03-23", modo: "porc", valor: 20 };
  const juntas = aplicarCalibracion([...temporadasIniciales(2026), mano], nuevas);
  const nombres = juntas.map((r) => r.nombre);
  assert.ok(!nombres.includes("Enero")); assert.ok(nombres.includes("Enero (calibrado)"));
  assert.ok(nombres.includes("Réveillon") && nombres.includes("Carnaval") && nombres.includes("Febrero") && nombres.includes("Feriado de Floripa"));
  assert.equal(aplicarCalibracion(juntas, nuevas).filter((r) => r.nombre === "Enero (calibrado)").length, 1, "calibrar dos veces no duplica");
  assert.equal(juntas.find((r) => r.nombre === "Enero (calibrado)").minNoches, 5, "el mínimo de noches de enero se hereda");
});
prueba("una estadía elegida en el calendario: la salida no se cobra, y las noches juntas suman lo mismo que la cotización (28-dic)", () => {
  const T = leerTarifa({}, { capacidad: { base: 2 }, tarifas: { noche: 300, limpieza: 150, reglas: [{ id: "c", nombre: "Carnaval", tipo: "rango", desde: "2027-02-06", hasta: "2027-02-10", modo: "porc", valor: 200 }] } });
  const q = cotizar(T, "2027-02-01", "2027-02-12", 2), g = agruparNoches(q.noches);
  assert.equal(q.cantidad, 11); assert.equal(g.reduce((s, x) => s + x.noches, 0), 11); assert.equal(g.reduce((s, x) => s + x.subtotal, 0), q.subtotal);
  assert.deepEqual(g.map((x) => [x.noches, x.precio]), [[6, 300], [5, 900]]); assert.equal(q.total, 6 * 300 + 5 * 900 + 150);
});
prueba("las noches sueltas que quedan pegadas a otra reserva: 0 es cambio en el día, null es que no hay ninguna cerca (28-dic)", () => {
  const oc = new Set(["2027-01-28", "2027-02-12", "2027-02-13"]), f = (d) => oc.has(d);
  assert.deepEqual(lugarAlrededor(f, "2027-02-01", "2027-02-12", "2026-12-28"), { antes: 3, despues: 0 });
  assert.deepEqual(lugarAlrededor(f, "2027-03-20", "2027-03-25", "2026-12-28"), { antes: null, despues: null });
  assert.deepEqual(lugarAlrededor(() => true, "2026-12-28", "2026-12-30", "2026-12-28"), { antes: null, despues: 0 }, "antes de hoy no se mira");
});
prueba("la pantalla está cableada: nav, caché, reglas y sin history.back", () => {
  const r = (f) => fs.readFileSync(new URL("../../interno/" + f, import.meta.url), "utf8");
  assert.match(r("nucleo.js"), /id: 'tarifas'[^}]*href: '\.\/tarifas\.html'/);
  assert.match(r("sw.js"), /'\.\/tarifas\.html'/); assert.match(r("sw.js"), /'\.\/tarifas-core\.js'/);
  assert.match(r("firestore.rules"), /match \/tarifas\/\{id\} \{/);
  const p = r("tarifas.html");
  assert.match(p, /from '\.\/tarifas-core\.js'/); assert.match(p, /cv-pegado-abajo|renderNav/); assert.doesNotMatch(p, /history\.back\(/);
  assert.doesNotMatch(p, /localStorage\.setItem\([^)]*csv/i, "el CSV no se guarda");
  // tarifas-2: un solo lugar. «Datos de cabañas» ya no edita precios; Tarifas escribe la cabaña (público) y tarifas/ (privado) en un lote;
  // el sitio calcula con la MISMA cuenta; la regla deja a `reservas` tocar sólo `tarifas` de la cabaña.
  const cab = r("cabanas.html");
  assert.doesNotMatch(cab, /id="fNoche"|id="fLimpieza"|id="fExtra"/); assert.doesNotMatch(cab, /tarifas:\s*\{\s*noche:\s*Math/);
  assert.match(p, /lote\.update\(doc\(db, 'cabanas', cabId\), \{ tarifas:/); assert.match(p, /lote\.set\(doc\(db, 'tarifas', cabId\)/);
  const sitio = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
  assert.match(sitio, /from '\.\/interno\/tarifas-core\.js'/); assert.match(sitio, /precioDesde\(/); assert.match(sitio, /cotizar\(/);
  assert.match(r("firestore.rules"), /tiene\('reservas'\)\s*&& request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\['tarifas'\]\)/);
});

console.log("\n" + pasadas + " pasan, " + fallidas + " fallan");
process.exit(fallidas ? 1 : 0);
