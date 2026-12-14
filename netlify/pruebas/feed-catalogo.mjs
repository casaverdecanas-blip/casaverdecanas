// Banco de netlify/functions/feed-catalogo.mjs — sin red ni npm:
//   node netlify/pruebas/feed-catalogo.mjs
// Lo que importa (14-dic-2026, Mauro: catálogo de WhatsApp Business con las cabañas al día y su disponibilidad):
// el CSV trae las columnas obligatorias de Meta; la disponibilidad sale de la ocupación real (la salida es la noche libre);
// el precio es el «desde» del sitio con su moneda; una cabaña sin precio, sin foto o inactiva no entra; el CSV escapa bien.
import assert from "node:assert/strict";
import { filasDelFeed, csvDelFeed, nochesOcupadas, hayNocheLibre, fotoParaMeta, enlaceDe, celda, val, hoyLocal, COLUMNAS } from "../functions/feed-catalogo.mjs";

let pasadas = 0, fallidas = 0;
const prueba = (n, f) => { try { f(); pasadas++; console.log("  ✓ " + n); } catch (e) { fallidas++; console.log("  ✗ " + n + "\n      " + e.message); } };
const HOY = "2026-12-14";
const cab = (id, extra = {}) => ({ id, activa: true, orden: 1, nombre: { es: "Cabaña " + id, pt: "Cabana" }, descripcion: { es: "Linda,\ncon \"vista\"" },
  fotos: ["https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_2000/v1/a.jpg", "https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_2000/v1/b.jpg"],
  capacidad: { base: 4, max: 6 }, tarifas: { noche: 400, piso: 300, moneda: "BRL" }, ...extra });

prueba("el CSV trae todas las columnas que pide Meta y una fila por cabaña", () => {
  const f = filasDelFeed([cab("c1")], [], HOY);
  const csv = csvDelFeed(f).trim().split("\r\n");
  assert.equal(csv.length, 2);
  for (const k of ["id", "title", "description", "availability", "condition", "price", "link", "image_link"]) assert.ok(COLUMNAS.includes(k), k);
  assert.ok(csv[0].startsWith('"id","title"'));
  assert.equal(f[0].condition, "new"); assert.equal(f[0].price, "400.00 BRL");
});
prueba("la ocupación cuenta hasta la noche anterior a la salida: ese día queda libre", () => {
  const oc = nochesOcupadas([{ cabanaId: "c1", desde: "2026-12-14", hasta: "2026-12-16" }], "c1");
  assert.ok(oc.has("2026-12-14") && oc.has("2026-12-15") && !oc.has("2026-12-16"));
  assert.equal(nochesOcupadas([{ cabanaId: "c2", desde: "2026-12-14", hasta: "2026-12-16" }], "c1").size, 0);
});
prueba("disponible si queda una sola noche libre en la ventana; agotada si toda la ventana está ocupada", () => {
  const todo = [{ cabanaId: "c1", desde: "2026-12-14", hasta: "2027-01-13" }];      // 30 noches
  assert.equal(filasDelFeed([cab("c1")], todo, HOY, 30)[0].availability, "out of stock");
  assert.equal(filasDelFeed([cab("c1")], todo, HOY, 31)[0].availability, "in stock");
  assert.equal(filasDelFeed([cab("c1")], [], HOY)[0].availability, "in stock");
});
prueba("fechas rotas en la ocupación no tiran el feed ni cuentan", () => {
  const oc = [{ cabanaId: "c1", desde: "x", hasta: "2026-12-20" }, { cabanaId: "c1", desde: "2026-12-14" }];
  assert.equal(nochesOcupadas(oc, "c1").size, 0);
});
prueba("una cabaña inactiva, sin precio o sin foto no entra", () => {
  const f = filasDelFeed([cab("c1", { activa: false }), cab("c2", { tarifas: {} }), cab("c3", { fotos: [] }), cab("c4")], [], HOY);
  assert.deepEqual(f.map((x) => x.id), ["c4"]);
});
prueba("el precio es el más bajo de la ventana con las temporadas del sitio", () => {
  const t = { noche: 400, piso: 300, moneda: "BRL", reglas: [{ tipo: "rango", desde: "2026-12-20", hasta: "2026-12-31", modo: "porc", valor: -50, activa: true, dias: [] }] };
  const f = filasDelFeed([cab("c1", { tarifas: t })], [], HOY, 30);
  assert.equal(f[0].price, "300.00 BRL", "el piso de 300 frena la baja");
});
prueba("la foto sale en JPG de 1200 px; lo que no es https se descarta", () => {
  assert.equal(fotoParaMeta("https://res.cloudinary.com/x/image/upload/f_auto,q_auto,w_2000/v1/a.jpg"), "https://res.cloudinary.com/x/image/upload/f_jpg/q_auto/w_1200/v1/a.jpg");
  assert.equal(fotoParaMeta("http://x/a.jpg"), ""); assert.equal(fotoParaMeta(null), "");
});
prueba("el enlace va a la página de la cabaña; una nueva, a la portada con ?c=", () => {
  assert.equal(enlaceDe("c1"), "https://casaverdecanas.com.br/alquiler-cabana-vista-bosque.html");
  assert.equal(enlaceDe("c9"), "https://casaverdecanas.com.br/index.html?c=c9");
  assert.equal(enlaceDe("c1<>"), "https://casaverdecanas.com.br/alquiler-cabana-vista-bosque.html");
});
prueba("el CSV escapa comillas y saltos de línea", () => {
  assert.equal(celda('di"jo\nhola'), '"di""jo hola"');
  const f = filasDelFeed([cab("c1")], [], HOY);
  assert.ok(csvDelFeed(f).includes('con ""vista""'));
  assert.equal(csvDelFeed(f).trim().split("\r\n").length, 2, "un salto de línea en la descripción no parte la fila");
});
prueba("el feed trae las fotos adicionales (hasta 10) y la marca", () => {
  const f = filasDelFeed([cab("c1")], [], HOY)[0];
  assert.equal(f.additional_image_link.split(",").length, 1); assert.equal(f.brand, "Casa Verde Canas");
});
prueba("sin datos personales: ni teléfonos ni mails ni nombres de huéspedes en el feed", () => {
  const oc = [{ cabanaId: "c1", desde: HOY, hasta: "2026-12-16", nombre: "Persona Privada", telefono: "+5548999999999" }];
  const csv = csvDelFeed(filasDelFeed([cab("c1")], oc, HOY));
  assert.ok(!/Privada|5548999|@/.test(csv));
});
prueba("val() entiende arreglos, mapas y números de Firestore REST", () => {
  assert.deepEqual(val({ arrayValue: { values: [{ stringValue: "a" }, { integerValue: "3" }] } }), ["a", 3]);
  assert.deepEqual(val({ mapValue: { fields: { n: { doubleValue: 1.5 } } } }), { n: 1.5 });
  assert.equal(val({ arrayValue: {} }).length, 0);
});
prueba("hoy es la fecha de Florianópolis (UTC−3)", () => {
  assert.equal(hoyLocal(new Date("2026-12-14T02:00:00Z")), "2026-12-13");
  assert.equal(hoyLocal(new Date("2026-12-14T12:00:00Z")), "2026-12-14");
});
prueba("hayNocheLibre con ventana 0 es falso", () => { assert.equal(hayNocheLibre(new Set(), HOY, 0), false); });

console.log(`\n${pasadas} pasaron, ${fallidas} fallaron`);
process.exit(fallidas ? 1 : 0);
