const imagenesDe = (carta) => carta.image_uris ?? carta.card_faces?.[0]?.image_uris ?? {};

function formatear(carta) {
  const img = imagenesDe(carta);
  return {
    id: carta.id,
    nombre: carta.name,
    set: carta.set_name,
    numero: carta.collector_number,
    imagen: img.png ?? img.large ?? img.normal ?? img.art_crop ?? img.border_crop ?? img.small ?? null,
    precios: { usd: carta.prices?.usd ?? null },
    // Cuadro "Compra esta carta en" (mismo formato que Pokémon).
    compra: {
      tcgplayer: { precio: carta.prices?.usd ?? null, moneda: "USD", url: carta.purchase_uris?.tcgplayer ?? null },
      cardmarket: { precio: carta.prices?.eur ?? null, moneda: "EUR", url: carta.purchase_uris?.cardmarket ?? null },
      cardhoarder: { precio: carta.prices?.tix ?? null, moneda: "TIX", url: carta.purchase_uris?.cardhoarder ?? null },
    },
  };
}

// Todas las versiones de la carta de Magic que más se parezca al nombre.
export async function buscarPrintsMagic(nombre) {
  const res = await fetch(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(nombre)}`);
  if (!res.ok) return [];
  const carta = await res.json();

  const versiones = [];
  let pagina = carta.prints_search_uri;
  while (pagina) {
    const r = await fetch(pagina);
    if (!r.ok) break;
    const json = await r.json();
    versiones.push(...(json.data ?? []));
    pagina = json.has_more ? json.next_page : null;
  }
  return (versiones.length > 0 ? versiones : [carta]).map(formatear);
}
