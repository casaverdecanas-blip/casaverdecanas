// Seguimiento de consultas (seguimiento-1, 21-dic-2026). Sin red ni Firebase: lo usa el panel y lo prueba
// `node netlify/pruebas/seguimiento.mjs`. La copia que corre el agente en `datos` hace la MISMA cuenta
// (leer un chat de WhatsApp pegado y ordenarlo): si cambia una, cambia la otra.
// Nada de DNI ni documentos: sólo nombre, teléfono, lo que preguntó y lo que se contestó.

export const ESTADOS = {
  nueva: 'Nueva', en_conversacion: 'En conversación', presupuesto: 'Presupuesto enviado',
  esperando: 'Esperando respuesta', reservo: 'Reservó', no_continuo: 'No siguió', perdida: 'Perdida',
};
export const ABIERTAS = ['nueva', 'en_conversacion', 'presupuesto', 'esperando'];
export const CANALES = { whatsapp: 'WhatsApp', parairnos: 'Parairnos', sitio: 'Sitio', airbnb: 'Airbnb', facebook: 'Facebook', instagram: 'Instagram', otro: 'Otro' };

export const soloDigitos = (t) => String(t ?? '').replace(/\D/g, '');
const p2 = (n) => String(n).padStart(2, '0');

/** Un hash corto y estable (no criptográfico): sirve de id para que pegar el mismo chat dos veces no duplique. */
export function hashCorto(s) {
  let h1 = 0xdeadbeef ^ 0, h2 = 0x41c6ce57 ^ 0;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// [17/12, 23:58] Autor: texto           (iPhone sin año, como llega de copiar los cuadros)
// [17/12/2026, 23:58:10] Autor: texto   (iPhone exportado)
// 17/12/2026 23:58 - Autor: texto       (Android)
const CAB = /^\[?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?,?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]\.?\s?m\.?)?\]?\s*(?:-\s*)?([^:]{1,60}?):\s?(.*)$/i;

/** Lee un chat pegado. `hoy` (AAAA-MM-DD) ordena el año cuando el chat no lo trae: una fecha del futuro es del año anterior. */
export function leerChat(texto, { hoy } = {}) {
  const ref = hoy || new Date().toISOString().slice(0, 10);
  const anioRef = +ref.slice(0, 4);
  const msgs = [];
  let ultimo = null;
  for (const linea of String(texto ?? '').replace(/\r/g, '').replace(/[\u200e\u200f\u202f]/g, ' ').split('\n')) {
    const m = CAB.exec(linea.trim());
    if (m) {
      let [, d, mo, a, hh, mi, ampm, autor, cuerpo] = m;
      let anio = a ? +a : anioRef; if (a && a.length === 2) anio += 2000;
      let hora = +hh;
      if (ampm) { const pm = /p/i.test(ampm); if (pm && hora < 12) hora += 12; if (!pm && hora === 12) hora = 0; }
      let iso = `${anio}-${p2(mo)}-${p2(d)}`;
      if (!a && iso > ref) iso = `${anioRef - 1}-${p2(mo)}-${p2(d)}`;
      if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) { if (ultimo) ultimo.texto += '\n' + linea; continue; }
      ultimo = { cuando: `${iso} ${p2(hora)}:${mi}`, autor: autor.trim(), texto: cuerpo };
      msgs.push(ultimo);
    } else if (ultimo && linea.trim() !== '') ultimo.texto += '\n' + linea.trim();
  }
  for (const x of msgs) x.texto = x.texto.trim();
  return msgs.filter((x) => x.texto && !/^(los mensajes y las llamadas|mensajes y llamadas|se cre[oó] el grupo)/i.test(x.texto));
}

/** ¿Es la casa? Por defecto «Casa Verde», «Canasvieiras» o el nombre que se le indique. */
export const esDeLaCasa = (autor, nombresCasa = []) =>
  /casa\s*verde|canasvieiras|florencia|flor\b/i.test(autor) || nombresCasa.some((n) => n && autor.toLowerCase().includes(n.toLowerCase()));

/** Ordena y marca de quién es cada mensaje; saca quién es el contacto (nombre o teléfono). */
export function ordenarChat(msgs, { nombresCasa = [] } = {}) {
  const por = new Map(); // autor → cuenta, para el contacto
  const salida = msgs.map((m, i) => {
    const de = esDeLaCasa(m.autor, nombresCasa) ? 'casa' : 'cliente';
    if (de === 'cliente') por.set(m.autor, (por.get(m.autor) || 0) + 1);
    return { ...m, de, i };
  });
  salida.sort((a, b) => (a.cuando < b.cuando ? -1 : a.cuando > b.cuando ? 1 : a.i - b.i));
  const autor = [...por.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  const esTel = /^\+?[\d\s().-]{7,}$/.test(autor);
  return {
    mensajes: salida.map(({ i, ...r }, n) => ({ ...r, id: hashCorto(r.cuando + '|' + r.de + '|' + r.texto) + '-' + n })),
    contacto: { nombre: esTel ? '' : autor, telefono: esTel ? soloDigitos(autor) : '' },
  };
}

/** Los mismos mensajes pegados dos veces dan el MISMO id (sin el número de orden): así no se duplican. */
export const idMensaje = (m, consultaId) => consultaId + '_' + hashCorto(m.cuando + '|' + m.de + '|' + m.texto);

const fechaDe = (d, m, a, ref) => {
  let anio = a ? (+a < 100 ? 2000 + +a : +a) : +ref.slice(0, 4);
  let iso = `${anio}-${p2(m)}-${p2(d)}`;
  if (!a && iso < ref) iso = `${anio + 1}-${p2(m)}-${p2(d)}`;
  return iso;
};
const MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
/** Lo que se puede sacar de lo que escribió la persona (fechas «17/01/2027» o «6 de febrero», personas, nombre).
 *  Es una SUGERENCIA: quien carga la confirma. */
export function extraerInteres(msgs, { hoy } = {}) {
  const ref = hoy || new Date().toISOString().slice(0, 10);
  const del = msgs.filter((m) => m.de === 'cliente').map((m) => m.texto).join('\n');
  const out = {};
  const f = [];
  for (const x of del.matchAll(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?|(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?/gi)) {
    f.push(x[1] ? { i: x.index, v: fechaDe(x[1], x[2], x[3], ref) } : { i: x.index, v: fechaDe(x[4], MESES[x[5].toLowerCase()], x[6], ref) });
  }
  const val = f.map((x) => x.v).filter((v) => /^\d{4}-\d\d-\d\d$/.test(v));
  if (val.length >= 2 && val[0] < val[1]) { out.desde = val[0]; out.hasta = val[1]; }
  const p = /(?:somos|seremos|para)\s+(\d{1,2})\b(?!\/)|(\d{1,2})\s+personas/i.exec(del);
  const n = p ? +(p[1] || p[2]) : /\b(una persona sola|persona sola|estoy solo|estoy sola|voy solo|voy sola|viajo solo|viajo sola)\b/i.test(del) ? 1 : 0;
  if (n >= 1 && n <= 30) out.personas = n;
  if (/parairnos/i.test(del)) out.canal = 'parairnos';
  const q = /(?:te habla|le habla|habla|soy|mi nombre es|me llamo)\s+([A-ZÁÉÍÓÚÑ][\p{L}]{2,20})(?:\s+([A-ZÁÉÍÓÚÑ][\p{L}]{2,20}))?/u.exec(del);
  if (q) out.nombre = q[1];
  return out;
}

/** ¿Hay que seguirla hoy? Sí si vencía su fecha de seguimiento, o si espera hace más de `dias` sin que nadie escriba. */
export function paraSeguir(c, hoy, dias = 3) {
  if (!ABIERTAS.includes(c.estado || 'nueva')) return false;
  if (c.proximoSeguimiento) return c.proximoSeguimiento <= hoy;
  const ult = (c.ultimoMensaje || '').slice(0, 10);
  if (!ult) return false;
  return (Date.parse(hoy) - Date.parse(ult)) / 86400000 >= dias;
}

/** Fecha sugerida del próximo seguimiento: una semana antes de llegar, o mañana si es pronto; nunca en el pasado. */
export function seguimientoSugerido(c, hoy) {
  const suma = (iso, n) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);
  const manana = suma(hoy, 1);
  const d = c.interes?.desde;
  if (d && d > hoy) { const s = suma(d, -7); return s > hoy ? s : manana; }
  return suma(hoy, 3);
}

export const mensajeSeguimiento = (c, lang = 'es') => {
  const n = (c.nombre || '').split(' ')[0];
  const f = c.interes?.desde && c.interes?.hasta ? c.interes.desde.split('-').reverse().join('/') + ' al ' + c.interes.hasta.split('-').reverse().join('/') : '';
  if (lang === 'pt') return `Olá${n ? ' ' + n : ''}, tudo bem? Queria saber se vocês conseguiram avaliar${f ? ' as datas de ' + f : ''} e se ainda têm interesse em se hospedar conosco. Me avisem!`;
  return `Hola${n ? ' ' + n : ''}, cómo estás? Quería saber si han podido evaluar${f ? ' las fechas del ' + f : ''} y si siguen con interés en alojarse con nosotros. Me avisan!`;
};

/** Las del archivo de partida, para cargarlas de una vez en el editor (sin precios). */
export const RESPUESTAS_DE_PARTIDA = [
  { atajo: 'llegada', grupo: 'Llegada y pago', texto: 'Dale, cuando tengan una hora estimada de llegada me avisan así los esperamos. El check-in es desde las 14 h y el check-out hasta las 10 h; si llegan antes o salen más tarde me dicen y me fijo si se puede.' },
  { atajo: 'comopagar', grupo: 'Llegada y pago', texto: 'Para reservar pedimos una seña del 30 % de la estadía por Pix o transferencia, y el resto lo pagan aquí al llegar. Cuando se acredita les mando el comprobante y queda confirmada la reserva.' },
  { atajo: 'confianza', grupo: 'Llegada y pago', texto: 'Te entiendo, es normal querer estar seguro. Podés ver nuestro sitio, las fotos y las opiniones de huéspedes en https://casaverdecanas.com.br y si querés te mando una foto del frente y la ubicación en el mapa. Evalúen con calma y me avisan.' },
  { atajo: 'datos', grupo: 'Llegada y pago', texto: 'Para dejar la reserva anotada me pasan por favor: nombre completo, un teléfono de contacto, cuántas personas son y la hora aproximada de llegada. Gracias!' },
  { atajo: 'pagos', grupo: 'Llegada y pago', texto: 'Pedimos una seña de reserva del 30 % de la estadía, si les fuere posible. El resto lo pagan aquí cuando llegan. Si puede ser por Pix, mejor.' },
  { atajo: 'seguimiento', grupo: 'Seguimiento', texto: 'Hola, cómo estás? Quería saber si han podido evaluar y si tienen interés en alojarse con nosotros.' },
];

/** Para pegar en una hoja o abrir en un editor: una respuesta por bloque. */
export const comoTexto = (lista) => lista.map((r) => '/' + r.atajo + '\n' + r.texto).join('\n\n');
