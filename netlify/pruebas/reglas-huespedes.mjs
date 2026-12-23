// netlify/pruebas/reglas-huespedes.mjs — las reglas de los huéspedes y del parrillero [HUESPEDES] (la-casa-3, 7-dic-2026)
// contra el EMULADOR de Firestore. No corre con node a secas: necesita Java y el emulador, FUERA del repo (sin npm acá):
//   mkdir /tmp/emu && cd /tmp/emu && npm init -y && npm i firebase-tools@13 @firebase/rules-unit-testing@3 firebase@10
//   echo '{"emulators":{"firestore":{"port":8089}}}' > firebase.json
//   REGLAS=<repo>/interno/firestore.rules npx firebase emulators:exec --only firestore --project cv-prueba \
//     "node <repo>/netlify/pruebas/reglas-huespedes.mjs"
// Lo que importa: el permiso 'huespedes' (y reservas/contenido) atiende a los huéspedes; las claves del QR no son de
// reservas; el agente lee y escribe las claves (y sigue sin config ni avisos_contacto); el parrillero se reserva sólo con
// una clave válida de cabaña, en un lote con su documento privado, un turno no se toma dos veces y la clave nunca es pública.
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, deleteDoc, writeBatch, serverTimestamp, deleteField } from "firebase/firestore";
import fs from "fs";
const reglas = fs.readFileSync(process.env.REGLAS || new URL("../../interno/firestore.rules", import.meta.url), "utf8");
const AGENTE = (reglas.match(/request\.auth\.uid == '([^']+)'/) || [])[1];
const env = await initializeTestEnvironment({ projectId: "cv-prueba", firestore: { rules: reglas, host: "127.0.0.1", port: 8089 } });
await env.withSecurityRulesDisabled(async (c) => { const d = c.firestore();
  await setDoc(doc(d, "usuarios/adm"), { rol: "admin", activo: true });
  await setDoc(doc(d, "usuarios/hue"), { rol: "colaborador", activo: true, permisos: { huespedes: true } });
  await setDoc(doc(d, "usuarios/res"), { rol: "colaborador", activo: true, permisos: { reservas: true } });
  await setDoc(doc(d, "usuarios/con"), { rol: "colaborador", activo: true, permisos: { contenido: true } });
  await setDoc(doc(d, "usuarios/comun"), { rol: "colaborador", activo: true, permisos: {} });
  await setDoc(doc(d, "claves_recuerdos/cvc-buena00001"), { cabanaId: "c1", activa: true, etiqueta: "c1" });
  await setDoc(doc(d, "claves_recuerdos/cvc-dos0000002"), { cabanaId: "c2", activa: true, etiqueta: "c2" });
  await setDoc(doc(d, "claves_recuerdos/cvc-baja000001"), { cabanaId: "c1", activa: false });
  await setDoc(doc(d, "claves_recuerdos/cvc-general001"), { cabanaId: "", activa: true });
  await setDoc(doc(d, "recuerdos/r1"), { estado: "pendiente", nombre: "Ana", texto: "Hola", uid: "g9", clave: "cvc-buena00001", email: "a@x.com" });
  await setDoc(doc(d, "huespedes/g9"), { nombre: "Ana", proveedor: "anonimo", clave: "cvc-buena00001", novedades: false });
  await setDoc(doc(d, "recuerdos_contactos/r0"), { email: "b@x.com" });
  await setDoc(doc(d, "config/integraciones"), { x: 1 });
  await setDoc(doc(d, "avisos_contacto/u1"), { tel: "1" });
  await setDoc(doc(d, "reservas/x1"), { cabanaId: "c1" });
  await setDoc(doc(d, "respuestas/q1"), { canal: "whatsapp", para: "Ana", consulta: "¿Hay lugar en enero?", borrador: "Hola Ana", estado: "nuevo", cuando: 1 });
});
const db = (uid) => env.authenticatedContext(uid).firestore();
const anon = env.unauthenticatedContext().firestore();
let ok = 0, mal = 0;
const t = async (n, p) => { try { await p; ok++; console.log("  ✓ " + n); } catch (e) { mal++; console.log("  ✗ " + n + " — " + e.message.slice(0, 140)); } };
const dia = (n) => { const d = new Date(Date.now() + n * 86400000); return d.toISOString().slice(0, 10); };
const reservar = (d, id, clave, uid, extra = {}, conPrivado = true, cab = "c1") => {
  const b = writeBatch(d); const [fecha, franja] = id.split("_");
  b.set(doc(d, "parrillero", id), { fecha, franja, cabanaId: cab, uid, creadoEn: serverTimestamp(), ...extra });
  if (conPrivado) b.set(doc(d, "parrillero_claves", id), { clave, uid, creadoEn: serverTimestamp() });
  return b.commit();
};

console.log("Permisos del equipo");
await t("huespedes lista las claves", assertSucceeds(getDocs(collection(db("hue"), "claves_recuerdos"))));
await t("huespedes crea una clave", assertSucceeds(setDoc(doc(db("hue"), "claves_recuerdos/cvc-nueva00001"), { cabanaId: "c3", activa: true })));
await t("reservas NO lista las claves", assertFails(getDocs(collection(db("res"), "claves_recuerdos"))));
await t("contenido sigue listando las claves", assertSucceeds(getDocs(collection(db("con"), "claves_recuerdos"))));
await t("huespedes modera un recuerdo con teléfono (sin clave, mail ni teléfono)", assertSucceeds(updateDoc(doc(db("hue"), "recuerdos/r1"), { estado: "oculto", clave: deleteField(), email: deleteField(), telefono: deleteField() })));
await t("moderar dejando el teléfono en el documento público, no", assertFails(updateDoc(doc(db("hue"), "recuerdos/r1"), { estado: "publicado", clave: deleteField(), email: deleteField(), telefono: "+55 48 99999-9999" })));
const rec = (extra) => ({ nombre: "Ana", texto: "Lindo", estado: "pendiente", uid: "g1", clave: "cvc-buena00001", cabanaId: "c1", proveedor: "anonimo", creadoEn: serverTimestamp(), ...extra });
await t("recuerdo con nombre y teléfono, sí", assertSucceeds(setDoc(doc(db("g1"), "recuerdos/n1"), rec({ telefono: "+55 48 99999-9999" }))));
await t("recuerdo con nombre y mail, sí", assertSucceeds(setDoc(doc(db("g1"), "recuerdos/n2"), rec({ email: "ana@x.com" }))));
await t("recuerdo con enlace https a su publicación, sí", assertSucceeds(setDoc(doc(db("g1"), "recuerdos/n4"), rec({ email: "ana@x.com", enlace: "https://editora.example/articulo" }))));
await t("recuerdo con enlace que no es https, no", assertFails(setDoc(doc(db("g1"), "recuerdos/n5"), rec({ email: "ana@x.com", enlace: "javascript:alert(1)" }))));
await t("recuerdo con enlace http sin cifrado, no", assertFails(setDoc(doc(db("g1"), "recuerdos/n6"), rec({ email: "ana@x.com", enlace: "http://x.com/a" }))));
await t("recuerdo sin ningún contacto, no", assertFails(setDoc(doc(db("g1"), "recuerdos/n3"), rec({}))));
await t("sugerencia con la clave del QR, sí", assertSucceeds(setDoc(doc(db("g1"), "sugerencias/s1"), { nombre: "Ana", texto: "Más almohadas", estado: "nueva", uid: "g1", clave: "cvc-buena00001", cabanaId: "c1", telefono: "+55 48 99999-9999", creadoEn: serverTimestamp() })));
await t("sugerencia con una clave de baja, no", assertFails(setDoc(doc(db("g1"), "sugerencias/s2"), { nombre: "Ana", texto: "x", estado: "nueva", uid: "g1", clave: "cvc-baja000001", cabanaId: "c1", creadoEn: serverTimestamp() })));
await t("nadie de afuera lee las sugerencias", assertFails(getDoc(doc(db("g1"), "sugerencias/s1"))));
await t("sin sesión no lista las sugerencias", assertFails(getDocs(collection(anon, "sugerencias"))));
await t("huespedes lee y marca una sugerencia", assertSucceeds(updateDoc(doc(db("hue"), "sugerencias/s1"), { estado: "leida" })));
await t("no se puede cambiar el texto de una sugerencia", assertFails(updateDoc(doc(db("hue"), "sugerencias/s1"), { texto: "otro" })));
await t("ficha sin permisos NO lee sugerencias", assertFails(getDoc(doc(db("comun"), "sugerencias/s1"))));
await t("huespedes modera un recuerdo (sin clave ni mail)", assertSucceeds(updateDoc(doc(db("hue"), "recuerdos/r1"), { estado: "publicado", clave: deleteField(), email: deleteField() })));
await t("reservas lee el registro de huéspedes", assertSucceeds(getDocs(collection(db("res"), "huespedes"))));
await t("reservas lee los contactos de recuerdos", assertSucceeds(getDoc(doc(db("res"), "recuerdos_contactos/r0"))));
await t("huespedes lee el registro", assertSucceeds(getDoc(doc(db("hue"), "huespedes/g9"))));
await t("ficha sin permisos NO lee huéspedes", assertFails(getDocs(collection(db("comun"), "huespedes"))));
await t("ficha sin permisos NO modera", assertFails(updateDoc(doc(db("comun"), "recuerdos/r1"), { estado: "oculto" })));
await t("huespedes NO escribe reservas", assertFails(setDoc(doc(db("hue"), "reservas/x2"), { cabanaId: "c1" })));
await t("huespedes NO escribe cabañas", assertFails(setDoc(doc(db("hue"), "cabanas/c9"), { nombre: "x" })));

console.log("El agente");
await t("agente lista las claves del QR", assertSucceeds(getDocs(collection(db(AGENTE), "claves_recuerdos"))));
await t("agente escribe una clave", assertSucceeds(updateDoc(doc(db(AGENTE), "claves_recuerdos/cvc-dos0000002"), { etiqueta: "QR c2" })));
await t("agente sigue sin config/integraciones", assertFails(getDoc(doc(db(AGENTE), "config/integraciones"))));
await t("agente sigue sin listar avisos_contacto", assertFails(getDocs(collection(db(AGENTE), "avisos_contacto"))));
await t("agente lee el parrillero privado", assertSucceeds(getDocs(collection(db(AGENTE), "parrillero_claves"))));

console.log("El parrillero");
const T1 = dia(3) + "_noche";
await t("huésped con clave de su cabaña reserva un turno", assertSucceeds(reservar(db("g1"), T1, "cvc-buena00001", "g1")));
await t("cualquiera (sin sesión) ve los turnos tomados", assertSucceeds(getDocs(collection(anon, "parrillero"))));
await t("nadie de afuera lee el documento privado (la clave)", assertFails(getDoc(doc(db("g2"), "parrillero_claves/" + T1))));
await t("el mismo turno no se toma dos veces", assertFails(reservar(db("g2"), T1, "cvc-dos0000002", "g2", {}, true, "c2")));
await t("con una clave de baja, no", assertFails(reservar(db("g2"), dia(4) + "_noche", "cvc-baja000001", "g2")));
await t("con la clave general (sin cabaña), no", assertFails(reservar(db("g2"), dia(4) + "_noche", "cvc-general001", "g2", {}, true, "")));
await t("sin el documento privado (sin clave), no", assertFails(reservar(db("g2"), dia(4) + "_noche", "", "g2", {}, false)));
await t("la cabaña la dice la clave: c2 con la clave de c1, no", assertFails(reservar(db("g2"), dia(4) + "_noche", "cvc-buena00001", "g2", {}, true, "c2")));
await t("el privado solo, sin la reserva, no", assertFails(setDoc(doc(db("g2"), "parrillero_claves/" + dia(4) + "_noche"), { clave: "cvc-buena00001", uid: "g2", creadoEn: serverTimestamp() })));
await t("a 80 días, sí", assertSucceeds(reservar(db("g4"), dia(80) + "_noche", "cvc-buena00001", "g4")));
await t("hoy al mediodía, sí", assertSucceeds(reservar(db("g4"), dia(0) + "_mediodia", "cvc-buena00001", "g4")));
await t("a más de 90 días, no", assertFails(reservar(db("g2"), dia(120) + "_noche", "cvc-buena00001", "g2")));
await t("un turno que ya pasó, no", assertFails(reservar(db("g2"), dia(-5) + "_mediodia", "cvc-buena00001", "g2")));
await t("un id que no es el turno, no", assertFails((() => { const d = db("g2"); const b = writeBatch(d); const id = "x" + dia(5);
  b.set(doc(d, "parrillero", id), { fecha: dia(5), franja: "noche", cabanaId: "c1", uid: "g2", creadoEn: serverTimestamp() });
  b.set(doc(d, "parrillero_claves", id), { clave: "cvc-buena00001", uid: "g2", creadoEn: serverTimestamp() }); return b.commit(); })()));
await t("una franja inventada, no", assertFails(reservar(db("g2"), dia(5) + "_tarde", "cvc-buena00001", "g2")));
await t("a nombre de otro uid, no", assertFails(reservar(db("g2"), dia(6) + "_noche", "cvc-buena00001", "g1")));
await t("con un campo de más (nombre), no", assertFails(reservar(db("g2"), dia(6) + "_noche", "cvc-buena00001", "g2", { nombre: "Ana" })));
await t("sin sesión, no", assertFails(reservar(anon, dia(6) + "_noche", "cvc-buena00001", null)));
await t("otro huésped no cancela la reserva ajena", assertFails(deleteDoc(doc(db("g2"), "parrillero/" + T1))));
await t("quien reservó cancela (los dos documentos)", assertSucceeds((() => { const d = db("g1"); const b = writeBatch(d);
  b.delete(doc(d, "parrillero", T1)); b.delete(doc(d, "parrillero_claves", T1)); return b.commit(); })()));
const T2 = dia(7) + "_mediodia";
await t("el equipo (huespedes) anota una por WhatsApp", assertSucceeds(setDoc(doc(db("hue"), "parrillero", T2), { fecha: dia(7), franja: "mediodia", cabanaId: "c3", uid: "hue", creadoEn: serverTimestamp(), origen: "equipo" })));
await t("una ficha sin permisos no anota como equipo", assertFails(setDoc(doc(db("comun"), "parrillero", dia(8) + "_noche"), { fecha: dia(8), franja: "noche", cabanaId: "c3", uid: "comun", creadoEn: serverTimestamp(), origen: "equipo" })));
await t("un huésped no se hace pasar por el equipo", assertFails(setDoc(doc(db("g3"), "parrillero", dia(8) + "_noche"), { fecha: dia(8), franja: "noche", cabanaId: "c1", uid: "g3", creadoEn: serverTimestamp(), origen: "equipo" })));
await t("reservas cancela la del equipo", assertSucceeds(deleteDoc(doc(db("res"), "parrillero/" + T2))));
await t("nadie EDITA una reserva (se cancela y se hace otra)", assertFails(setDoc(doc(db("adm"), "parrillero", T2), { fecha: dia(7), franja: "mediodia", cabanaId: "c1", uid: "adm", creadoEn: serverTimestamp(), origen: "equipo" }).then(() => updateDoc(doc(db("adm"), "parrillero", T2), { cabanaId: "c2" }))));

console.log("Respuestas a consultas de huéspedes [RESPUESTAS] (respuestas-1, 20-dic-2026)");
await t("huespedes lee las respuestas", assertSucceeds(getDoc(doc(db("hue"), "respuestas/q1"))));
await t("reservas las lee", assertSucceeds(getDoc(doc(db("res"), "respuestas/q1"))));
await t("una ficha sin permisos NO las lee (es lo que escribió un tercero)", assertFails(getDoc(doc(db("comun"), "respuestas/q1"))));
await t("un huésped anónimo no las lee", assertFails(getDoc(doc(db("g1"), "respuestas/q1"))));
await t("sin sesión, no", assertFails(getDoc(doc(anon, "respuestas/q1"))));
await t("quien atiende edita el texto y marca enviada", assertSucceeds(updateDoc(doc(db("hue"), "respuestas/q1"), { editado: "Hola Ana, sí", estado: "enviado", atendidoPor: "Flor", atendidoEn: serverTimestamp() })));
await t("no puede tocar el borrador original", assertFails(updateDoc(doc(db("hue"), "respuestas/q1"), { borrador: "otro" })));
await t("ni lo que escribió el huésped", assertFails(updateDoc(doc(db("hue"), "respuestas/q1"), { consulta: "otra cosa" })));
await t("un estado inventado, no", assertFails(updateDoc(doc(db("hue"), "respuestas/q1"), { estado: "borrada" })));
await t("el texto editado no pasa de 3000", assertFails(updateDoc(doc(db("hue"), "respuestas/q1"), { editado: "x".repeat(3001) })));
await t("una ficha sin permisos no la marca", assertFails(updateDoc(doc(db("comun"), "respuestas/q1"), { estado: "descartado" })));
await t("el equipo no crea respuestas (las prepara el agente)", assertFails(setDoc(doc(db("hue"), "respuestas/q2"), { para: "Ana", estado: "nuevo" })));
await t("el equipo no las borra", assertFails(deleteDoc(doc(db("hue"), "respuestas/q1"))));
if (AGENTE) {
  await t("el agente las crea", assertSucceeds(setDoc(doc(db(AGENTE), "respuestas/q3"), { canal: "whatsapp", para: "Luis", consulta: "hola", borrador: "Hola", estado: "nuevo", cuando: 2 })));
  await t("el agente las lee y las borra (vencen a los 7 días)", assertSucceeds((async () => { await getDoc(doc(db(AGENTE), "respuestas/q3")); await deleteDoc(doc(db(AGENTE), "respuestas/q3")); })()));
}

console.log("Seguimiento de consultas [CONSULTAS] (seguimiento-1, 21-dic-2026)");
const cons = { nombre: "Tomás", telefono: "5491155550202", estado: "nueva", proximoSeguimiento: "2027-01-10", notas: "" };
await t("huespedes crea una consulta", assertSucceeds(setDoc(doc(db("hue"), "consultas/w1"), cons)));
await t("reservas la lee", assertSucceeds(getDoc(doc(db("res"), "consultas/w1"))));
await t("una ficha sin permisos NO la lee", assertFails(getDoc(doc(db("comun"), "consultas/w1"))));
await t("sin sesión no la lee", assertFails(getDoc(doc(anon, "consultas/w1"))));
await t("un estado inventado se rechaza", assertFails(setDoc(doc(db("hue"), "consultas/w2"), { ...cons, estado: "xx" })));
await t("el agente la lee", assertSucceeds(getDoc(doc(db(AGENTE), "consultas/w1"))));
const msj = { consultaId: "w1", cuando: "2026-12-17 12:42", de: "cliente", texto: "Hola" };
await t("huespedes agrega un mensaje", assertSucceeds(setDoc(doc(db("hue"), "consultas_mensajes/m1"), msj)));
await t("un mensaje de «de» inventado se rechaza", assertFails(setDoc(doc(db("hue"), "consultas_mensajes/m2"), { ...msj, de: "otro" })));
await t("sin permisos no lee mensajes", assertFails(getDoc(doc(db("comun"), "consultas_mensajes/m1"))));
await t("huespedes edita una respuesta rápida", assertSucceeds(setDoc(doc(db("hue"), "respuestas_rapidas/llegada"), { atajo: "llegada", texto: "Dale" })));
await t("sin permisos NO edita respuestas rápidas", assertFails(setDoc(doc(db("comun"), "respuestas_rapidas/x"), { atajo: "x", texto: "y" })));

console.log("La sonda (qué versión está publicada)");
const sello = (reglas.match(/v == "(v[^"]+)"/) || [])[1];
await t("cualquiera pregunta por el sello de estas reglas", assertSucceeds(getDoc(doc(anon, "_reglas/" + sello))));
await t("otro sello, no", assertFails(getDoc(doc(anon, "_reglas/v0-00000000"))));
await t("«agente» sólo contesta al agente", assertFails(getDoc(doc(db("hue"), "_reglas/agente"))));
await t("el agente pregunta por sí mismo", assertSucceeds(getDoc(doc(db(AGENTE), "_reglas/agente"))));
await t("no se lista", assertFails(getDocs(collection(anon, "_reglas"))));

await env.cleanup();
console.log(`\n${ok} pasan, ${mal} fallan`);
process.exit(mal ? 1 : 0);
