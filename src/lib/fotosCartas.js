// Guarda en la tienda una copia de la foto de cada carta, para no depender
// de que el sitio de origen esté funcionando.
const BUCKET_CARTAS = "fotos-cartas";

// `local` es el camino por nuestra propia página (vercel.json y vite.config.js):
// esos sitios no dejan que el navegador lea sus fotos directamente.
const SITIOS = [
  { base: "https://www.optcgapi.com/media/static/", local: "/fotos-op/", carpeta: "onepiece" },
  { base: "https://optcgapi.com/media/static/", local: "/fotos-op/", carpeta: "onepiece" },
  { base: "https://cmsassets.rgpub.io/sanity/images/", local: "/fotos-rb/", carpeta: "riftbound" },
  { base: "https://cards.scryfall.io/", carpeta: "magic" },
];

/**
 * De dónde leer la foto y con qué nombre guardarla. Conserva el nombre original
 * porque los mazos reconocen la carta por el código que lleva (OP01-001_p1).
 * Devuelve null si la foto no viene de un sitio conocido.
 */
export function destinoFoto(url) {
  const sitio = SITIOS.find((s) => url?.startsWith(s.base));
  if (!sitio) return null;
  const resto = url.slice(sitio.base.length);
  const archivo = resto.split(/[?#]/)[0].split("/").pop();
  let nombre = archivo;
  try {
    nombre = decodeURIComponent(archivo);
  } catch {
    // El nombre trae un % suelto: se usa tal cual.
  }
  nombre = nombre.normalize("NFD").replace(/[^\w.-]+/g, "_");
  if (!nombre) return null;
  return { leer: sitio.local ? sitio.local + resto : url, ruta: `${sitio.carpeta}/${nombre}` };
}

/**
 * Copia la foto y devuelve su dirección en la tienda. Si no se puede copiar,
 * devuelve la original: guardar la carta nunca falla por la foto.
 */
export async function guardarFotoCarta(supabase, url) {
  const destino = destinoFoto(url);
  if (!destino) return url;
  try {
    const r = await fetch(destino.leer, { signal: AbortSignal.timeout(10000) });
    const foto = await r.blob();
    if (!r.ok || !foto.type.startsWith("image/")) throw new Error(`respuesta ${r.status}`);
    const cubo = supabase.storage.from(BUCKET_CARTAS);
    const { error } = await cubo.upload(destino.ruta, foto, {
      upsert: true,
      contentType: foto.type,
      cacheControl: "31536000",
    });
    if (error) throw error;
    return cubo.getPublicUrl(destino.ruta).data.publicUrl;
  } catch (e) {
    console.warn("No se pudo copiar la foto de la carta:", e);
    return url;
  }
}

// Sube la foto elegida para un producto de torneo (llega como data:image/...) y devuelve su dirección.
export async function subirFotoPremio(supabase, id, datos) {
  const foto = await (await fetch(datos)).blob();
  const ruta = `premios/${id}-${Date.now()}.${foto.type.split("/")[1]}`;
  const cubo = supabase.storage.from(BUCKET_CARTAS);
  const { error } = await cubo.upload(ruta, foto, { contentType: foto.type, cacheControl: "31536000" });
  if (error) throw new Error("No se pudo subir la foto. Usa una imagen JPG, PNG o WebP.");
  return cubo.getPublicUrl(ruta).data.publicUrl;
}
