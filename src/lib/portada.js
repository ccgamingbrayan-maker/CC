import { supabase } from "./supabase.js";

// Versiones livianas de las imágenes de public/img, para la portada.
const LIVIANAS = ["one_piece", "rift", "pokemon", "magic", "preventas"];

export function imagenLiviana(ruta) {
  const nombre = ruta?.match(/^\/img\/([\w-]+)\.png$/)?.[1];
  return LIVIANAS.includes(nombre) ? `/img/portada/${nombre}.webp` : ruta;
}

// Las más valiosas con existencias, con máximo dos cartas DON!!
export async function listarRecomendadas() {
  const { data, error } = await supabase
    .from("cartas")
    .select("id,nombre,imagen,precio,stock,expansion")
    .not("imagen", "is", null)
    .not("precio", "is", null)
    .gt("stock", 0)
    .order("precio", { ascending: false })
    .limit(100);
  if (error) {
    console.error("Error cargando cartas recomendadas:", error);
    return [];
  }
  const esDon = (c) => c.nombre?.toUpperCase().includes("DON!!");
  const dons = data.filter((c) => esDon(c) && !c.nombre.toUpperCase().includes("DOUBLE PACK SET VOL. 11"));
  return [...data.filter((c) => !esDon(c)), ...dons.slice(0, 2)].map((c) => ({ ...c, tipo: "carta" }));
}

// Cartas que salieron en productos de la tienda (juego 6, o sin precio, o sin stock definido)
export async function listarSacadas() {
  const { data, error } = await supabase
    .from("cartas")
    .select("id,nombre,imagen,juego_id,precio,stock")
    .order("id", { ascending: false })
    .limit(100);
  if (error) {
    console.error("Error cargando cartas sacadas:", error);
    return [];
  }
  return data
    .filter((c) => c.imagen && (c.juego_id === 6 || c.precio === null || c.stock === null))
    .map(({ id, nombre, imagen }) => ({ id, nombre, imagen, tipo: "carta" }));
}

export async function precioMinimoPreventa() {
  const { data } = await supabase
    .from("cartas")
    .select("precio")
    .eq("juego_id", 5)
    .not("precio", "is", null)
    .order("precio", { ascending: true })
    .limit(1);
  return data?.[0]?.precio ?? null;
}
