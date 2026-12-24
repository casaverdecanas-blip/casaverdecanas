// ═══════════════════════════════════════════════════════════════════
//  mei-core.js — la cuenta del MEI de Esteban: depósitos contados, declaración, límite.
//  Sello: mei-1 (30-nov-2026). Sin Firebase, sin DOM: lo importan la pantalla (mei.html) y su banco.
//
//  Mauro, 30-nov-2026: «a partir del día de hoy tiene que comenzar a contarse los depósitos que vayan a realizarse
//  en la cuenta Esteban para el control del MEI. [...] tiene que tener el lugar donde se carguen los valores estimados
//  para el año que corre, desde la interfaz tanto de Esteban como cualquier otro administrador».
//  Y el 15-nov (casaverde:A9): «el acumulado = lo que entra por Airbnb + lo que declara Esteban en su actividad personal».
//
//  DÓNDE VIVE
//   · mei_depositos/{id}  cada depósito: { fecha, monto (BRL), estado: 'recibido'|'esperado', origen, nota, ref? }.
//       Sólo CUENTA un depósito recibido, del año, desde `contarDesde`. Uno «esperado» (en camino) se muestra pero no suma.
//   · mei/{año}           { limite, contarDesde, estimados: [{ id, tipo, concepto, monto, nota }], registro: [...] }.
//       `declarado` = lo que Esteban declara de su actividad personal: SUMA al acumulado.
//       `esperado`  = lo que se espera cobrar de Airbnb de acá a fin de año: sólo alimenta la PROYECCIÓN.
//   · El límite es un DATO, no una regla del código: la ley puede cambiar (hay proyectos para subirlo) y se edita en la pantalla.
//
//  Los montos de plata de las personas no se escriben en la documentación (se sirve en texto plano): viven en la base.
// ═══════════════════════════════════════════════════════════════════

export const SELLO_MEI = 'mei-1';
export const LIMITE_MEI = 81000;          // valor inicial (R$ al año). Se guarda en mei/{año}.limite y se edita en pantalla.
export const TOLERANCIA = 0.2;            // hasta un 20 % más se sigue como MEI (con DAS complementario); más, retroactivo al 1 de enero
export const ORIGENES = { airbnb: 'Airbnb', directo: 'Reserva directa', otro: 'Otro' };
export const TIPOS_ESTIMADO = {
  declarado: 'Lo que declara Esteban (su actividad personal)',
  esperado: 'Cobros que se esperan de Airbnb hasta fin de año',
};
export const NIVELES = { ok: 'Vas bien', atencion: 'Atención', cerca: 'Cerca del límite', excedido: 'Pasaste el límite', retroactivo: 'Pasaste la tolerancia' };

// ── Utilidades ───────────────────────────────────────────────
const DIA = 86400000;
const pad = (n) => String(n).padStart(2, '0');
export const esFecha = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(s + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;      // 2026-02-30 no existe
};
export const diasEntre = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DIA);
const num = (v, def = 0) => { const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : Number(v); return Number.isFinite(n) ? n : def; };
export const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const idNuevo = () => 'e' + Math.random().toString(36).slice(2, 9);

/** El 30-nov-2026 arranca el conteo (pedido de Mauro); en cualquier otro año, desde el 1 de enero. */
export const inicioPorDefecto = (anio) => (Number(anio) === 2026 ? '2026-11-30' : `${Number(anio)}-01-01`);

// ── Lo que se guarda ─────────────────────────────────────────
export function leerEstimado(e) {
  if (!e || typeof e !== 'object') return null;
  const tipo = TIPOS_ESTIMADO[e.tipo] ? e.tipo : 'declarado';
  const concepto = String(e.concepto || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const monto = Math.max(0, r2(num(e.monto, 0)));
  if (!concepto && !(monto > 0)) return null;               // una fila vacía no se guarda
  return { id: String(e.id || idNuevo()).slice(0, 20), tipo, concepto: concepto || (tipo === 'esperado' ? 'Airbnb' : 'Actividad personal'), monto,
    ...(e.nota ? { nota: String(e.nota).trim().slice(0, 120) } : {}) };
}
export function leerAnio(doc, anio) {
  const d = doc || {};
  const limite = num(d.limite, LIMITE_MEI);
  return {
    anio: Number(anio),
    limite: limite > 0 ? limite : LIMITE_MEI,
    contarDesde: esFecha(d.contarDesde) ? d.contarDesde : inicioPorDefecto(anio),
    estimados: (Array.isArray(d.estimados) ? d.estimados : []).map(leerEstimado).filter(Boolean),
    registro: (Array.isArray(d.registro) ? d.registro : []).filter((x) => x && x.que).slice(-30)
      .map((x) => ({ en: String(x.en || '').slice(0, 30), por: String(x.por || '').slice(0, 60), que: String(x.que).slice(0, 300) })),
    actualizadoNombre: d.actualizadoNombre ? String(d.actualizadoNombre) : '',
    existe: !!doc,
  };
}
/** Lo que va a `mei/{año}` (sin las marcas del servidor, que las pone la pantalla). */
export const paraGuardarAnio = (cfg) => ({
  anio: Number(cfg.anio), limite: r2(cfg.limite), contarDesde: cfg.contarDesde,
  estimados: cfg.estimados.map(leerEstimado).filter(Boolean),
  registro: (cfg.registro || []).slice(-30),
});

export function leerDeposito(d, id) {
  if (!d || typeof d !== 'object') return null;
  const fecha = esFecha(d.fecha) ? d.fecha : '';
  const monto = r2(num(d.monto, 0));
  if (!fecha || !(monto > 0)) return null;
  return { id: String(id || d.id || ''), fecha, monto,
    estado: d.estado === 'esperado' ? 'esperado' : 'recibido',
    origen: ORIGENES[d.origen] ? d.origen : 'otro',
    nota: String(d.nota || '').trim().slice(0, 200),
    ref: d.ref ? String(d.ref).slice(0, 120) : '',
    creadoNombre: d.creadoNombre ? String(d.creadoNombre) : '' };
}
export const paraGuardarDeposito = (d) => ({
  fecha: d.fecha, monto: r2(d.monto), estado: d.estado === 'esperado' ? 'esperado' : 'recibido',
  origen: ORIGENES[d.origen] ? d.origen : 'otro', nota: String(d.nota || '').trim().slice(0, 200),
  ...(d.ref ? { ref: String(d.ref).slice(0, 120) } : {}),
});

// ── La cuenta ────────────────────────────────────────────────
/** ¿Este depósito suma al acumulado? Recibido, de este año y desde la fecha en que empezó el conteo. */
export const cuenta = (dep, cfg) => dep.estado === 'recibido' && dep.fecha >= cfg.contarDesde && dep.fecha.slice(0, 4) === String(cfg.anio);
const enCamino = (dep, cfg) => dep.estado === 'esperado' && dep.fecha >= cfg.contarDesde && dep.fecha.slice(0, 4) === String(cfg.anio);

/** ok < 75 % · atención 75–90 % · cerca 90–100 % · excedido hasta +20 % · retroactivo más allá. */
export function nivel(valor, limite) {
  if (!(limite > 0)) return 'ok';
  const p = valor / limite;
  return p > 1 + TOLERANCIA ? 'retroactivo' : p > 1 ? 'excedido' : p >= 0.9 ? 'cerca' : p >= 0.75 ? 'atencion' : 'ok';
}

/**
 * Todo lo que muestra la pantalla. `depositos` ya leídos con leerDeposito; `hoy` = aaaa-mm-dd.
 * acumulado = depósitos contados + lo declarado por Esteban · proyección = declarado + lo mayor entre (contado + en camino) y lo esperado.
 */
export function resumen(cfg, depositos, hoy) {
  const deps = (depositos || []).filter(Boolean);
  const contados = deps.filter((d) => cuenta(d, cfg));
  const caminando = deps.filter((d) => enCamino(d, cfg));
  const suma = (l, f = () => true) => r2(l.filter(f).reduce((s, x) => s + x.monto, 0));
  const recibido = suma(contados);
  const camino = suma(caminando);
  const declarado = suma(cfg.estimados, (e) => e.tipo === 'declarado');
  const esperado = suma(cfg.estimados, (e) => e.tipo === 'esperado');
  const acumulado = r2(recibido + declarado);
  const proyeccion = r2(declarado + Math.max(recibido + camino, esperado));
  const limite = cfg.limite, tope = r2(limite * (1 + TOLERANCIA));
  const mensual = Array.from({ length: 12 }, () => 0);
  for (const d of contados) mensual[Number(d.fecha.slice(5, 7)) - 1] = r2(mensual[Number(d.fecha.slice(5, 7)) - 1] + d.monto);
  // Cuánto se puede seguir recibiendo por mes hasta el 31/12 sin pasar el límite.
  const finAnio = `${cfg.anio}-12-31`;
  const dias = hoy && esFecha(hoy) ? Math.max(0, diasEntre(hoy, finAnio) + 1) : 0;
  const mesesQueQuedan = hoy && hoy.slice(0, 4) < String(cfg.anio) ? 12 : dias / 30.4375;
  const restante = r2(limite - acumulado);
  return {
    recibido, enCamino: camino, declarado, esperado, acumulado, proyeccion, limite, tope,
    restante, restanteTolerancia: r2(tope - acumulado),
    pct: limite > 0 ? acumulado / limite : 0, pctProyeccion: limite > 0 ? proyeccion / limite : 0,
    nivel: nivel(acumulado, limite), nivelProyeccion: nivel(proyeccion, limite),
    mensual, cantidad: contados.length,
    mesesQueQuedan: r2(mesesQueQuedan),
    porMes: restante > 0 && mesesQueQuedan > 0 ? r2(restante / Math.max(mesesQueQuedan, 1)) : 0,   // con menos de un mes, todo lo que queda
  };
}

/** Una línea para el registro de cambios: sólo lo que cambió, sin nombres de personas ajenas. */
export function describirCambio(antes, despues) {
  const t = (c, tipo) => r2(c.estimados.filter((e) => e.tipo === tipo).reduce((s, e) => s + e.monto, 0));
  const f = (n) => 'R$ ' + r2(n).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const partes = [];
  if (t(antes, 'declarado') !== t(despues, 'declarado')) partes.push(`declarado ${f(t(antes, 'declarado'))} → ${f(t(despues, 'declarado'))}`);
  if (t(antes, 'esperado') !== t(despues, 'esperado')) partes.push(`esperado de Airbnb ${f(t(antes, 'esperado'))} → ${f(t(despues, 'esperado'))}`);
  if (antes.limite !== despues.limite) partes.push(`límite ${f(antes.limite)} → ${f(despues.limite)}`);
  if (antes.contarDesde !== despues.contarDesde) partes.push(`cuenta desde ${antes.contarDesde} → ${despues.contarDesde}`);
  if (!partes.length && JSON.stringify(antes.estimados) !== JSON.stringify(despues.estimados)) partes.push('cambió el detalle de los estimados');
  return partes.join(' · ');
}

// ── Traer los pagos de Airbnb que ya están en el archivo de informes ─
const MESES = { ene: 1, jan: 1, feb: 2, fev: 2, mar: 3, abr: 4, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, ago: 8, aug: 8, sep: 9, set: 9, sept: 9, oct: 10, out: 10, nov: 11, dic: 12, dec: 12, dez: 12 };
/** «Enviado · llegada estimada 4-dic» + la fecha del pago → '2026-12-04' (o null). Si el mes cae antes, es del año siguiente. */
export function llegadaEstimada(estado, fechaPago) {
  const m = /llegada estimada\s+(\d{1,2})\s*[-\s/]\s*([a-zA-Záéíóú]{3,5})/i.exec(String(estado || ''));
  if (!m || !esFecha(fechaPago)) return null;
  const mes = MESES[m[2].slice(0, 3).toLowerCase()] ?? MESES[m[2].toLowerCase()];
  if (!mes) return null;
  let anio = Number(fechaPago.slice(0, 4));
  let f = `${anio}-${pad(mes)}-${pad(Number(m[1]))}`;
  if (esFecha(f) && f < fechaPago) { anio += 1; f = `${anio}-${pad(mes)}-${pad(Number(m[1]))}`; }
  return esFecha(f) ? f : null;
}
/**
 * De `informes_airbnb[].pagos` (la captura de pagos) saca los depósitos que faltan, desde `cfg.contarDesde`.
 * «Enviado · llegada estimada…» queda como `esperado` (en camino) con esa fecha; sin llegada, si el pago tiene más de 7 días, recibido.
 * Sin repetir: el id sale de la fecha y el monto, y se mira también el `ref`.
 */
export function pagosNuevos(informes, cfg, existentes, hoy) {
  const out = [];
  // Lo que se registró en Impuestos (ref 'liq:…') es el mismo pago aunque la fecha difiera unos días: no se trae dos veces.
  const enImpuestos = (fecha, monto) => (existentes || []).some((e) => String(e.ref || '').startsWith('liq:') && e.monto === monto && Math.abs(diasEntre(e.fecha, fecha)) <= 10);
  const ya = (id, ref) => (existentes || []).some((e) => e.id === id || (ref && e.ref === ref)) || out.some((o) => o.id === id);
  for (const inf of informes || []) for (const p of (inf && inf.pagos) || []) {
    const monto = r2(num(p && p.monto, 0));
    if (!p || !esFecha(p.fecha) || !(monto > 0)) continue;
    const llegada = llegadaEstimada(p.estado, p.fecha);
    const fecha = llegada || p.fecha;
    if (fecha < cfg.contarDesde || fecha.slice(0, 4) !== String(cfg.anio)) continue;
    const id = `ab-${p.fecha}-${Math.round(monto * 100)}`;
    const ref = `airbnb:${inf.id}:${p.fecha}:${monto.toFixed(2)}`;
    if (ya(id, ref) || enImpuestos(fecha, monto)) continue;
    const llego = !llegada && hoy && diasEntre(p.fecha, hoy) > 7;
    out.push({ id, fecha, monto, estado: llegada || !llego ? 'esperado' : 'recibido', origen: 'airbnb', ref,
      nota: `Pago de Airbnb del ${p.fecha.split('-').reverse().join('/')}${llegada ? ' (llegada estimada)' : ''}` });
  }
  return out;
}

/**
 * El depósito del MEI de un pago registrado en Impuestos (fiscal.html). Si ese pago ya estaba cargado (de Airbnb, el mismo monto, a no
 * más de 10 días y sin otro pago atado) devuelve `existente`, para marcarlo recibido en vez de contarlo dos veces.
 */
export function depositoDeCobro({ fecha, monto, liqId }, existentes) {
  const m = r2(monto);
  const existente = (existentes || []).find((e) => e && e.origen === 'airbnb' && e.monto === m && !String(e.ref || '').startsWith('liq:')
    && Math.abs(diasEntre(e.fecha, fecha)) <= 10) || null;
  return { existente, nuevo: { id: 'liq-' + liqId, fecha, monto: m, estado: 'recibido', origen: 'airbnb', nota: 'Registrado en Impuestos', ref: 'liq:' + liqId } };
}
