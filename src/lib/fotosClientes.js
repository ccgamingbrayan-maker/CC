import { supabase } from "./supabase.js";

const BUCKET = "fotos-jugadores";
const norm = (s) => String(s || "").toLowerCase().trim();

export async function cargarFotosJugadores() {
  const mapa = {};
  if (!supabase) return mapa;
  try {
    const { data } = await supabase
      .from("jugadores")
      .select("nombre,nickname,bandai_id,foto_url")
      .not("foto_url", "is", null);
    for (const j of data || []) {
      for (const k of [j.bandai_id, j.nickname, j.nombre]) {
        if (k) mapa[norm(k)] = j.foto_url;
      }
    }
  } catch (e) {
    console.warn("No se pudieron leer las fotos:", e);
  }
  return mapa;
}

export function fotoDeCliente(mapa, c) {
  return (
    (c.bandaiId && mapa[norm(c.bandaiId)]) ||
    (c.nickname && mapa[norm(c.nickname)]) ||
    (c.nombre && mapa[norm(c.nombre)]) ||
    c.avatarUrl ||
    null
  );
}

export async function subirFotoCliente(cliente, file) {
  if (!supabase) throw new Error("Supabase no está configurado");
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const base =
    norm(cliente.bandaiId || cliente.nickname || cliente.nombre).replace(/[^a-z0-9]/g, "-") || "cliente";
  const ruta = `${base}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, file, { upsert: true, contentType: file.type });
  if (error) throw error;

  const url = supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;

  let consulta = supabase.from("jugadores").select("id").limit(1);
  if (cliente.bandaiId) consulta = consulta.eq("bandai_id", cliente.bandaiId);
  else if (cliente.nickname) consulta = consulta.eq("nickname", cliente.nickname);
  else consulta = consulta.eq("nombre", cliente.nombre);
  const { data: existente, error: errBuscar } = await consulta;
  if (errBuscar) throw errBuscar;

  if (existente && existente.length > 0) {
    const { error: errUp } = await supabase.from("jugadores").update({ foto_url: url }).eq("id", existente[0].id);
    if (errUp) throw errUp;
  } else {
    const { error: errIns } = await supabase.from("jugadores").insert({
      nombre: cliente.nombre || cliente.nickname || "Sin nombre",
      nickname: cliente.nickname || null,
      bandai_id: cliente.bandaiId || null,
      email: cliente.email || null,
      telefono: cliente.telefono || null,
      foto_url: url,
    });
    if (errIns) throw errIns;
  }
  return url;
}

export async function guardarDatosJugador(cliente, datos) {
  if (!supabase) return false;
  try {
    let consulta = supabase.from("jugadores").select("id").limit(1);
    if (cliente.nickname) consulta = consulta.eq("nickname", cliente.nickname);
    else if (cliente.bandaiId) consulta = consulta.eq("bandai_id", cliente.bandaiId);
    else consulta = consulta.eq("nombre", cliente.nombre);
    const { data: existente } = await consulta;
    const cambios = {
      nombre: datos.nombre,
      email: datos.email || null,
      telefono: datos.telefono || null,
      bandai_id: datos.bandaiId || null,
    };
    if (existente && existente.length > 0) {
      const { error } = await supabase.from("jugadores").update(cambios).eq("id", existente[0].id);
      return !error;
    }
    const { error } = await supabase.from("jugadores").insert({ ...cambios, nickname: cliente.nickname || null });
    return !error;
  } catch (e) {
    console.warn("No se pudo sincronizar jugadores:", e);
    return false;
  }
}
