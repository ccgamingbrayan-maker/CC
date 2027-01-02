// El catálogo pesa 3 MB: se descarga la primera vez que se busca una carta.
const cargarCatalogo = () => import("../data/riftbound_cards.json").then((m) => m.default);

function normalize(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Búsqueda instantánea en el catálogo oficial de Riftbound TCG
 * Contiene todas las expansiones oficiales (Origins, Spiritforged, Proving Grounds).
 */
async function searchLocalRiftboundCards(query, limit = 50) {
  if (!query || !query.trim()) return [];
  const qNorm = normalize(query);
  const qWords = qNorm.split(/\s+/).filter(Boolean);

  const scored = [];
  for (const c of await cargarCatalogo()) {
    const nameNorm = normalize(c.nombre);
    const cleanNorm = normalize(c.cleanName);
    const numNorm = normalize(c.numero);
    const setNorm = normalize(c.set);
    const nameWords = `${nameNorm} ${cleanNorm}`.split(/[\s\-_:,()]+/);

    // 1) Coincidencia exacta de nombre
    if (nameNorm === qNorm || cleanNorm === qNorm) {
      scored.push({ card: c, score: 100 });
      continue;
    }
    // 2) El nombre empieza con el término buscado
    if (nameNorm.startsWith(qNorm) || cleanNorm.startsWith(qNorm)) {
      scored.push({ card: c, score: 85 });
      continue;
    }
    // 3) Una palabra individual coincide exactamente (ej: "Yi" en "Master Yi")
    if (nameWords.some((w) => w === qNorm)) {
      scored.push({ card: c, score: 80 });
      continue;
    }
    // 4) Coincidencia por número de coleccionista o código
    if (numNorm === qNorm || numNorm.startsWith(qNorm)) {
      scored.push({ card: c, score: 70 });
      continue;
    }
    // 5) Todas las palabras de la consulta están presentes
    const fullText = `${nameNorm} ${cleanNorm} ${numNorm} ${setNorm}`;
    if (qWords.every((w) => fullText.includes(w))) {
      scored.push({ card: c, score: 50 });
      continue;
    }
    // 6) Substring en el nombre
    if (nameNorm.includes(qNorm) || cleanNorm.includes(qNorm)) {
      scored.push({ card: c, score: 20 });
      continue;
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.card);
}

// Respaldo en línea para lo que no está en el catálogo local. Máximo 2 segundos.
async function buscarEnLinea(query, size) {
  try {
    const url = `https://api.riftcodex.com/cards/search?query=${encodeURIComponent(query)}&size=${size}&page=1`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2000), headers: { Accept: "application/json" } });
    if (!res.ok) return [];
    const json = await res.json();
    return (json?.items ?? []).map((c) => ({
      id: c.id ?? c._id ?? `online-${c.name}`,
      nombre: c.name ?? c.title ?? "",
      set: c.set?.label ?? c.set_name ?? c.set ?? "Riftbound TCG",
      numero: c.collector_number ?? c.collector ?? "",
      imagen: c.media?.image_url ?? c.image_url ?? c.image ?? c.thumbnail ?? null,
      precios: { usd: null },
      source: "riftbound",
    }));
  } catch {
    return [];
  }
}

export async function buscarPrintsRiftbound(query, limite = 30) {
  const q = query?.trim();
  if (!q) return [];
  const locales = await searchLocalRiftboundCards(q, limite);
  return locales.length > 0 ? locales : buscarEnLinea(q, limite);
}
