// =====================================================
// api/sesion.mjs — Quién llama a una función propia de Casa Verde.
// Sello: sesion-1 (30-dic-2026, casaverde:S1)
//
// La misma comprobación que `servidor/netlify/functions/avisar-claude.mjs` de
// datos-taller, para la única función de acá que muestra algo que no es
// público (`cloudinary-listar`): la firma del ID token de Firebase contra las
// claves públicas de Google y la ficha de la persona, leída con su propio token (deciden
// las reglas de la base). Una sesión anónima no cuenta. No tiene ninguna credencial.
// =====================================================
import crypto from "node:crypto";

const PROYECTO = "casaverde-20";   // público por diseño; fijo, para no aceptar tokens de otro lado
const CERTS = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
export const ORIGENES = ["https://casaverdecanas.com.br", "https://www.casaverdecanas.com.br", "https://casaverdecanas-blip.github.io"];

let guardados = { valor: null, vence: 0 };
async function certificados() {
  if (guardados.valor && Date.now() < guardados.vence) return guardados.valor;
  const r = await fetch(CERTS);
  if (!r.ok) throw Object.assign(new Error("no se pudieron leer las claves públicas de Google"), { codigo: 502 });
  const m = (r.headers.get("cache-control") || "").match(/max-age=(\d+)/);
  guardados = { valor: await r.json(), vence: Date.now() + Math.max(60, m ? Number(m[1]) : 3600) * 1000 };
  return guardados.valor;
}
const deB64 = (s) => Buffer.from(String(s), "base64url");

export async function verificarToken(token, deps = {}) {
  const p = String(token || "").split(".");
  if (p.length !== 3) throw new Error("token mal formado");
  let cab, c;
  try { cab = JSON.parse(deB64(p[0])); c = JSON.parse(deB64(p[1])); } catch { throw new Error("token ilegible"); }
  if (cab.alg !== "RS256" || !cab.kid) throw new Error("firma inesperada");
  const cert = (await (deps.certificados || certificados)())[cab.kid];
  if (!cert) throw new Error("clave desconocida");
  if (!crypto.createVerify("RSA-SHA256").update(p[0] + "." + p[1]).verify(cert, deB64(p[2]))) throw new Error("la firma no verifica");
  if (c.aud !== PROYECTO || c.iss !== "https://securetoken.google.com/" + PROYECTO) throw new Error("el token es de otro proyecto");
  if (!c.sub) throw new Error("token sin usuario");
  if (typeof c.exp !== "number" || c.exp + 60 < (deps.ahora || Date.now()) / 1000) throw new Error("token vencido");
  if ((c.firebase || {}).sign_in_provider === "anonymous") throw new Error("sesión anónima");
  return c.sub;
}

/** null si es alguien del equipo con la ficha activa; si no, { codigo, error }. */
export async function noEsDelEquipo(token, deps = {}) {
  if (!token) return { codigo: 401, error: "Hace falta entrar con tu cuenta. Si ya entraste, recargá la página." };
  let uid;
  try { uid = await verificarToken(token, deps); }
  catch (e) { return { codigo: e.codigo || 401, error: "No se pudo comprobar tu sesión: " + e.message }; }
  try {
    const r = await (deps.fetch || fetch)(`https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents/usuarios/${encodeURIComponent(uid)}`, { headers: { Authorization: "Bearer " + token } });
    const f = r.ok ? (await r.json()).fields || {} : {};
    return f.activo?.booleanValue === true ? null : { codigo: 403, error: "Tu cuenta no tiene permiso en Casa Verde." };
  } catch { return { codigo: 502, error: "No se pudo comprobar tu cuenta. Probá de nuevo." }; }
}
