const API = "https://www.optcgapi.com/api";

function formatear(card) {
  return {
    id: card.card_image_id ?? card.card_set_id ?? card.card_name ?? null,
    nombre: card.card_name ?? card.name ?? null,
    set: card.set_name ?? card.set ?? null,
    numero: card.card_set_id ?? card.card_number ?? null,
    imagen: card.card_image ?? card.card_image_url ?? null,
    precios: { usd: card.inventory_price != null ? Number(card.inventory_price) : null },
    rarity: card.rarity ?? null,
    color: card.card_color ?? card.color ?? null,
  };
}

// La API responde una carta o una lista. Si falla, esa búsqueda queda vacía.
async function pedir(ruta) {
  try {
    const res = await fetch(`${API}/${ruta}`);
    if (!res.ok) return [];
    return [await res.json()].flat().filter((c) => c?.card_name || c?.card_set_id).map(formatear);
  } catch {
    return [];
  }
}

const porNombre = (seccion, texto) => pedir(`${seccion}/filtered/?card_name=${encodeURIComponent(texto)}`);

function sinRepetir(cartas) {
  const vistas = new Set();
  return cartas.filter((c) => {
    const clave = c.id || c.imagen || `${c.numero}_${c.nombre}`;
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });
}

// Busca en sets, mazos de inicio, promos y, si se pide, cartas DON!!
export async function buscarOnePiece(texto, { don = false } = {}) {
  const secciones = ["sets", "decks", ...(don ? ["don"] : []), "promos"];
  const listas = await Promise.all(secciones.map(async (seccion) =>
    (await porNombre(seccion, texto)).map((c) => ({ ...c, source: seccion === "sets" ? "onepiece" : `onepiece-${seccion}` }))
  ));
  return sinRepetir(listas.flat());
}

// Código exacto (OP05-088) con sus versiones alternativas (_P1 a _P4).
export async function buscarPorCodigoBandai(codigoBandai) {
  const codigo = codigoBandai.trim().toUpperCase();
  const listas = await Promise.all(
    ["", "_P1", "_P2", "_P3", "_P4"].map((version) => pedir(`sets/card/${encodeURIComponent(codigo + version)}/`))
  );
  return sinRepetir(listas.flat());
}
