// netlify/pruebas/reglas-recorridos.mjs — reglas de recorridos/ y pedidos/ (recorridos-1, 22-dic-2026) contra el EMULADOR (ver reglas-huespedes.mjs).
// Datos inventados. Lo que importa: el equipo activo lee; sólo el admin fija recorridos; cualquiera crea un pedido con SU nombre y la hora del servidor;
// quien lo recibe sólo toca SU respuesta; borra el que lo creó o el admin; una sesión anónima no ve nada.
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, serverTimestamp } from "firebase/firestore";
import fs from "fs";
const reglas = fs.readFileSync(process.env.REGLAS || new URL("../../interno/firestore.rules", import.meta.url), "utf8");
const env = await initializeTestEnvironment({ projectId: "cv-prueba", firestore: { rules: reglas, host: "127.0.0.1", port: 8089 } });
await env.withSecurityRulesDisabled(async (c) => { const d = c.firestore();
  await setDoc(doc(d, "usuarios/adm"), { rol: "admin", activo: true });
  await setDoc(doc(d, "usuarios/ana"), { rol: "colaborador", activo: true, permisos: {} });
  await setDoc(doc(d, "usuarios/beto"), { rol: "colaborador", activo: true, permisos: {} });
  await setDoc(doc(d, "usuarios/baja"), { rol: "colaborador", activo: false, permisos: {} });
  await setDoc(doc(d, "recorridos/r1"), { titulo: "Regar", hora: "09:30", dias: [1], para: "todos", activo: true });
  await setDoc(doc(d, "pedidos/p1"), { titulo: "Toallas", texto: "", ruta: "", para: "todos", paraUids: [], vence: "", creadoPor: "adm", creadoNombre: "Admin", creadoEn: new Date(), respuestas: {} });
});
const db = (u) => env.authenticatedContext(u).firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0, mal = 0;
const t = async (n, p) => { try { await p; ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + " — " + e.message.slice(0, 140)); } };
const pedido = (uid, extra = {}) => ({ titulo: "Llevar llaves", texto: "Al buzón", ruta: "", para: "personas", paraUids: ["beto"], vence: "", creadoPor: uid, creadoNombre: "Ana", creadoEn: serverTimestamp(), respuestas: {}, ...extra });

console.log("Recorridos");
await t("el equipo activo los lee", assertSucceeds(getDocs(collection(db("ana"), "recorridos"))));
await t("un usuario dado de baja no", assertFails(getDocs(collection(db("baja"), "recorridos"))));
await t("una sesión anónima no", assertFails(getDocs(collection(anon, "recorridos"))));
await t("el admin crea uno", assertSucceeds(setDoc(doc(db("adm"), "recorridos/r2"), { titulo: "Piscina", hora: "08:00", dias: [], para: "todos", activo: true })));
await t("un colaborador no crea", assertFails(setDoc(doc(db("ana"), "recorridos/r3"), { titulo: "X", hora: "08:00", para: "todos" })));
await t("un colaborador no edita", assertFails(updateDoc(doc(db("ana"), "recorridos/r1"), { titulo: "Otro" })));
await t("sin título no se crea", assertFails(setDoc(doc(db("adm"), "recorridos/r4"), { titulo: "", hora: "08:00" })));
await t("el admin borra", assertSucceeds(deleteDoc(doc(db("adm"), "recorridos/r2"))));
await t("un colaborador no borra", assertFails(deleteDoc(doc(db("ana"), "recorridos/r1"))));

console.log("Pedidos");
await t("el equipo los lee", assertSucceeds(getDocs(collection(db("beto"), "pedidos"))));
await t("anónima no", assertFails(getDocs(collection(anon, "pedidos"))));
await t("un colaborador crea uno a otra persona", assertSucceeds(setDoc(doc(db("ana"), "pedidos/p2"), pedido("ana"))));
await t("no se crea a nombre de otro", assertFails(setDoc(doc(db("ana"), "pedidos/p3"), pedido("beto"))));
await t("la fecha de creación tiene que ser la del servidor", assertFails(setDoc(doc(db("ana"), "pedidos/p4"), pedido("ana", { creadoEn: new Date("2020-01-01") }))));
await t("no se aceptan campos de más", assertFails(setDoc(doc(db("ana"), "pedidos/p5"), pedido("ana", { extra: 1 }))));
await t("para tiene que ser todos o personas", assertFails(setDoc(doc(db("ana"), "pedidos/p6"), pedido("ana", { para: "nadie" }))));
await t("sin título no", assertFails(setDoc(doc(db("ana"), "pedidos/p7"), pedido("ana", { titulo: "" }))));
await t("el que recibe marca SU respuesta", assertSucceeds(updateDoc(doc(db("beto"), "pedidos/p2"), { "respuestas.beto": { estado: "hecho", en: 1 } })));
await t("no marca la respuesta de otro", assertFails(updateDoc(doc(db("beto"), "pedidos/p2"), { "respuestas.ana": { estado: "hecho", en: 1 } })));
await t("no cambia el texto del pedido", assertFails(updateDoc(doc(db("beto"), "pedidos/p2"), { titulo: "Otra cosa" })));
await t("no cambia para quién es", assertFails(updateDoc(doc(db("beto"), "pedidos/p2"), { paraUids: ["ana"] })));
await t("otro colaborador no lo borra", assertFails(deleteDoc(doc(db("beto"), "pedidos/p2"))));
await t("quien lo creó lo borra", assertSucceeds(deleteDoc(doc(db("ana"), "pedidos/p2"))));
await t("el admin borra cualquiera", assertSucceeds(deleteDoc(doc(db("adm"), "pedidos/p1"))));
await t("un usuario dado de baja no crea", assertFails(setDoc(doc(db("baja"), "pedidos/p8"), pedido("baja"))));

console.log(`\n${ok} pasaron, ${mal} fallaron`);
await env.cleanup(); process.exit(mal ? 1 : 0);
