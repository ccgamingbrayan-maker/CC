// Lee los precios de TCGplayer y los entrega a la base, que decide qué cambia (ver migración 20261231000100_precios).
// La llaman el reloj de la base (cada 6 horas) y el botón "Revisar ahora" de la pantalla Precios.
import { createClient } from "npm:@supabase/supabase-js@2";
import { buscarPrecios } from "./emparejar.js";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (cuerpo, status = 200) => Response.json(cuerpo, { status, headers: CORS });
const URL_BASE = Deno.env.get("SUPABASE_URL");
const base = createClient(URL_BASE, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));

async function autorizado(req) {
  const clave = req.headers.get("x-clave");
  if (clave) return (await base.rpc("clave_precios_valida", { p_clave: clave })).data === true;
  const sesion = req.headers.get("Authorization");
  if (!sesion) return false;
  const usuario = createClient(URL_BASE, Deno.env.get("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: sesion } } });
  const { data, error } = await usuario.auth.getUser(sesion.replace(/^Bearer\s+/i, ""));
  if (error || !data.user) return false;
  return (await usuario.rpc("es_admin")).data === true;
}

async function pedir(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "CardShopPrices/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`${new URL(url).hostname} respondió ${res.status}`);
  await new Promise((r) => setTimeout(r, 100)); // Sin saturar a las fuentes, que son gratuitas
  return res.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST" || !(await autorizado(req))) return responder({ error: "No autorizado" }, 401);

  const fallos = [];
  try {
    const { data, error } = await base
      .from("cartas")
      .select("id,juego_id,nombre,imagen,expansion,condicion")
      .in("juego_id", [1, 2, 3, 4])
      .gt("stock", 0)
      .order("id");
    if (error) throw error;
    // Las cajas selladas tienen el precio que pone la tienda.
    const cartas = data.filter((c) => c.condicion !== "Sellada" && !c.imagen?.startsWith("/img/productos/"));

    const fecha = await fetch("https://tcgcsv.com/last-updated.txt", {
      headers: { "User-Agent": "CardShopPrices/1.0" },
      signal: AbortSignal.timeout(20000),
    }).then((r) => (r.ok ? r.text() : null));

    const filas = await buscarPrecios(cartas, pedir, (texto) => fallos.push(texto));
    if (fallos.length) console.error(fallos.join("\n"));
    const aviso = fallos.length ? `${fallos.length} de ${cartas.length} cartas no se pudieron revisar.` : null;
    const { data: total, error: fallo } = await base.rpc("recibir_precios", {
      p_filas: filas,
      p_fuente: fecha ? new Date(fecha.trim().replace(/([+-]\d{2})(\d{2})$/, "$1:$2")).toISOString() : null,
      p_error: aviso,
    });
    if (fallo) throw fallo;
    return responder({ revisadas: total, aviso });
  } catch (e) {
    console.error(e);
    await base.rpc("recibir_precios", { p_filas: [], p_fuente: null, p_error: "No se pudo leer la fuente de precios." });
    return responder({ error: "No se pudieron revisar los precios." }, 502);
  }
});
