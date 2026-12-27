// Banco del conector (interno/conector-1.js) — sin red ni npm:
//   node netlify/pruebas/conector.mjs
// Lo que importa (8-nov-2026, plan Timón): todo lo que el conector PROMETE
// existe hoy en el código de Casa Verde. Si alguien renombra o saca una función
// de actividades-core.js o de nucleo.js que el conector ofrece, falla acá —
// antes de que se le rompa a Tiempos en el teléfono de Florencia.
import assert from "node:assert/strict";
import fs from "node:fs";
const leer = (r) => fs.readFileSync(new URL("../../interno/" + r, import.meta.url), "utf8");
const con = leer("conector-1.js");

let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };

// OFRECE se lee del texto: el módulo importa Firebase y no carga en node.
const lista = (k) => JSON.parse(con.match(new RegExp(k + ": Object\\.freeze\\((\\[[^\\]]*\\])"))[1].replace(/'/g, '"'));
const ofreceCore = lista("Core"), ofreceCV2 = lista("CV2");

prueba("dice su contrato: conector-1", () => assert.match(con, /export const CONTRATO = 'conector-1';/));
prueba("ofrece lo que usa Tiempos hoy", () => {
  for (const n of ["consultaActividades", "limpiezaLatente", "iniciar", "finalizar", "tildar",
    "itemsDeCompra", "compradosDe", "tildarCompra", "quitarComprados", "responderDia", "anotarCompra", "anotarDetalle", "crear", "sePuedeMover", "cambiarDia", "encargarse"]) assert.ok(ofreceCore.includes(n), n);
  for (const n of ["subirImagen", "comprimirImagen", "NETLIFY"]) assert.ok(ofreceCV2.includes(n), n);
});
prueba("cada cosa del motor que ofrece existe en actividades-core.js", () => {
  const core = leer("actividades-core.js");
  for (const n of ofreceCore) assert.match(core, new RegExp("^Core\\." + n + " = ", "m"), "falta Core." + n);
});
prueba("cada cosa del núcleo que ofrece existe en nucleo.js", () => {
  const nuc = leer("nucleo.js");
  for (const n of ofreceCV2) assert.match(nuc, new RegExp("^CV2\\." + n + " = ", "m"), "falta CV2." + n);
});
const Dia = { ...await import("../../interno/hoy-core.js"), ...await import("../../interno/recorridos-core.js"), ...await import("../../interno/pendientes.js") };
prueba("Timón ordena por lugar con las cuentas de acá", () => { for (const n of ["porLugar", "antesDeTiempo", "tieneAdentro", "enUnaLinea"]) assert.ok(lista("Dia").includes(n), n); });
prueba("cada cosa de Dia existe", () => { for (const n of lista("Dia")) assert.ok(n in Dia, "falta Dia." + n); });
{
  const pedidas = [], D = { respuestas: [{ estado: "nuevo" }], cambios_reserva: [], reservas: [{ grupoId: "g" }, { grupoId: "g" }, { x: 1 }], recuerdos: [{}], pedidos_alquiler: [{ si: 1 }, { si: 0 }], por_pagar: [{ concepto: "Luz", vence: "2026-12-20", monto: 777 }, { concepto: "Agua", vence: "2027-03-01" }, { concepto: "Gas", vence: "2026-12-20", estado: "pagado" }], honorarios: [{ estado: "pendiente", monto: 888 }, { estado: "pagado" }], liquidaciones: [{ fecha: "2026-12-01" }, { darf: { pagado: true } }], disponibilidad: [], cabanas: [] };
  const mod = { db: 0, collection: (_, c) => c, where: () => 0, query: (c) => c, getDocs: async (c) => { pedidas.push(c); if (c === "recuerdos") throw new Error("no"); return { docs: (D[c] || []).map((x, i) => ({ id: c + i, data: () => x })) }; } };
  const CV2 = { estadoDelPago: (v, h) => (v < h ? "vencido" : "en fecha"), huecoDelPedido: (p) => p.si };
  const admin = await Dia.pendientes({ mod, CV2 }, { uid: "a", rol: "admin" }, "2026-12-23");
  prueba("  el administrador ve todo lo que espera, aunque una lectura falle", () => { assert.deepEqual(admin.map((x) => x.id), ["pagar:por_pagar0", "darf", "respuestas", "presupuestos", "alquiler", "honorarios"]); assert.match(admin.find((x) => x.id === "presupuestos").titulo, /^2 /); assert.ok(admin[0].urgente); assert.ok(!/777|888/.test(JSON.stringify(admin))); });
  pedidas.length = 0; await Dia.pendientes({ mod, CV2 }, { uid: "e", rol: "colaborador", permisos: {} }, "2026-12-23");
  prueba("  quien no tiene permisos sólo pide los pedidos y lo suyo", () => assert.deepEqual([...new Set(pedidas)].sort(), ["cabanas", "disponibilidad", "honorarios", "pedidos_alquiler"]));
  prueba("  avisa Timón mientras su fecha no pasó; sin fecha, avisa Casa Verde", () => { assert.ok(Dia.avisaTimon({ timon: { hasta: "2026-12-29" } }, "2026-12-23")); assert.ok(!Dia.avisaTimon({ timon: { hasta: "2026-12-22" } }, "2026-12-23")); assert.ok(!Dia.avisaTimon({}, "2026-12-23")); assert.ok(!Dia.avisaTimon(null, "2026-12-23")); });
}
const Det = await import("../../interno/detalle-core.js");
prueba("cada cosa de Detalle existe", () => { for (const n of lista("Detalle")) assert.equal(typeof Det[n], "function", "falta Detalle." + n); });
{
  const Q = await import("../../interno/para-timon.js"), nuc = leer("nucleo.js"), CV2 = {};
  new Function("CV2", nuc.match(/^CV2\.NAV = \[[\s\S]*?^\];/m)[0] + nuc.match(/^CV2\.GRUPOS = \[[\s\S]*?^\];/m)[0])(CV2);
  prueba("cada cosa de Mei y de Paginas existe", () => { for (const n of [...lista("Mei"), ...lista("Paginas")]) assert.ok(n in Q, "falta " + n); });
  prueba("  el MEI lo ve quien dicen las reglas: administrador, permiso mei o finanzas", () => {
    assert.ok(Q.puede({ rol: "admin" }) && Q.puede({ permisos: { mei: true } }) && Q.puede({ permisos: { finanzas: true } })); assert.ok(!Q.puede({ permisos: { reservas: true } }) && !Q.puede(null));
    assert.match(leer("firestore.rules"), /function puedeMei\(\) \{\s*return tiene\('mei'\) \|\| tiene\('finanzas'\);/); });
  prueba("  las pantallas de cada persona salen del menú, con su permiso; lo que ya está en Timón no se repite", () => {
    const ids = (p) => Q.para(CV2, p).flatMap((g) => g.paginas.map((x) => x.id)), nadie = ids({}), e = ids({ permisos: { reservas: true, mei: true, contenido: true } }), a = ids({ rol: "admin" });
    assert.ok(nadie.includes("actividades") && nadie.includes("recorridos"), "editar las tareas y los recorridos siguen en Timón"); assert.ok(nadie.includes("calendario") && !nadie.includes("reservas") && !nadie.includes("usuarios")); assert.ok(e.includes("reservas") && e.includes("tarifas") && !e.includes("fiscal") && !e.includes("usuarios")); assert.ok(a.includes("usuarios"));
    for (const n of ["mei", "hoy", "agenda", "inicio", "traducir"]) assert.ok(!a.includes(n), n); assert.ok(Q.para(CV2, {}).every((g) => g.nombre && g.paginas.every((x) => /^[a-z-]+\.html$/.test(x.href)))); });
  const D = {}; const mod = { db: 0, doc: (_, c, i) => c + "/" + i, collection: (_, c) => c, where: (...x) => x, query: (c, ...w) => ({ c, w }), onSnapshot: (q, f) => { D[q.c || q] = f; return () => { D.dejo = (D.dejo || 0) + 1; }; } };
  let r = null; const dejar = Q.escuchar(mod, "2026", "2026-12-26", (x) => { r = x; });
  D["mei/2026"]({ exists: () => true, data: () => ({ limite: 1000, contarDesde: "2026-11-30", estimados: [{ tipo: "declarado", monto: 100 }] }) }); const antes = r;
  D.mei_depositos({ docs: [{ id: "a", data: () => ({ fecha: "2026-12-05", monto: 300, estado: "recibido", origen: "airbnb" }) }, { id: "b", data: () => ({ fecha: "2026-12-30", monto: 50, estado: "esperado" }) }] }); dejar();
  prueba("  el MEI se escucha y la cuenta es la de mei-core; se puede dejar de escuchar", () => { assert.equal(antes, null); assert.equal(r.r.acumulado, 400); assert.equal(r.r.restante, 600); assert.equal(r.r.enCamino, 50); assert.equal(D.dejo, 2); });
}
prueba("la app de Casa Verde se calla ANTES de programar nada cuando avisa Timón", () => { const a = leer("avisos-app.js"); assert.ok(a.indexOf("avisaTimon(eu.data()") > 0 && a.indexOf("avisaTimon(eu.data()") < a.indexOf("agendaDelDia(actividades, u.uid")); });
prueba("y se calla en cualquier pantalla: lo mira la puerta por la que entran todas, sin frenarla; al salir no quedan alarmas", () => {
  const n = leer("nucleo.js"), puerta = n.slice(n.indexOf("CV2.verificarAuth = "), n.indexOf("CV2._salirLimpio = ")); assert.match(puerta, /if \(window\.CasaNativa\) import\('\.\/avisos-app\.js'\)\.then\(\(m\) => m\.callarSiTimon\(fbUser\.uid, CV2\.hoyISO\(\)\)\)\.catch/);
  assert.match(leer("avisos-app.js"), /export async function callarSiTimon[\s\S]*?N\.agendar\('\[\]'\);\s*return true;/); assert.match(n, /window\.CasaNativa\.vaciar\(\)/); });
prueba("sólo importa archivos de Casa Verde, y en diferido", () => {
  assert.doesNotMatch(con, /^import /m);
  const imps = [...con.matchAll(/import\('([^']+)'\)/g)].map((m) => m[1]).sort();
  assert.deepEqual(imps, ["./actividades-core.js", "./detalle-core.js", "./firebase-init.js", "./hoy-core.js", "./nucleo.js", "./para-timon.js", "./pendientes.js", "./recorridos-core.js"]);
});

prueba("compras (core-3): una por línea; sin líneas, el título es la cosa; lo que no es compra, nada", () => {
  const core = leer("actividades-core.js");
  const src = core.match(/^Core\.itemsDeCompra = [\s\S]*?^};/m)[0] + "\n" + core.match(/^Core\.compradosDe = .*$/m)[0];
  const Core = {};
  new Function("Core", src)(Core);
  assert.deepEqual(Core.itemsDeCompra({ esCompra: true, titulo: "Súper", detalle: "Pan\n\n  Harina \n" }), ["Pan", "Harina"]);
  assert.deepEqual(Core.itemsDeCompra({ esCompra: true, titulo: " bicarbonato ", detalle: "" }), ["bicarbonato"]);
  assert.deepEqual(Core.itemsDeCompra({ esCompra: false, titulo: "Pintar", detalle: "" }), []);
  assert.deepEqual(Core.compradosDe({ comprados: ["Pan"] }), ["Pan"]);
  assert.deepEqual(Core.compradosDe({}), []);
});
prueba("actividades.html usa las compras del motor, no una copia", () => {
  const act = leer("actividades.html");
  assert.match(act, /const itemsDe = \(it\) => Core\.itemsDeCompra\(it\);/);
  assert.match(act, /await Core\.tildarCompra\(actId, txt, tildado\);/);
  assert.doesNotMatch(act, /comprados: tildado \? arrayUnion/);
});
{
  // core-7 (26-dic-2026): anotar y mover una tarea del equipo desde Timón, con el motor de verdad y una base de mentira.
  const core = leer("actividades-core.js"), src = core.slice(core.indexOf("const DIA = /"), core.indexOf("// «Quitar las realizadas» (core-5"));
  const base = {}, Core = {}; let n = 0;
  new Function("Core", "db", "doc", "getDoc", "addDoc", "updateDoc", "collection", "serverTimestamp", src)(Core, 0, (_, c, id) => id, async (id) => ({ exists: () => !!base[id], data: () => base[id] }),
    async (c, x) => { const id = "a" + ++n; base[id] = x; return { id }; }, async (id, x) => Object.assign(base[id], x), (_, c) => c, () => "ahora");
  const u = { uid: "u1", nombre: "Ana" }, H = await import("../../interno/hoy-core.js");
  const id = await Core.crear(u, { titulo: " Cambiar la canilla ", dia: "2026-12-28", parentId: "g", orden: 4 });
  prueba("Core.crear: nace del equipo, pendiente, con todos los campos del formulario, y se espera ese día", () => {
    const x = base[id]; assert.equal(x.titulo, "Cambiar la canilla"); assert.equal(x.alcance, "equipo"); assert.equal(x.cobraHonorario, false); assert.equal(x.creadoPor, "u1"); assert.ok(!Object.values(x).includes(undefined));
    const form = leer("actividades.html").match(/const datos = \{\n    titulo,[\s\S]*?\n  \};/)[0]; for (const m of form.matchAll(/^    (\w+)[:,]/gm)) assert.ok(m[1] in x, "falta " + m[1]);
    assert.equal(H.sinResponder([{ id: "g", titulo: "G" }, { id, ...x }], "otra", "2026-12-28").length, 1);
  });
  await Core.cambiarDia(id, "2026-12-30"); const movida = H.diaEsperado(base[id]); await Core.cambiarDia(id, ""); const sin = H.diaEsperado(base[id]);
  base.r = { titulo: "Basura", recurrenciaDias: 3, fechaInicio: "2026-12-26", postergadaA: "2026-12-29" }; await Core.cambiarDia("r", "2026-12-27");
  base.l = { titulo: "Limpieza", reservaId: "x", fase: "entrada", fechaVencimiento: "2026-12-28" };
  const no = await Core.cambiarDia("l", "2026-12-30").then(() => "", (e) => e.message), falta = await Core.cambiarDia("r", "").then(() => "", (e) => e.message), sinGrupo = await Core.crear(u, { titulo: "x" }).then(() => "", (e) => e.message);
  prueba("Core.cambiarDia: mueve, saca el día, la que se repite cambia su próxima vez, y la de una reserva no se toca", () => {
    assert.equal(movida, "2026-12-30"); assert.equal(sin, ""); assert.equal(H.diaEsperado(base.r), "2026-12-27"); assert.match(no, /reserva/); assert.equal(base.l.fechaVencimiento, "2026-12-28"); assert.match(falta, /día/); assert.match(sinGrupo, /grupo/);
  });
}

console.log(`\n${pasadas} pasadas, ${fallidas} fallidas`);
process.exit(fallidas ? 1 : 0);
