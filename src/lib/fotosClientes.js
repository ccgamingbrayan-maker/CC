import { supabase } from "./supabase.js";

const BUCKET = "fotos-jugadores";

/**
 * Sube la foto al bucket `fotos-jugadores` y guarda la URL en `jugadores.foto_url`.
 */
export async function subirFotoCliente(cliente, file) {
  if (!supabase) throw new Error("Supabase no está configurado");
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const ruta = `${cliente.id}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, file, { upsert: true, contentType: file.type });
  if (error) throw error;

  const url = supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;

  const { error: errUp } = await supabase
    .from("jugadores")
    .update({ foto_url: url, actualizado_en: new Date().toISOString() })
    .eq("id", cliente.id);
  if (errUp) throw errUp;
  return url;
}
