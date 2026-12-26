// =====================================================
// netlify/functions/despertar.mjs — Despierta a las Pizarras cuando alguien
// guarda algo en un sitio (o manda un mensaje desde la Pizarra).
//
// 24-oct-2026, Mauro (general:C1, fase 2): «una conexión en tiempo real entre
// todos los integrantes, sin un consumo extra que el de la comunicación»; y
// «los mensajes en el ecosistema tienen que usar ese canal para notificar
// despertando el dispositivo».
//
// ── LO QUE HACE, Y LO QUE NO ───────────────────────────────────────
//   1. Verifica el ID token de Firebase de ESA base y la ficha activa de la
//      persona, con su propio token: lo mismo que avisar-claude (de ahí se
//      importa, no se copia).
//   2. Manda por Firebase Cloud Messaging un aviso de DATOS al tema de esa
//      base (`pizarra-<base>`), con prioridad alta: despierta el teléfono por
//      la conexión que Google ya tiene abierta, sin gastar batería de más.
//   3. El aviso dice SÓLO qué cambió (`que`) y de qué base: nunca el
//      contenido. La Pizarra, al recibirlo, se pone al día con su propia sesión
//      (Despertar.todo). Si el canal cambia algún día (ntfy, sin Google), la
//      Pizarra no cambia.
//
// No escribe en ninguna base. La credencial es una cuenta de servicio del
// proyecto `avisos-23b6a` —que no tiene ninguna base de los sitios— con UN
// solo rol: mandar avisos. Si se filtrara, lo peor es despertar Pizarras.
//
// ── LA VARIABLE (Netlify → Environment variables) ─────────────────
//   FCM_CUENTA   el JSON entero de la clave de la cuenta de servicio
//                `despertar-pizarras` (lo pega Mauro; nunca un chat)
//
// ── EL AGENTE TAMBIÉN (23-dic-2026) ───────────────────────────────
// Mauro: «Haz las modificaciones para que el chat pueda despertar cualquiera
// de los teléfonos». El agente no es una persona y no tiene ficha: se lo
// reconoce por su uid, que Google firma en el token, comparado con la HUELLA
// de AGENTE (sha256 de «agente:<base>:<uid>»: el uid no se escribe en ningún
// repositorio). No puede despertar con «llamadas»: no llama a nadie.
//
// ── UNA CASA APARTE (26-dic-2026) ─────────────────────────────────
// Mauro, para Esteban: «que le pueda despertar las notificaciones que se
// precisen para los trabajos o mensajes y alertas». Quien no es de la familia
// tiene su propio Timón (`casas/{uid}`) y su propio tema
// (`pizarra-tiempos-casa-<uid>`): lo de la familia no lo despierta a él ni lo
// suyo a la familia, salvo un MENSAJE, que es entre los dos.
//
// ── QUIÉN LLAMA ───────────────────────────────────────────────────
//   La Pizarra (Android) no manda cabecera Origin: no es un navegador. Un
//   navegador sí, y tiene que ser de la lista. La garantía no es el origen
//   —eso se falsifica fuera de un navegador— sino el token y la ficha.
// =====================================================

import crypto from "node:crypto";
import { BASES, ORIGENES, verificarToken, fichaActiva } from "./avisar-claude.mjs";

export const PROYECTO_AVISOS = "avisos-23b6a";
// Qué puede cambiar. Lo demás no viaja.
export const QUE = ["mensajes", "tareas", "agenda", "alertas", "avisos", "reservas", "pedidos", "plata", "llamadas", "todo"];
// El panel no tiene Pizarras: sus invitados no despiertan a nadie.
export const BASES_PIZARRA = Object.keys(BASES).filter((b) => b !== "panel");
// El usuario del agente en cada base, por su huella. Si se da de alta de nuevo, cambia acá.
export const AGENTE = {
  tiempos: "d56c742ea0f8209daca6cfe524971eaed84a97c0912dc78f1ff92376224a588a",
  casaverde: "ac960b3c111b44bd9d6a09ba84599891dc85dd05823064eeeb68cd26b6742b52",
  casayourte: "46db4c165104fcfc4d9f66f29092ec14d7af9473b75fa5d88038a45ad77dc09a",
  remate: "fdd998a40ed33273f6e58101261c2fa8bb2a9b5d0518ebd61632022764cfe2ba",
};
export const huellaAgente = (base, uid) => crypto.createHash("sha256").update(`agente:${base}:${uid}`).digest("hex");
export const esAgente = (base, uid, lista = AGENTE) => !!uid && !!lista[base] && lista[base] === huellaAgente(base, uid);
export const temaDe = (base) => `pizarra-${base}`;

export const casaValida = (u) => typeof u === "string" && /^[A-Za-z0-9]{6,128}$/.test(u);
export const temaDeCasa = (uid) => `${temaDe("tiempos")}-casa-${uid}`;
/** A qué temas va. `propia`: quien llama tiene su casa (y no es de la familia); `casa`: la familia o el agente le avisan a esa casa. */
export function temasDe(base, que, { propia = "", casa = "" } = {}) {
  if (propia) return que === "mensajes" ? [temaDeCasa(propia), temaDe(base)] : [temaDeCasa(propia)];
  return [casa ? temaDeCasa(casa) : temaDe(base)];
}
/** Su ficha de casa, leída con su propio token (reglas v31): existe o no. */
async function tieneCasa(uid, idToken, deps) {
  const r = await (deps.fetch || fetch)(`https://firestore.googleapis.com/v1/projects/${BASES.tiempos.proyecto}/databases/(default)/documents/casas/${encodeURIComponent(uid)}`,
    { headers: { Authorization: `Bearer ${idToken}` } });
  return !!r.ok;
}

/** El aviso, sin contenido: qué cambió, de qué base y quién (para que su propio teléfono no se avise a sí mismo). */
export function mensajeFCM(base, que, uid, tema = temaDe(base)) {
  return { message: {
    topic: tema,
    data: { que, base, de: String(uid || "") },
    // Alta prioridad: el teléfono dormido lo recibe en el acto. Un aviso viejo
    // no sirve (la próxima pasada de 10 minutos ya lo trajo): vence a los 10.
    android: { priority: "HIGH", ttl: "600s", collapse_key: `${base}-${que}` },
  } };
}

// ---------- la cuenta de servicio: un JWT firmado y un token de acceso ----------
const b64u = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
export function jwtDeCuenta(cuenta, ahoraMs = Date.now()) {
  const iat = Math.floor(ahoraMs / 1000);
  const cab = b64u({ alg: "RS256", typ: "JWT" });
  const cuerpo = b64u({ iss: cuenta.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token", iat, exp: iat + 3600 });
  const firma = crypto.createSign("RSA-SHA256").update(`${cab}.${cuerpo}`).sign(cuenta.private_key).toString("base64url");
  return `${cab}.${cuerpo}.${firma}`;
}
let acceso = { valor: null, vence: 0 };
async function tokenDeAcceso(env, deps) {
  const ahora = deps.ahora || Date.now();
  if (acceso.valor && ahora < acceso.vence) return acceso.valor;
  let cuenta;
  try { cuenta = JSON.parse(env.FCM_CUENTA || ""); } catch (e) { throw new Error("FCM_CUENTA no es un JSON"); }
  if (!cuenta.client_email || !cuenta.private_key) throw new Error("FCM_CUENTA incompleta");
  const r = await (deps.fetch || fetch)("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwtDeCuenta(cuenta, ahora),
  });
  if (!r.ok) throw new Error("Google no dio el token de acceso (" + r.status + ")");
  const j = await r.json();
  acceso = { valor: j.access_token, vence: ahora + Math.max(60, (j.expires_in || 3600) - 120) * 1000 };
  return acceso.valor;
}
export const olvidarAcceso = () => { acceso = { valor: null, vence: 0 }; };

// Un mismo «qué» de la misma persona, uno cada 5 segundos: guardar tres cosas
// seguidas despierta una vez. No es una garantía (otra instancia arranca en
// cero); la garantía es la ficha.
const ultimo = new Map();
export function frenar(clave, ahora = Date.now()) {
  if (ahora - (ultimo.get(clave) || 0) < 5000) return true;
  ultimo.set(clave, ahora);
  return false;
}

const anotar = (t) => { try { console.log("despertar · " + t); } catch (e) {} };
const respuesta = (codigo, origen, cuerpo) => ({
  statusCode: codigo,
  headers: { "Content-Type": "application/json; charset=utf-8",
    ...(origen ? { "Access-Control-Allow-Origin": origen, Vary: "Origin",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400" } : {}) },
  body: cuerpo ? JSON.stringify(cuerpo) : "",
});

export async function manejar(event, deps = {}) {
  const h = {};
  for (const [k, v] of Object.entries(event.headers || {})) h[k.toLowerCase()] = v;
  const conOrigen = !!h.origin, origen = ORIGENES.includes(h.origin) ? h.origin : "";
  if (event.httpMethod === "OPTIONS") return respuesta(origen ? 204 : 403, origen);
  if (event.httpMethod !== "POST") return respuesta(405, origen, { error: "método no permitido" });
  if (conOrigen && !origen) return respuesta(403, "", { error: "origen no permitido" });

  let pedido;
  try { pedido = JSON.parse(event.body || "{}"); } catch (e) { return respuesta(400, origen, { error: "no es JSON" }); }
  const { base, que } = pedido, casa = pedido.casa || "";
  if (casa && (base !== "tiempos" || !casaValida(casa) || que === "llamadas")) return respuesta(400, origen, { error: "casa desconocida" });
  if (!BASES_PIZARRA.includes(base)) return respuesta(400, origen, { error: "base desconocida" });
  if (!QUE.includes(que)) return respuesta(400, origen, { error: "qué cambió: desconocido" });

  const token = (h.authorization || "").replace(/^Bearer\s+/i, "");
  let quien;
  try { quien = await verificarToken(token, BASES[base].proyecto, deps); }
  catch (e) { anotar(`${base}/${que}: token rechazado (${e.message})`); return respuesta(401, origen, { error: e.message }); }
  const agente = esAgente(base, quien.uid, deps.agente);
  if (agente && que === "llamadas") return respuesta(403, origen, { error: "el agente no llama" });
  let ficha = agente ? { ok: true } : await fichaActiva(base, quien.uid, token, deps), propia = "";
  if (!ficha.ok && base === "tiempos" && casaValida(quien.uid) && que !== "llamadas" && await tieneCasa(quien.uid, token, deps)) { ficha = { ok: true }; propia = quien.uid; }
  if (!ficha.ok) { anotar(`${base}/${que}: sin ficha activa`); return respuesta(403, origen, { error: "sin ficha activa en " + BASES[base].nombre }); }
  if (frenar(`${quien.uid}|${base}|${que}${casa && !propia ? "|" + casa : ""}`, deps.ahora)) return respuesta(202, origen, { ok: true, frenado: true });

  const env = deps.env || process.env;
  if (!env.FCM_CUENTA) return respuesta(503, origen, { error: "falta FCM_CUENTA en Netlify" });
  try {
    const acc = await tokenDeAcceso(env, deps);
    const rs = await Promise.all(temasDe(base, que, { propia, casa }).map((tema) => (deps.fetch || fetch)(`https://fcm.googleapis.com/v1/projects/${PROYECTO_AVISOS}/messages:send`, {
      method: "POST", headers: { Authorization: `Bearer ${acc}`, "Content-Type": "application/json" },
      body: JSON.stringify(mensajeFCM(base, que, quien.uid, tema)),
    })));
    const r = rs.find((x) => !x.ok) || rs[0];
    if (!r.ok) {
      let detalle = ""; try { detalle = String(await r.text()).slice(0, 300); } catch (e) {}
      anotar(`${base}/${que}: FCM contestó ${r.status} ${detalle}`);
      if (r.status === 401) olvidarAcceso();
      return respuesta(502, origen, { error: "FCM contestó " + r.status });
    }
  } catch (e) { anotar(`${base}/${que}: ${e.message}`); return respuesta(502, origen, { error: e.message }); }
  anotar(`${base}/${que}: Pizarras despertadas`);
  return respuesta(200, origen, { ok: true });
}

export const handler = (event) => manejar(event);
