// Convierte las palabras leídas en una captura de posiciones en jugadores del torneo.
// Los ya registrados se reconocen aunque la lectura falle en alguna letra o número.

const PARECIDAS = { O: '0', o: '0', Q: '0', D: '0', l: '1', I: '1', i: '1', '|': '1', Z: '2', S: '5', s: '5', B: '8' };
const comoDigitos = (t) => t.replace(/[OoQDlIi|ZSsB]/g, (c) => PARECIDAS[c]);
const simple = (t) => String(t || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '');

function distancia(a, b) {
  let fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j += 1) {
      nueva[j] = Math.min(nueva[j - 1] + 1, fila[j] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    fila = nueva;
  }
  return fila[b.length];
}

// Solo acepta un parecido claro: si dos jugadores se parecen igual, prefiere no adivinar.
function masParecido(conocidos, texto, campo, limpiar, tolerancia) {
  const buscado = limpiar(texto);
  if (buscado.length < 3) return null;
  const orden = conocidos.filter((j) => limpiar(j[campo]).length > 2)
    .map((j) => ({ j, d: distancia(buscado, limpiar(j[campo])), max: tolerancia(limpiar(j[campo]).length) }))
    .sort((a, b) => a.d - b.d);
  if (!orden[0] || orden[0].d > orden[0].max || orden[1]?.d === orden[0].d) return null;
  return orden[0].j;
}

export function buscarConocido(conocidos, { bandaiId, nickname }) {
  const porId = bandaiId && (conocidos.find((j) => j.bandaiId === bandaiId)
    || masParecido(conocidos.filter((j) => j.bandaiId), bandaiId, 'bandaiId', String, () => 1));
  return porId || masParecido(conocidos, nickname, 'nickname', simple, (largo) => Math.floor(largo / 4)) || null;
}

export const esId = (t) => (t.match(/\d/g) || []).length >= 6 && /^\d{8,12}$/.test(comoDigitos(t));
const centro = (p) => (p.y0 + p.y1) / 2;

// palabras: [{ texto, x0, x1, y0, y1 }]. Junta las de un mismo jugador: las que están a la misma altura
// o, si cada jugador ocupa varios renglones (celular), las de su tarjeta.
export function agruparPalabras(palabras) {
  const filas = [];
  for (const p of [...palabras].sort((a, b) => centro(a) - centro(b))) {
    const fila = filas.at(-1);
    if (fila && Math.abs(centro(p) - fila.centro) < Math.max(fila.alto, p.y1 - p.y0) * 0.5) {
      fila.palabras.push(p);
      fila.centro = fila.palabras.reduce((n, x) => n + centro(x), 0) / fila.palabras.length;
      fila.alto = Math.max(fila.alto, p.y1 - p.y0);
    } else filas.push({ palabras: [p], centro: centro(p), alto: p.y1 - p.y0 });
  }

  // La distancia entre números de Bandai dice cuánto mide cada tarjeta.
  const ids = palabras.filter((p) => esId(p.texto)).map(centro).sort((a, b) => a - b);
  const saltos = ids.slice(1).map((y, i) => y - ids[i]).sort((a, b) => a - b);
  const tarjeta = saltos[Math.floor(saltos.length / 2)] || 0;
  const grupos = [];
  for (const fila of filas) {
    const grupo = grupos.at(-1);
    if (grupo && fila.centro - grupo.ultimo < tarjeta * 0.4) {
      grupo.palabras.push(...fila.palabras);
      grupo.ultimo = fila.centro;
    } else grupos.push({ palabras: [...fila.palabras], ultimo: fila.centro });
  }
  return grupos.map((g) => g.palabras.sort((a, b) => a.x0 - b.x0));
}

// Nadie pasa de 15 victorias en un torneo de tienda: un número mayor es otra cosa (un OMW sin su %).
const MAX_PUNTOS = 45;
const esPunto = (t) => RECORD.test(t) || (/^\d{1,2}$/.test(t) && Number(t) <= MAX_PUNTOS);

// Deja en cada jugador solo los puntos que están en la columna de puntos, y dice dónde releer los que faltan.
export function ubicarPuntos(grupos, ancho, alto) {
  const datos = grupos.filter((g) => g.some((p) => esId(p.texto))).map((g) => {
    const id = g.find((p) => esId(p.texto));
    const letra = id.y1 - id.y0;
    const finNombre = Math.max(id.x1, ...g.filter((p) => /\p{L}{2,}/u.test(p.texto)).map((p) => p.x1));
    // Un número pegado al nombre es parte del nombre ("Jugador 7").
    return { g, letra, finNombre, numeros: g.filter((p) => /^[\d(]/.test(p.texto) && p.x0 > finNombre + letra) };
  });
  const medio = (p) => (p.x0 + p.x1) / 2;
  const columna = Math.min(...datos.flatMap((d) => d.numeros).filter((p) => esPunto(p.texto)).map(medio));
  return datos.flatMap(({ g, letra, finNombre, numeros }) => {
    // Si no se leyeron los puntos de nadie, están en algún lado entre el nombre y el siguiente número.
    const desde = finNombre + letra;
    const hasta = Math.min(ancho, ...numeros.map((p) => p.x0 - letra / 2));
    const x = Number.isFinite(columna) ? columna : (desde + hasta) / 2;
    const cerca = Number.isFinite(columna) ? letra * 2 : (hasta - desde) / 2;
    if (cerca < letra / 2) return [];
    for (const p of numeros) if (Math.abs(medio(p) - x) > cerca && esEntero(p.texto)) p.texto += '%';
    const leido = numeros.find((p) => Math.abs(medio(p) - x) <= cerca);
    if (leido && esPunto(leido.texto)) return [];
    if (leido) g.splice(g.indexOf(leido), 1);
    const y = (Math.min(...g.map((p) => p.y0)) + Math.max(...g.map((p) => p.y1))) / 2;
    const left = Math.round(Math.max(0, x - cerca));
    const top = Math.round(Math.max(0, y - letra * 1.1));
    return [{
      zona: { left, top, width: Math.round(Math.min(ancho - left, cerca * 2)), height: Math.round(Math.min(alto - top, letra * 2.2)) },
      poner: (texto) => {
        g.push({ texto, x0: x, x1: x + 1, y0: y, y1: y });
        g.sort((a, c) => a.x0 - c.x0);
      },
    }];
  });
}

const RECORD = /^\(?(\d{1,2})[-–](\d{1,2})(?:[-–](\d{1,2}))?\)?$/;
const esPorcentaje = (t) => /%|^\d*[.,]\d+$/.test(t);
const esEntero = (t) => /^\d{1,3}$/.test(t);

function leerFila(textos) {
  const r = { puesto: null, bandaiId: '', nickname: '', puntos: null, omw: '' };
  const t = textos.map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
  const primero = t[0]?.match(/^[#(]?(\d{1,3})(?:[.°º)]|st|nd|rd|th|er|do|to)?$/i);
  if (primero && t.length > 1) {
    r.puesto = Number(primero[1]);
    t.shift();
  }
  const id = t.findIndex(esId);
  if (id >= 0) r.bandaiId = comoDigitos(t.splice(id, 1)[0]);

  // Desde el final: porcentajes, récord y puntos. Lo que queda es el nombre.
  const cola = [];
  while (t.length > (r.bandaiId ? 0 : 1) && (esPorcentaje(t.at(-1)) || RECORD.test(t.at(-1)) || esEntero(t.at(-1)) || /^(pts?|puntos|points)\.?$/i.test(t.at(-1)))) {
    cola.unshift(t.pop());
  }
  const record = cola.map((x) => x.match(RECORD)).find(Boolean);
  // "Jugador 77 9 48%": los puntos son el último número antes de los porcentajes; el 77 es parte del nombre.
  const corte = cola.findIndex(esPorcentaje);
  const enteros = (corte > 0 ? cola.slice(0, corte) : cola).filter(esEntero);
  const entero = enteros.pop();
  if (!record && enteros.length > 0) t.push(...enteros);
  if (record) r.puntos = Number(record[1]) * 3 + Number(record[3] || 0);
  else if (entero !== undefined) r.puntos = Number(entero);
  r.omw = cola.find(esPorcentaje) || '';
  r.nickname = t.join(' ');
  return r;
}

export function leerPosiciones(filas, conocidos = []) {
  const leidos = [];
  for (const textos of filas) {
    const f = leerFila(textos);
    const conocido = buscarConocido(conocidos, f);
    const previo = leidos.at(-1);
    // En el celular cada jugador ocupa dos renglones: nombre arriba y número de Bandai abajo, o al revés.
    if (previo && f.puesto === null && ((f.bandaiId && !previo.bandaiId) || (f.nickname && !previo.nickname && previo.bandaiId))) {
      if (!previo.nickname) previo.nickname = f.nickname;
      if (!previo.bandaiId) previo.bandaiId = f.bandaiId;
      previo.puntos ??= f.puntos;
      previo.omw ||= f.omw;
      previo.conocido = conocido || previo.conocido;
      continue;
    }
    if (!f.bandaiId && !conocido && !(f.puesto !== null && f.puntos !== null && f.nickname)) continue;
    leidos.push({ ...f, conocido });
  }

  // El mismo jugador puede salir en dos capturas seguidas.
  const vistos = new Set();
  const unicos = leidos.filter((f) => {
    const clave = f.conocido ? simple(f.conocido.nickname) : simple(f.nickname) || f.bandaiId;
    if (!clave || vistos.has(clave)) return false;
    return vistos.add(clave);
  });

  // Las posiciones van de más a menos puntos: lo que no cuadra se deduce de los vecinos o se marca para revisar.
  const puntos = unicos.map((f) => (f.puntos !== null && f.puntos <= MAX_PUNTOS ? f.puntos : null));
  const dudosos = puntos.map((p, n) => {
    const antes = puntos.slice(0, n).findLast((x) => x !== null);
    const despues = puntos.slice(n + 1).find((x) => x !== null);
    if (p === null && antes !== undefined && antes === despues) {
      puntos[n] = antes;
      return false;
    }
    return p === null || p > (antes ?? MAX_PUNTOS) || p < (despues ?? 0);
  });

  let anterior = null;
  return unicos.map((f, i) => {
    const esperado = anterior === null ? (unicos[i + 1]?.puesto > 1 && f.puesto === null ? unicos[i + 1].puesto - 1 : 1) : anterior + 1;
    // Un puesto mal leído se corrige con el de los vecinos.
    const malLeido = f.puesto === null || (anterior !== null && f.puesto <= anterior)
      || (f.puesto !== esperado && unicos[i + 1]?.puesto === esperado + 1);
    const puesto = malLeido ? esperado : f.puesto;
    anterior = puesto;
    return { dudoso: dudosos[i], ...crearFila({
      puesto,
      bandaiId: f.conocido?.bandaiId || f.bandaiId,
      nickname: f.conocido?.nickname || f.nickname,
      puntos: puntos[i] ?? 0,
      omw: f.omw,
    }) };
  });
}

export function crearFila({ puesto, bandaiId, nickname, puntos, omw }) {
  return {
    puesto: String(puesto ?? ''),
    bandaiId: bandaiId || '',
    nombre: nickname || '',
    nickname: nickname || '',
    puntos: Number(puntos) || 0,
    wins: Math.floor((Number(puntos) || 0) / 3),
    omw: omw || '',
  };
}
