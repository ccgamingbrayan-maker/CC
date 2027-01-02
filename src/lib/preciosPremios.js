// Precio de mercado de las cartas promo de One Piece, para repartir los divisibles de un torneo.
// La fuente se actualiza una vez al día; se consulta cada vez que se abre el reparto.
const PROMOS_ONE_PIECE = '/tcgcsv/tcgplayer/68/17675/prices';
const DOLAR_COP = 3500;

export async function consultarPreciosPremios() {
  const [res, actualizado] = await Promise.all([
    fetch(PROMOS_ONE_PIECE, { cache: 'no-store' }),
    fetch('/tcgcsv/last-updated.txt', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).catch(() => ''),
  ]);
  if (!res.ok) throw new Error('No se pudieron consultar los precios.');
  const { results } = await res.json();
  const porId = {};
  for (const x of results || []) if (x.marketPrice > 0) porId[x.productId] ??= Math.round(x.marketPrice * DOLAR_COP);
  if (Object.keys(porId).length === 0) throw new Error('La consulta de precios llegó vacía.');
  const fecha = new Date(actualizado.trim());
  return { porId, fecha: Number.isNaN(fecha.getTime()) ? null : fecha };
}

// Las piezas con número de TCGplayer toman el precio consultado; las demás conservan el escrito.
export const conPreciosDeHoy = (producto, porId) => (producto.piezas?.some((x) => porId[x.tcg])
  ? { ...producto, piezas: producto.piezas.map((x) => (porId[x.tcg] ? { ...x, valorCop: porId[x.tcg] } : x)) }
  : producto);
