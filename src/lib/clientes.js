import { supabase } from "./supabase.js";

const norm = (s) => String(s || "").toLowerCase().trim();
const vacioANull = (v) => {
  const t = String(v ?? "").trim();
  return t === "" ? null : t;
};

/**
 * Lista de clientes: la tabla `jugadores` es la fuente de verdad.
 * Se cruza con `torneos` (participantes y pagos), `pedidos` y `profiles`.
 */
export async function listarClientesCompletos() {
  if (!supabase) return [];

  const [jug, tor, ped, perf] = await Promise.all([
    supabase.from("jugadores").select("*").order("nombre"),
    supabase.from("torneos").select("*"),
    supabase.from("pedidos").select("*").order("creado_en", { ascending: false }),
    supabase.from("profiles").select("id,rol,avatar_url"),
  ]);

  if (jug.error) {
    console.error("No se pudieron leer los clientes:", jug.error);
    return [];
  }

  const perfiles = new Map((perf.data || []).map((p) => [p.id, p]));

  const clientes = (jug.data || []).map((j) => {
    const perfil = j.user_id ? perfiles.get(j.user_id) : null;
    return {
      id: j.id,
      userId: j.user_id || null,
      nombre: j.nombre || j.nickname || "Sin nombre",
      nickname: j.nickname || "",
      bandaiId: j.bandai_id || "",
      email: j.email || "",
      telefono: j.telefono || "",
      ciudad: j.ciudad || "Cali",
      notasAdmin: j.notas || "",
      fotoUrl: j.foto_url || null,
      avatarUrl: j.foto_url || perfil?.avatar_url || null,
      rol: perfil?.rol || "cliente",
      fechaRegistro: j.creado_en,
      torneos: [],
      compras: [],
    };
  });

  const porNickname = new Map();
  const porBandai = new Map();
  const porNombre = new Map();
  for (const c of clientes) {
    if (c.nickname) porNickname.set(norm(c.nickname), c);
    if (c.bandaiId) porBandai.set(norm(c.bandaiId), c);
    if (!c.nickname) porNombre.set(norm(c.nombre), c);
  }

  function buscarCliente(p) {
    const nick = norm(p.nickname);
    if (nick && porNickname.has(nick)) return porNickname.get(nick);
    const bandai = norm(p.bandaiId || p.bandai_id);
    if (bandai && porBandai.has(bandai)) return porBandai.get(bandai);
    if (!nick) return porNombre.get(norm(p.nombre)) || null;
    return null;
  }

  for (const t of tor.data || []) {
    const costo = Number(t.costo_inscripcion || 0);
    const participantes = Array.isArray(t.participantes) ? t.participantes : [];
    for (const p of participantes) {
      const cliente = buscarCliente(p);
      if (!cliente) continue;
      const pagado = Number(p.montoPagado ?? p.monto_pagado ?? 0);
      const estadoPago =
        p.estadoPago || p.estado_pago || (pagado >= costo ? "pagado" : pagado > 0 ? "abono" : "debe");
      cliente.torneos.push({
        torneoId: t.id,
        nombreTorneo: t.nombre,
        juego: t.juego,
        fecha: t.fecha,
        lugar: t.lugar,
        estadoTorneo: t.estado,
        costoInscripcion: costo,
        participanteId: p.id,
        puesto: p.puesto || "Participante",
        puntos: p.puntos ?? 0,
        omw: p.omw || "",
        deck: p.deck || "Mazo competitivo",
        montoPagado: pagado,
        estadoPago,
        deuda: estadoPago === "pagado" ? 0 : Math.max(0, costo - pagado),
        premioGanado: p.premioGanado || p.premio_ganado || null,
        productosPremios: p.productosPremios || p.productos_premios || [],
        notas: p.notas || "",
      });
    }
  }

  const porUsuario = new Map(clientes.filter((c) => c.userId).map((c) => [c.userId, c]));
  for (const pedido of ped.data || []) {
    const cliente = porUsuario.get(pedido.user_id);
    if (cliente) cliente.compras.push(pedido);
  }

  const resultado = clientes.map((c) => {
    const totalCompras = c.compras.reduce((s, p) => s + Number(p.total || 0), 0);
    const totalDeudaTorneos = c.torneos.reduce((s, t) => s + Number(t.deuda || 0), 0);
    let mejor = 999;
    for (const t of c.torneos) {
      const n = parseInt(String(t.puesto || "").replace(/\D/g, ""), 10);
      if (n && n < mejor) mejor = n;
    }
    return {
      ...c,
      totalTorneos: c.torneos.length,
      totalCompras,
      numPedidos: c.compras.length,
      totalDeudaTorneos,
      tieneDeuda: totalDeudaTorneos > 0,
      mejorPuesto: mejor !== 999 ? `#${mejor}` : "Sin torneos",
      esTopPlayer: mejor <= 4,
    };
  });

  resultado.sort((a, b) => b.totalTorneos - a.totalTorneos || a.nombre.localeCompare(b.nombre));
  return resultado;
}

/**
 * Cambia el estado de pago de un participante dentro del torneo (todo o nada).
 * Un trigger de la base sincroniza la tabla torneo_participantes.
 */
export async function actualizarEstadoPagoCliente(torneoId, participanteId, nuevoEstado) {
  if (!supabase) return false;
  const { data: t, error } = await supabase
    .from("torneos")
    .select("id,costo_inscripcion,participantes")
    .eq("id", torneoId)
    .maybeSingle();
  if (error || !t) return false;

  const costo = Number(t.costo_inscripcion || 0);
  const participantes = (Array.isArray(t.participantes) ? t.participantes : []).map((p) => {
    if (p.id !== participanteId) return p;
    const monto = nuevoEstado === "pagado" ? costo : nuevoEstado === "debe" ? 0 : p.montoPagado;
    return { ...p, estadoPago: nuevoEstado, montoPagado: monto };
  });

  const { error: errUp } = await supabase
    .from("torneos")
    .update({ participantes, actualizado_en: new Date().toISOString() })
    .eq("id", torneoId);
  return !errUp;
}

/**
 * Guarda los datos de un cliente en `jugadores` (y en `profiles` si tiene cuenta).
 * Devuelve true si se guardó correctamente.
 */
export async function actualizarClienteAdmin(clienteId, datos) {
  if (!supabase || !clienteId) return false;

  const cambios = { actualizado_en: new Date().toISOString() };
  if (datos.nombre !== undefined) cambios.nombre = String(datos.nombre || "").trim() || "Sin nombre";
  if (datos.email !== undefined) cambios.email = vacioANull(datos.email);
  if (datos.telefono !== undefined) cambios.telefono = vacioANull(datos.telefono);
  if (datos.bandaiId !== undefined) cambios.bandai_id = vacioANull(datos.bandaiId);
  if (datos.ciudad !== undefined) cambios.ciudad = vacioANull(datos.ciudad) || "Cali";
  if (datos.notasAdmin !== undefined) cambios.notas = vacioANull(datos.notasAdmin);

  const { data, error } = await supabase
    .from("jugadores")
    .update(cambios)
    .eq("id", clienteId)
    .select("id,user_id")
    .maybeSingle();
  if (error || !data) {
    console.error("No se pudo guardar el cliente:", error);
    return false;
  }

  if (data.user_id) {
    const perfil = { updated_at: new Date().toISOString() };
    if (cambios.nombre !== undefined) perfil.nombre = cambios.nombre;
    if (cambios.telefono !== undefined) perfil.telefono = cambios.telefono;
    if (cambios.bandai_id !== undefined) perfil.bandai_id = cambios.bandai_id;
    if (cambios.notas !== undefined) perfil.notas_admin = cambios.notas;
    await supabase.from("profiles").update(perfil).eq("id", data.user_id);
  }
  return true;
}
