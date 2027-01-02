// Une lo publicado en la tienda con el inventario privado. El guardado está en inventarioNube.js.
import { PREVENTAS } from './cartas.js';

// Peso sugerido para el envío (kg) al publicar.
export const PESOS_ENVIO = { 'Caja sellada': 0.6, Sobre: 0.03, 'Mazo o kit': 0.3, 'Carta suelta': 0.01, Accesorio: 0.5, Otro: 0.5 };

const OTROS = 'Otros';
const numero = (n) => (n == null ? null : Number(n));

// Cada producto: { clave, tipo, id, nombre, detalle, imagen, cantidad, precio, costo, contado, torneo, muro }
// tipo: 'carta' y 'accesorio' están en la tienda; 'propio', sin publicar; 'premio' y 'muro', solo en torneo o en el prize wall;
// 'preventa' está en la tienda pero no ha llegado, así que no se cuenta.
// torneo y muro: { id, nombre, cantidad, precio, unidades, fijo }, o null. El precio del muro va en CC Coins.
export function unirInventario(cartas, accesorios, privados, juegos, { premios = [], vinculos = [], articulos = [], vinculosMuro = [] } = {}) {
  const deCarta = new Map(privados.filter((p) => p.carta_id).map((p) => [p.carta_id, p]));
  const deAccesorio = new Map(privados.filter((p) => p.accesorio_id).map((p) => [p.accesorio_id, p]));
  const unir = (lista, uniones, columna) => {
    const porId = new Map(lista.map((x) => [x.id, x]));
    return new Map(uniones.filter((v) => porId.has(v[columna])).map((v) => [v.inventario_id, { ...porId.get(v[columna]), unidades: v.unidades, fijo: v.fijo ?? 0 }]));
  };
  const torneos = unir(premios, vinculos, 'premio_id');
  const muros = unir(articulos, vinculosMuro, 'item_id');
  const partes = (privado) => ({ torneo: torneos.get(privado?.id) ?? null, muro: muros.get(privado?.id) ?? null });
  const sueltos = (tipo, lista, unidos) => {
    const usados = new Set([...unidos.values()].map((x) => x.id));
    return lista.filter((x) => !usados.has(x.id)).map((x) => ({ ...x, clave: `${tipo}-${x.id}`, tipo, cantidadVista: x.cantidad, costo: x.costo ?? null, contado: true, torneo: null, muro: null }));
  };
  const nombreJuego = new Map(juegos.map((j) => [Number(j.id), j.nombre]));

  const publicado = (tipo, x, privado, detalle, grupo) => ({
    clave: `${tipo}-${x.id}`, tipo, id: x.id, nombre: x.nombre || 'Sin nombre', detalle, grupo, imagen: x.imagen,
    cantidad: numero(x.stock) ?? 0, cantidadVista: numero(x.stock), precio: numero(x.precio),
    costo: numero(privado?.costo), contado: Boolean(privado?.contado_en), ...partes(privado),
  });

  return [
    ...privados.filter((p) => p.nombre).map((p) => ({
      clave: `propio-${p.id}`, tipo: 'propio', id: p.id, nombre: p.nombre, detalle: p.categoria || 'Otro', grupo: 'Sin publicar', imagen: p.imagen,
      cantidad: p.cantidad, cantidadVista: p.cantidad, precio: numero(p.precio), costo: numero(p.costo), contado: true, ...partes(p),
    })),
    ...cartas.filter((c) => Number(c.juego_id) === PREVENTAS).map((c) => ({
      ...publicado('preventa', c, null, [c.expansion, c.condicion].filter(Boolean).join(', '), c.expansion || OTROS), contado: true, juego: c.expansion, entrega: c.condicion,
    })),
    ...cartas.filter((c) => Number(c.juego_id) !== PREVENTAS).map((c) => publicado('carta', c, deCarta.get(c.id), [nombreJuego.get(Number(c.juego_id)), c.expansion].filter(Boolean).join(', '), nombreJuego.get(Number(c.juego_id)) ?? OTROS)),
    ...accesorios.map((a) => publicado('accesorio', a, deAccesorio.get(a.id), ['Accesorio', a.color].filter(Boolean).join(', '), /playmat|tapete/i.test(a.nombre) ? 'Playmats' : 'Accesorios')),
    ...sueltos('premio', premios, torneos),
    ...sueltos('muro', articulos, muros),
  ].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

// Lo apartado de una caja son sobres sueltos: "20 sobres". Lo demás se cuenta igual que el producto: "2".
export const contarParte = ({ cantidad, unidades }) => (unidades > 1 ? `${cantidad} ${cantidad === 1 ? 'sobre' : 'sobres'}` : `${cantidad}`);

export const faltanTorneo = (p) => Math.max(0, (p.torneo?.fijo ?? 0) - (p.torneo?.cantidad ?? 0));

// Lo que tienes en la mano para vender: no cuenta lo que solo está en torneo o en el prize wall, ni las preventas.
export const seVende = (p) => !['premio', 'muro', 'preventa'].includes(p.tipo);

// "Preventa caja sellada OP18" pasa a ser "Caja sellada OP18".
export function nombreSinPreventa(nombre) {
  const limpio = nombre.replace(/^preventa\s+(de\s+)?/i, '');
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

const apartado = (p) => (p.torneo?.cantidad ?? 0) + (p.muro?.cantidad ?? 0);

export const LUGARES = {
  todos: { texto: 'Todo', pasa: () => true },
  venta: { texto: 'Venta', pasa: seVende },
  preventas: { texto: 'Preventas', pasa: (p) => p.tipo === 'preventa' },
  torneo: { texto: 'Torneo', pasa: (p) => p.tipo === 'premio' || Boolean(p.torneo) },
  muro: { texto: 'Prize wall', pasa: (p) => p.tipo === 'muro' || Boolean(p.muro) },
};

// Los premios gratis, como los kits, tienen precio 0 y no necesitan costo.
export const llevaCosto = (p) => seVende(p) || p.tipo === 'premio';
const faltaCosto = (p) => p.costo == null && p.cantidad + apartado(p) > 0 && (seVende(p) || (p.tipo === 'premio' && p.precio > 0));

export const PENDIENTES = {
  contar: { texto: 'Por contar', pasa: (p) => !p.contado },
  costo: { texto: 'Sin costo', pasa: faltaCosto },
  propios: { texto: 'Sin publicar', pasa: (p) => p.tipo === 'propio' },
  faltan: { texto: 'Falta para torneo', pasa: (p) => faltanTorneo(p) > 0 },
  agotados: { texto: 'Agotados', pasa: (p) => p.cantidad === 0 },
};

const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filtrarInventario(productos, { lugar = 'todos', pendiente = '', texto = '' }) {
  const palabras = plano(texto).split(/\s+/).filter(Boolean);
  return productos.filter((p) => {
    const donde = plano(`${p.nombre} ${p.detalle}`);
    return LUGARES[lugar].pasa(p) && (!pendiente || PENDIENTES[pendiente].pasa(p)) && palabras.every((t) => donde.includes(t));
  });
}

// Por juego, primero los que más productos tienen; lo que no es de un juego va al final. Los agotados cierran cada grupo.
const AL_FINAL = ['Playmats', 'Accesorios', OTROS, 'Prize wall', 'Sin publicar'];
export function agruparInventario(productos) {
  const grupos = new Map();
  for (const p of productos) {
    const grupo = p.grupo ?? OTROS;
    if (!grupos.has(grupo)) grupos.set(grupo, []);
    grupos.get(grupo).push(p);
  }
  const hay = (p) => p.cantidad + apartado(p) > 0;
  return [...grupos]
    .map(([nombre, lista]) => ({ nombre, productos: [...lista.filter(hay), ...lista.filter((p) => !hay(p))] }))
    .sort((a, b) => AL_FINAL.indexOf(a.nombre) - AL_FINAL.indexOf(b.nombre) || b.productos.length - a.productos.length);
}

// El producto de la lista con el mismo nombre, si hay uno.
export const conMismoNombre = (producto, lista) => lista.find((x) => plano(x.nombre).trim() === plano(producto.nombre).trim()) ?? null;

// El costo incluye lo apartado: 24 sobres de una caja de 24 cuestan una caja. Lo que solo está en torneo no suma.
export function resumirInventario(productos) {
  const sumar = (valor) => productos.reduce((s, p) => s + valor(p), 0);
  const cerradas = (parte) => (parte ? parte.cantidad / parte.unidades : 0);
  return {
    unidades: sumar((p) => (seVende(p) ? p.cantidad : 0)),
    preventas: sumar((p) => (p.tipo === 'preventa' ? p.cantidad : 0)),
    torneo: sumar((p) => (p.tipo === 'premio' ? p.cantidad : p.torneo?.cantidad ?? 0)),
    muro: sumar((p) => (p.tipo === 'muro' ? p.cantidad : p.muro?.cantidad ?? 0)),
    invertido: Math.round(sumar((p) => (seVende(p) ? (p.cantidad + cerradas(p.torneo) + cerradas(p.muro)) * (p.costo ?? 0) : 0))),
    venta: sumar((p) => (seVende(p) ? p.cantidad * (p.precio ?? 0) : 0)),
  };
}
