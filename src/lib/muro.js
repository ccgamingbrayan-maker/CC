// Secciones del prize wall: primero los sobres, luego las cartas por colección (la del premio más caro arriba) y al final los accesorios.
const SOBRES = 'Sobres';
const CARTAS = 'Otras cartas';
const ACCESORIOS = 'Accesorios';
export const AGOTADOS = 'Agotados';
const ORDEN = { [SOBRES]: -1, [CARTAS]: 1, [ACCESORIOS]: 2, [AGOTADOS]: 3 };

export function seccionMuro({ coleccion, categoria, stock }) {
  if (stock <= 0) return AGOTADOS;
  if (coleccion) return coleccion;
  if (categoria === SOBRES) return SOBRES;
  return /^cartas/i.test(categoria || '') ? CARTAS : ACCESORIOS;
}

// de(x) saca el artículo del prize wall de cada elemento de la lista. Dentro de cada sección, del más caro al más barato.
export function agruparMuro(lista, de = (x) => x) {
  const secciones = new Map();
  for (const x of lista) {
    const nombre = seccionMuro(de(x));
    if (!secciones.has(nombre)) secciones.set(nombre, []);
    secciones.get(nombre).push(x);
  }
  const coins = (x) => de(x).costoCcCoins;
  return [...secciones]
    .map(([nombre, productos]) => ({ nombre, productos: productos.sort((a, b) => coins(b) - coins(a) || de(a).nombre.localeCompare(de(b).nombre, 'es')) }))
    .sort((a, b) => (ORDEN[a.nombre] ?? 0) - (ORDEN[b.nombre] ?? 0) || coins(b.productos[0]) - coins(a.productos[0]) || a.nombre.localeCompare(b.nombre, 'es'));
}
