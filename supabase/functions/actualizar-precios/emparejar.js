// Busca cada carta de la tienda en las fuentes de precios y devuelve sus versiones con el precio de mercado de TCGplayer.
// Sin dependencias: lo usan la función de Supabase y las pruebas con Node.

const TCGCSV = "https://tcgcsv.com/tcgplayer";
// Juego de la tienda -> categoría de TCGplayer
const CATEGORIAS = { 1: 68, 2: 89 };
const MAGIC = 4;
const POKEMON = 3;

export const normal = (texto) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// "OP14-EB04: The Azure Sea's Seven" -> "the azure sea s seven"
const nombreDeSet = (nombre) => normal(String(nombre).replace(/^[A-Z0-9-]+:\s*/, ""));

// En las DON!! la imagen dice de qué set son (…_PRB-01_img.jpg); el set guardado a veces es otro.
export function codigoDeImagen(imagen) {
  const archivo = String(imagen ?? "").split("/").pop();
  const codigo = archivo.match(/_((?:OP|EB|ST|PRB)-?\d{2}|OP-PR)(?:_img)?\.\w+$/)?.[1];
  return codigo ? codigo.replace("-", "") : null;
}

export function gruposDe(carta, grupos) {
  const set = normal(carta.expansion);
  const codigo = codigoDeImagen(carta.imagen);
  const porCodigo = codigo === "OPPR"
    ? grupos.filter((g) => g.name === "One Piece Promotion Cards")
    : codigo
      ? grupos.filter((g) => g.name.split(":")[0].split("-").includes(codigo) && !/release event/i.test(g.name))
      : [];
  const porSet = set ? grupos.filter((g) => nombreDeSet(g.name) === set) : [];
  return { porCodigo, porSet };
}

const versiones = (productos, precios, grupo, nombre) =>
  productos
    .filter((p) => normal(p.name) === nombre)
    .flatMap((p) =>
      precios
        .filter((x) => x.productId === p.productId && x.marketPrice > 0)
        .map((x) => ({ producto: String(p.productId), nombre: p.name, grupo: grupo.name, version: x.subTypeName, usd: x.marketPrice }))
    );

const usdDe = (texto) => (Number(texto) > 0 ? Number(texto) : null);

async function deScryfall(carta, pedir) {
  const id = carta.imagen?.match(/scryfall\.io\/.*\/([0-9a-f-]{36})\./)?.[1];
  if (!id) return [];
  const c = await pedir(`https://api.scryfall.com/cards/${id}`);
  return [["Normal", c.prices?.usd], ["Foil", c.prices?.usd_foil], ["Etched", c.prices?.usd_etched]]
    .filter(([, usd]) => usdDe(usd))
    .map(([version, usd]) => ({ producto: id, nombre: c.name, grupo: c.set_name, version, usd: usdDe(usd) }));
}

async function dePokemon(carta, pedir) {
  const [, set, numero] = carta.imagen?.match(/images\.pokemontcg\.io\/([^/]+)\/([^/_.]+)/) ?? [];
  if (!set) return [];
  const { data: c } = await pedir(`https://api.pokemontcg.io/v2/cards/${set}-${numero}`);
  return Object.entries(c?.tcgplayer?.prices ?? {})
    .filter(([, p]) => usdDe(p?.market))
    .map(([version, p]) => ({ producto: c.id, nombre: c.name, grupo: c.set?.name ?? "", version, usd: usdDe(p.market) }));
}

// Devuelve [{ carta_id, opciones }]. Si una fuente falla, esas cartas no salen en la lista y conservan su precio.
export async function buscarPrecios(cartas, pedir, avisar = () => {}) {
  const filas = [];
  const guardadas = new Map();
  const una = (url) => {
    if (!guardadas.has(url)) guardadas.set(url, pedir(url).then((r) => r.results));
    return guardadas.get(url);
  };

  for (const carta of cartas) {
    try {
      let opciones = [];
      const categoria = CATEGORIAS[carta.juego_id];
      if (categoria) {
        const { porCodigo, porSet } = gruposDe(carta, await una(`${TCGCSV}/${categoria}/groups`));
        const nombre = normal(carta.nombre);
        for (const lista of [porCodigo, porSet]) {
          for (const g of lista) {
            const productos = await una(`${TCGCSV}/${categoria}/${g.groupId}/products`);
            const precios = await una(`${TCGCSV}/${categoria}/${g.groupId}/prices`);
            opciones.push(...versiones(productos, precios, g, nombre));
          }
          if (opciones.length > 0) break;
        }
      } else if (Number(carta.juego_id) === MAGIC) {
        opciones = await deScryfall(carta, pedir);
      } else if (Number(carta.juego_id) === POKEMON) {
        opciones = await dePokemon(carta, pedir);
      }
      filas.push({ carta_id: carta.id, opciones });
    } catch (error) {
      avisar(`Carta ${carta.id}: ${error.message}`);
    }
  }
  return filas;
}
