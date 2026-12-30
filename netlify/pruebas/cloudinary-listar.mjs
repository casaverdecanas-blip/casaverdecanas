// Banco de netlify/functions/cloudinary-listar.js — sin red ni npm:
//   node netlify/pruebas/cloudinary-listar.mjs
// Lo que importa (24-nov-2026): el listado de la solapa «Cloudinary» del editor no depende
// de una variable PÚBLICA (el nombre de la cuenta); los comprobantes de Dinero nunca viajan;
// y un fallo dice qué falta en vez de devolver una lista vacía.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import * as f from "../functions/cloudinary-listar.mjs";
import { noEsDelEquipo } from "../../api/sesion.mjs";
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const firmar = (x = {}, clave = privateKey) => { const t = b64({ alg: "RS256", kid: "k1" }) + "." + b64({ aud: "casaverde-20", iss: "https://securetoken.google.com/casaverde-20", sub: "ana", exp: Date.now() / 1000 + 600, firebase: { sign_in_provider: "password" }, ...x });
  return t + "." + crypto.createSign("RSA-SHA256").update(t).sign(clave).toString("base64url"); };
const ficha = (activo, ok = true) => async () => ({ ok, json: async () => ({ fields: { activo: { booleanValue: activo } } }) });
const deps = { certificados: async () => ({ k1: publicKey.export({ type: "spki", format: "pem" }) }), fetch: ficha(true) };
const EQUIPO = JSON.stringify({ token: firmar() });

let pasadas = 0, fallidas = 0;
const prueba = async (n, fn) => { try { await fn(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const limpiar = () => { for (const k of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_CLOUD", "CLOUDINARY_API_KEY", "CLOUDINARY_KEY", "CLOUDINARY_API_SECRET", "CLOUDINARY_SECRET", "CLOUDINARY_URL"]) delete process.env[k]; };

await prueba("sin el nombre de la cuenta pero con clave y secreto: usa la cuenta del sitio", async () => {
  limpiar(); process.env.CLOUDINARY_API_KEY = "k"; process.env.CLOUDINARY_API_SECRET = "s";
  const c = f._credenciales();
  assert.equal(c.cloud, "dnwfu8ffn"); assert.equal(c.key, "k"); assert.equal(c.secret, "s");
});
await prueba("una variable CLOUDINARY_CLOUD_NAME, si existe, manda", async () => {
  limpiar(); process.env.CLOUDINARY_CLOUD_NAME = "otra"; process.env.CLOUDINARY_API_KEY = "k"; process.env.CLOUDINARY_API_SECRET = "s";
  assert.equal(f._credenciales().cloud, "otra");
});
await prueba("CLOUDINARY_URL de una sola pieza también sirve", async () => {
  limpiar(); process.env.CLOUDINARY_URL = "cloudinary://123:abc@dnwfu8ffn";
  const c = f._credenciales();
  assert.deepEqual([c.cloud, c.key, c.secret], ["dnwfu8ffn", "123", "abc"]);
});
await prueba("sin clave ni secreto: 500 que dice cuál falta (y no pide el nombre de la cuenta)", async () => {
  limpiar();
  const r = await f.manejar({ httpMethod: "POST", body: EQUIPO, queryStringParameters: {} }, deps);
  assert.equal(r.statusCode, 500);
  const b = JSON.parse(r.body);
  assert.match(b.error, /CLOUDINARY_API_KEY/); assert.match(b.error, /CLOUDINARY_API_SECRET/);
  assert.doesNotMatch(b.error, /CLOUDINARY_CLOUD_NAME,|: CLOUDINARY_CLOUD_NAME/);
});
await prueba("la búsqueda pide asset_folder Y folder, con subcarpetas, y excluye 'gastos'", async () => {
  const e = f._expresion(["cabanas/cabana1"]);
  for (const x of ['asset_folder="cabanas/cabana1"', 'asset_folder="cabanas/cabana1/*"', 'folder="cabanas/cabana1"', 'folder="cabanas/cabana1/*"', '-asset_folder="gastos*"', '-folder="gastos*"'])
    assert.ok(e.includes(x), "falta " + x);
});
await prueba("de punta a punta: arma las URLs y la miniatura, y devuelve el cursor", async () => {
  limpiar(); process.env.CLOUDINARY_API_KEY = "k"; process.env.CLOUDINARY_API_SECRET = "s";
  let pedido = null;
  globalThis.fetch = async (url, op) => { pedido = { url, op }; return { ok: true, json: async () => ({ total_count: 2, next_cursor: "SIG", resources: [
    { public_id: "cabanas/cabana1/a", format: "jpg", resource_type: "image", type: "upload", asset_folder: "cabanas/cabana1", display_name: "a" },
    { public_id: "sitio/b", format: "png", resource_type: "image", type: "upload", folder: "sitio" } ] }) }; };
  const r = await f.manejar({ httpMethod: "POST", body: EQUIPO, queryStringParameters: { carpetas: "cabanas/cabana1" } }, deps);
  assert.equal(r.statusCode, 200);
  assert.ok(pedido.url.includes("/dnwfu8ffn/resources/search"));
  assert.ok(JSON.parse(pedido.op.body).expression.includes('asset_folder="cabanas/cabana1/*"'));
  const b = JSON.parse(r.body);
  assert.equal(b.fotos.length, 2); assert.equal(b.cursor, "SIG");
  assert.equal(b.fotos[0].url, "https://res.cloudinary.com/dnwfu8ffn/image/upload/f_auto,q_auto/cabanas/cabana1/a.jpg");
  assert.ok(b.fotos[0].mini.includes("w_300,h_300,c_fill"));
  assert.equal(b.fotos[1].carpeta, "sitio");
});
await prueba("si Cloudinary contesta con error, se lo dice a la persona", async () => {
  limpiar(); process.env.CLOUDINARY_API_KEY = "k"; process.env.CLOUDINARY_API_SECRET = "s";
  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: "Invalid credentials" } }) });
  const r = await f.manejar({ httpMethod: "POST", body: EQUIPO, queryStringParameters: {} }, deps);
  assert.equal(r.statusCode, 401); assert.match(JSON.parse(r.body).error, /Invalid credentials/);
});

await prueba("sin cuenta, vencida, anónima, de otro proyecto o mal firmada: 401, y a Cloudinary no se le pregunta nada", async () => {
  let llamadas = 0; globalThis.fetch = async () => { llamadas++; throw new Error("no"); };
  const otra = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  for (const body of [undefined, "{}", "no es json", ...[firmar({ exp: 1 }), firmar({ firebase: { sign_in_provider: "anonymous" } }), firmar({ aud: "otro" }), firmar({}, otra)].map((token) => JSON.stringify({ token }))]) {
    const r = await f.manejar({ httpMethod: body ? "POST" : "GET", body }, deps); assert.equal(r.statusCode, 401, body); assert.ok(!JSON.parse(r.body).fotos);
  }
  assert.equal(llamadas, 0);
});
await prueba("ficha apagada o que las reglas no dejan leer: 403", async () => {
  for (const g of [ficha(false), ficha(true, false)]) assert.equal((await noEsDelEquipo(firmar(), { ...deps, fetch: g })).codigo, 403);
  assert.equal(await noEsDelEquipo(firmar(), deps), null);
});
await prueba("sólo contesta a un navegador desde el sitio, y las dos pantallas mandan la cuenta en el cuerpo", async () => {
  const de = async (origin) => (await f.manejar({ httpMethod: "OPTIONS", headers: { origin } })).headers["Access-Control-Allow-Origin"];
  assert.equal(await de("https://casaverdecanas.com.br"), "https://casaverdecanas.com.br"); assert.equal(await de("https://otro.com"), undefined);
  const lee = (n) => fs.readFileSync(new URL("../../interno/" + n, import.meta.url), "utf8");
  for (const n of ["editar.html", "fotos.html", "seguimiento.html"]) assert.match(lee(n), /token: await CV2\.tokenDeSesion\(\)/, n);
  assert.doesNotMatch(lee("seguimiento.html"), /CV2\.NETLIFY/); assert.match(lee("nucleo.js"), /notify-whatsapp[\s\S]{0,700}\{ \.\.\.cuerpo, token \}/);
});

console.log("\n" + pasadas + " pasan, " + fallidas + " fallan");
process.exit(fallidas ? 1 : 0);
