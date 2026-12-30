// Banco de interno/hoy-core.js — sin red ni npm:  node netlify/pruebas/hoy.mjs
// Lo que importa (23-dic-2026): cada tarea esperada para hoy queda a la vista hasta que ALGUIEN contesta, y el teléfono avisa sólo los días con algo.
import assert from "node:assert/strict";
import fs from "node:fs";
import { esAjena, porTurno, textoEncargados, turnoDe, diaEsperado, vivas, sinResponder, respondidas, textoRespuesta, puedeEsperar, agendaDelDia, sumar, porLugar, antesDeTiempo, tieneAdentro, enUnaLinea } from "../../interno/hoy-core.js";
const leer = (r) => fs.readFileSync(new URL("../../interno/" + r, import.meta.url), "utf8");
let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const HOY = "2026-12-23";   // miércoles
const A = [
  { id: "pisc", titulo: "Aspirar la piscina", recurrenciaDias: 2, fechaInicio: "2026-12-23" },
  { id: "patio", titulo: "Barrer el patio", recurrenciaDias: 3, fechaInicio: "2026-12-22" },
  { id: "man", titulo: "Regar", recurrenciaDias: 2, fechaInicio: "2026-12-24" },
  { id: "suelto", titulo: "Pintar algún día", fechaInicio: "2026-11-01" },
  { id: "vence", titulo: "Pagar la luz", fechaVencimiento: "2026-12-23" },
  { id: "post", titulo: "Cambiar foco", fechaVencimiento: "2026-12-22", postergadaA: "2026-12-24" },
  { id: "limp", titulo: "Limpieza Loft", reservaId: "R1", fase: "entrada", fechaInicio: "2026-12-22", fechaVencimiento: "2026-12-23" },
  { id: "hecha", titulo: "Limpieza Jardín", reservaId: "R2", fase: "entrada", hecho: true, fechaInicio: "2026-12-19" },
  { id: "out", titulo: "Check-out Jardín", parentId: "hecha", reservaId: "R2", fase: "salida", fechaInicio: "2026-12-23" },
  { id: "bas", titulo: "Vieja", eliminado: true }, { id: "h", titulo: "Hija de vieja", parentId: "bas", recurrenciaDias: 1, fechaInicio: "2026-12-23" },
  { id: "priv", titulo: "Personal de otro", alcance: "personal", creadoPor: "beto", recurrenciaDias: 1, fechaInicio: "2026-12-23" },
  { id: "comp", titulo: "Comprar cloro", esCompra: true, fechaVencimiento: "2026-12-23" },
];
prueba("qué se espera hoy: lo que se repite, lo de una reserva y lo que vence; un pendiente sin día no", () => {
  assert.deepEqual(sinResponder(A, "ana", HOY).map((x) => [x.id, x.atraso]), [["patio", 1], ["limp", 1], ["pisc", 0], ["out", 0], ["vence", 0]]);
  assert.equal(diaEsperado(A[3]), ""); assert.equal(diaEsperado(A[5]), "2026-12-24");
});
prueba("lo borrado (y lo que cuelga) y lo personal de otro no aparecen; el control de salida de una limpieza hecha, sí", () => {
  const v = vivas(A, "ana").map((x) => x.id);
  assert.ok(!v.includes("h") && !v.includes("priv") && !v.includes("hecha")); assert.ok(v.includes("out"));
  assert.ok(vivas(A, "beto").some((x) => x.id === "priv"));
});
prueba("la limpieza de una cabaña a la que entran hoy no puede quedar para mañana", () => {
  assert.equal(puedeEsperar(A[6], HOY), false); assert.equal(puedeEsperar(A[6], "2026-12-22"), true); assert.equal(puedeEsperar(A[0], HOY), true);
});
prueba("lo respondido hoy se ve con quién lo hizo y quién lo dijo", () => {
  const B = [{ id: "a", titulo: "X", respuestaDia: { dia: HOY, estado: "hecha", nombre: "Ana", quien: "Beto", en: 2 } },
    { id: "b", titulo: "Y", respuestaDia: { dia: HOY, estado: "no-hace-falta", nombre: "Ana", texto: "llovió", en: 1 } }, { id: "c", titulo: "Z", respuestaDia: { dia: "2026-12-22", estado: "manana" } }];
  assert.deepEqual(respondidas(B, "ana", HOY).map((x) => x.id), ["a", "b"]);
  assert.equal(textoRespuesta(B[0].respuestaDia), "La hizo Beto · lo dijo Ana");
  assert.equal(textoRespuesta(B[1].respuestaDia), "No hace falta · lo dijo Ana · «llovió»");
  assert.equal(textoRespuesta({ estado: "hecha", nombre: "Ana", quien: "Ana" }), "La hizo Ana");
});
prueba("por lugar, sin preguntar por la carpeta, y lo hecho antes de tiempo también se puede marcar", () => {
  const B = [{ id: "m", titulo: "Piscina" }, { id: "l", titulo: "Limpiar", parentId: "m", recurrenciaDias: 1, fechaInicio: HOY }, { id: "c", titulo: "Cloro", parentId: "m", recurrenciaDias: 3, fechaInicio: "2026-12-25" },
    { id: "k", titulo: "Carteles", fechaVencimiento: HOY }, { id: "k1", titulo: "Cartel 1", parentId: "k", fechaVencimiento: HOY }, { id: "r", titulo: "Limpieza Loft", reservaId: "R", fase: "entrada", fechaInicio: HOY }];
  const f = sinResponder(B, "ana", HOY); assert.deepEqual(f.map((x) => x.id).sort(), ["k1", "l", "r"]);
  assert.deepEqual(porLugar(f, B).map((g) => [g.nombre, g.tareas.length]), [["Piscina", 1], ["Cabañas y huéspedes", 1], ["Carteles", 1]]);
  assert.deepEqual(antesDeTiempo(B, "ana", HOY).map((x) => x.id), ["c"]);
  assert.ok(sinResponder(B.map((x) => (x.id === "k1" ? { ...x, hecho: true } : x)), "ana", HOY).some((x) => x.id === "k"), "terminado lo de adentro, se pregunta por la carpeta");
  assert.equal(enUnaLinea({ detalle: "TITULO\n\nBarrer los bordes" }), "Barrer los bordes");
});
prueba("una carpeta con tareas sin terminar no se tilda, «Tareas» abre la lista de hoy y de ahí se va a editar", () => {
  assert.ok(tieneAdentro("m", [{ id: "l", parentId: "m" }]) && !tieneAdentro("m", [{ id: "l", parentId: "m", hecho: true }]));
  const a = leer("actividades.html"); assert.match(a, /!miCrono && !carpeta \?/); assert.match(a, /id="volver" href="\.\/hoy\.html"/); assert.match(leer("hoy.html"), /class="editar" href="\.\/actividades\.html/);
  assert.match(leer("nucleo.js"), /id: 'hoy', label: 'Tareas de hoy', corto: 'Tareas', href: '\.\/hoy\.html'[^}]*grupo: 'directo'/);
});
prueba("el teléfono avisa a la mañana y a la tarde, sólo los días con algo, y abre hoy.html", () => {
  const g = agendaDelDia(A, "ana", HOY);
  assert.deepEqual(g.map((x) => [x.id, x.h, x.dias[0]]), [["dia-2026-12-23-m", 9, 3], ["dia-2026-12-23-t", 18, 3], ["dia-2026-12-24-m", 9, 4], ["dia-2026-12-24-t", 18, 4]]);
  assert.deepEqual(g.map((x) => x.dia), ["2026-12-23", "2026-12-23", "2026-12-24", "2026-12-24"], "con su día: la APK no lo repite la semana que viene");
  assert.equal(g[0].titulo, "Para hoy: 5 tareas"); assert.match(g[0].texto, /Barrer el patio, Limpieza Loft.* y 1 más\. Elegí de cuál te encargás/);
  assert.ok(g.every((x) => x.ruta === "hoy.html" && x.texto.length <= 240 && x.titulo.length <= 80));
  assert.deepEqual(agendaDelDia([], "ana", HOY), []); assert.equal(sumar("2026-12-31", 1), "2027-01-01");
});
prueba("la base la escribe el motor, con las cuatro respuestas; la pantalla no toca actividades por su cuenta", () => {
  const core = leer("actividades-core.js"), f = core.slice(core.indexOf("Core.responderDia"), core.indexOf("// ── Cierre de ciclo (interno)"));
  for (const e of ["'hecha'", "'no-hace-falta'", "'manana'"]) assert.ok(f.includes("r.estado === " + e), e);
  assert.match(f, /_cerrarCiclo\(actId, act, \{ uid: quien\.uid/); assert.match(f, /postergadaA/);
  assert.doesNotMatch(leer("hoy.html"), /updateDoc|setDoc|addDoc/);
  assert.match(leer("sw.js"), /'\.\/hoy\.html'/); assert.match(leer("sw.js"), /'\.\/hoy-core\.js'/);
});

/* El motor de verdad contra una base de mentira: se reemplaza sólo su import de Firebase. */
const FALSO = `
const D = globalThis.__D, val = (v, viejo) => v && v.__u ? [...new Set([...(viejo || []), ...v.__u])] : v && v.__r ? (viejo || []).filter((x) => !v.__r.includes(x)) : v;
const db = {}, doc = (_, c, id) => ({ k: c + "/" + id }), collection = (_, c) => c, snap = (r) => ({ exists: () => !!D[r.k], data: () => D[r.k], id: r.k.split("/")[1] });
const getDoc = async (r) => snap(r), setDoc = async (r, d) => { D[r.k] = { ...d }; }, updateDoc = async (r, d) => { for (const k in d) { const [a, b] = k.split('.'); if (b) { D[r.k][a] = { ...(D[r.k][a] || {}), [b]: d[k] }; if (d[k] && d[k].__x) delete D[r.k][a][b]; } else D[r.k][k] = val(d[k], D[r.k][k]); } };
const deleteField = () => ({ __x: 1 });
let n = 0; const addDoc = async (c, d) => { const id = "n" + (++n); D[c + "/" + id] = d; return { id }; }, deleteDoc = async () => {};
const query = (c) => c, where = () => 0, limit = () => 0, or = () => 0, and = () => 0, sum = () => 0, getDocs = async () => ({ docs: [], empty: true, size: 0, forEach() {} }), getAggregateFromServer = async () => ({ data: () => ({ horas: 0, h: 0, total: 0 }) });
const serverTimestamp = () => 1, Timestamp = { now: () => ({ toMillis: () => 1 }) }, arrayUnion = (...x) => ({ __u: x }), arrayRemove = (...x) => ({ __r: x });
const runTransaction = async (_, f) => { const cola = []; const r = await f({ get: getDoc, update: (r, d) => cola.push([r, d]) }); for (const [q, d] of cola) await updateDoc(q, d); return r; };
`;
globalThis.__D = {};
const motor = leer("actividades-core.js").replace(/import \{[\s\S]*?\} from '\.\/firebase-init\.js';/, FALSO);
const { Core } = await import("data:text/javascript;base64," + Buffer.from(motor).toString("base64"));
const poner = (o) => { for (const k in globalThis.__D) delete globalThis.__D[k]; Object.assign(globalThis.__D, o); };
const D = globalThis.__D, ANA = { uid: "ana", nombre: "Ana" }, HOYT = (() => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); })();
const ses = () => Object.keys(D).filter((k) => k.startsWith("sesiones/")).map((k) => D[k]), hon = () => Object.keys(D).filter((k) => k.startsWith("honorarios/"));
const pruebaA = async (n, f) => { try { await f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.stack.slice(0, 400)); } };
await pruebaA("motor: «la hizo Beto» cierra a nombre de Beto, la anota Ana y no genera honorario si no cobra", async () => {
  poner({ "actividades/x": { titulo: "Foco", honorarioMonto: 100, honorario: 100 } });
  await Core.responderDia("x", ANA, { estado: "hecha", quien: { uid: "beto", nombre: "Beto" }, texto: "a la mañana" });
  const a = D["actividades/x"]; assert.equal(a.hecho, true); assert.equal(a.hechoPor, "beto"); assert.equal(a.respuestaDia.quien, "Beto"); assert.equal(a.respuestaDia.nombre, "Ana"); assert.equal(a.respuestaDia.dia, HOYT);
  assert.equal(ses().length, 1); assert.equal(ses()[0].uid, "ana"); assert.match(ses()[0].notas, /La hizo Beto; lo anotó Ana · a la mañana/); assert.equal(hon().length, 0);
  await assert.rejects(Core.responderDia("x", ANA, { estado: "hecha" }), /ya la dio por terminada/);
});
await pruebaA("motor: no hace falta y mañana, sin sesión; la que se repite vuelve en su ciclo o mañana", async () => {
  poner({ "actividades/r": { titulo: "Regar", recurrenciaDias: 3, fechaInicio: HOYT }, "actividades/v": { titulo: "Luz", fechaVencimiento: HOYT }, "actividades/n": { titulo: "Nada", fechaVencimiento: HOYT } });
  await Core.responderDia("r", ANA, { estado: "no-hace-falta" }); assert.equal(D["actividades/r"].fechaInicio, sumar(HOYT, 3)); assert.ok(!D["actividades/r"].hecho);
  await Core.responderDia("r", ANA, { estado: "manana" }); assert.equal(D["actividades/r"].fechaInicio, sumar(HOYT, 1)); assert.equal(D["actividades/r"].respuestasDia.length, 2);
  await Core.responderDia("v", ANA, { estado: "manana" }); assert.equal(D["actividades/v"].fechaVencimiento, HOYT); assert.equal(diaEsperado(D["actividades/v"]), sumar(HOYT, 1));
  await Core.responderDia("n", ANA, { estado: "no-hace-falta" }); assert.equal(D["actividades/n"].hecho, true); assert.equal(D["actividades/n"].noHizoFalta, true); assert.equal(ses().length, 0);
});
prueba("quién se encarga: se dice con nombres, y primero va lo mío, después lo libre", () => {
  const q = (o) => ({ seEncarga: o });
  assert.equal(textoEncargados({}, "ana"), ""); assert.equal(textoEncargados(q({ ana: "Ana" }), "ana"), "Te encargás vos"); assert.equal(textoEncargados(q({ beto: "Beto Paz" }), "ana"), "Se encarga Beto");
  assert.equal(textoEncargados(q({ ana: "Ana", beto: "Beto", caro: "Caro" }), "ana"), "Se encargan Beto, Caro y vos"); assert.deepEqual([q({ ana: "Ana" }), {}, q({ beto: "B" }), { seEncarga: null }].map((x) => turnoDe(x, "ana")), [0, 1, 2, 1]);
  const una = [{ id: "a", titulo: "Pasto", fechaVencimiento: HOY, seEncarga: { beto: "Beto" } }];
  assert.deepEqual(agendaDelDia(una, "ana", HOY).map((x) => x.h), [18]); assert.deepEqual(agendaDelDia(una, "beto", HOY).map((x) => x.h), [9, 18]);
  assert.equal(sinResponder(una, "ana", HOY).length, 1);   // tomada por otra persona, sigue a la vista y se puede contestar
});
prueba("hoy-core-5: lo que tomé yo va primero, lo de otra persona al final y nada se esconde; sin uid, como siempre", () => {
  const acts = [{ id: "pat", titulo: "Patio" }, { id: "a", titulo: "Barrer", parentId: "pat", seEncarga: { beto: "Beto" } }, { id: "b", titulo: "Regar", parentId: "pat" }, { id: "c", titulo: "Podar", parentId: "pat", seEncarga: { ana: "Ana", beto: "Beto" } }], l = acts.slice(1);
  assert.deepEqual(porLugar(l, acts, "ana").map((g) => [g.id, g.tareas.map((t) => t.id).join()]), [["mias", "c"], ["pat", "b"], ["ajenas", "a"]]);
  assert.deepEqual(porLugar(l, acts, "caro").map((g) => g.id), ["pat", "ajenas"]); assert.deepEqual(porLugar(l, acts).map((g) => g.tareas.length), [3]);
  assert.deepEqual(porTurno(l, "ana").map((t) => t.id), ["c", "b", "a"]); assert.deepEqual([esAjena(l[0], "ana"), esAjena(l[2], "ana"), esAjena(l[0], "beto")], [true, false, false]);
  for (const n of ["hoy", "index", "actividades", "agenda"]) assert.match(fs.readFileSync(new URL("../../interno/" + n + ".html", import.meta.url), "utf8"), /cv-ajena/, n);
});
await pruebaA("motor: cada uno se anota y se borra; otro la puede hacer igual, y la que se repite vuelve libre", async () => {
  const BETO = { uid: "beto", nombre: "Beto" };
  poner({ "actividades/r": { titulo: "Regar", recurrenciaDias: 3, fechaInicio: HOYT }, "actividades/u": { titulo: "Foco", seEncarga: null } });
  await Core.encargarse("r", ANA); await Core.encargarse("r", BETO); assert.deepEqual(D["actividades/r"].seEncarga, { ana: "Ana", beto: "Beto" });
  await Core.encargarse("r", ANA, false); assert.deepEqual(D["actividades/r"].seEncarga, { beto: "Beto" });
  await Core.responderDia("r", ANA, { estado: "manana" }); assert.deepEqual(D["actividades/r"].seEncarga, { beto: "Beto" });
  await Core.responderDia("r", ANA, { estado: "hecha" }); assert.equal(D["actividades/r"].seEncarga, null); assert.equal(D["actividades/r"].respuestaDia.quien, "Ana");
  await Core.encargarse("u", BETO); await Core.responderDia("u", ANA, { estado: "hecha", quien: BETO }); assert.equal(D["actividades/u"].hechoPor, "beto");
  await assert.rejects(Core.encargarse("r", { uid: "x" }), /falta tu nombre/);
});
await pruebaA("motor: quitar las realizadas deja lo que falta, guarda lo comprado y cierra la compra si estaba todo", async () => {
  poner({ "actividades/c": { titulo: "Cocina", esCompra: true, detalle: "jarra\nplatos\nespátula", comprados: ["jarra", "platos"] }, "actividades/t": { titulo: "Pilas", esCompra: true, comprados: ["Pilas"] },
    "actividades/s": { titulo: "Súper", esCompra: true, recurrenciaDias: 7, detalle: "pan\nleche", comprados: ["pan"] } });
  assert.deepEqual(await Core.quitarComprados("c", ANA), { quitadas: 2 }); assert.equal(D["actividades/c"].detalle, "espátula"); assert.deepEqual(D["actividades/c"].comprados, []); assert.deepEqual(D["actividades/c"].compradosAntes, ["jarra", "platos"]);
  assert.deepEqual(await Core.quitarComprados("c", ANA), { quitadas: 0 });
  assert.equal((await Core.quitarComprados("t", ANA)).terminada, true); assert.equal(D["actividades/t"].hecho, true);
  assert.equal((await Core.quitarComprados("s", ANA)).repite, true); assert.equal(D["actividades/s"].detalle, "pan\nleche");
});
console.log(`\n${pasadas} pasadas, ${fallidas} fallidas`);
process.exit(fallidas ? 1 : 0);
