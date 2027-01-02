import { supabase } from "./supabase.js";
import { borrarFotosCliente } from "./fotosClientes.js";
import { listarTorneos, marcarPagosTorneo } from "./torneos.js";

const vacioANull = (v) => {
  const t = String(v ?? "").trim();
  return t === "" ? null : t;
};

/**
 * Lista de clientes: la tabla `jugadores` es la fuente de verdad.
 * Se cruza con las inscripciones de torneos y sus pagos, `pedidos` y `profiles`.
 */
export async function listarClientesCompletos() {
  if (!supabase) return [];

  const [jug, torneos, ped, perf, notas, cuentas] = await Promise.all([
    supabase.from("jugadores").select("*").order("nombre"),
    listarTorneos().catch((e) => {
      console.error("No se pudieron leer los torneos:", e);
      return [];
    }),
    supabase.from("pedidos").select("*").order("creado_en", { ascending: false }),
    supabase.from("profiles").select("id,rol,avatar_url"),
    supabase.from("jugadores_notas").select("jugador_id,notas"),
    supabase.from("jugadores_saldo").select("*"),
  ]);

  // Sin los saldos todos saldrían "al día": es mejor avisar que mostrar cuentas falsas.
  if (jug.error || cuentas.error) {
    console.error("No se pudieron leer los clientes:", jug.error || cuentas.error);
    throw new Error("No se pudieron cargar los clientes. Revisa tu conexión.");
  }

  const notasPorJugador = new Map((notas.data || []).map((n) => [n.jugador_id, n.notas]));
  const saldos = new Map(cuentas.data.map((s) => [s.jugador_id, Number(s.saldo)]));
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
      notasAdmin: notasPorJugador.get(j.id) || "",
      avatarUrl: j.foto_url || perfil?.avatar_url || null,
      rol: perfil?.rol || "cliente",
      saldo: saldos.get(j.id) || 0, // lo que debe; negativo si tiene a favor
      torneos: [],
      compras: [],
    };
  });

  const porId = new Map(clientes.map((c) => [c.id, c]));
  for (const t of torneos) {
    const costo = t.costoInscripcion;
    for (const p of t.participantes) {
      const cliente = porId.get(p.jugadorId);
      if (!cliente) continue;
      cliente.torneos.push({
        torneoId: t.id,
        nombreTorneo: t.nombre,
        juego: t.juego,
        fecha: t.fecha,
        lugar: t.lugar,
        costoInscripcion: costo,
        jugadorId: p.jugadorId,
        puesto: p.puesto || "Participante",
        puntos: p.puntos,
        omw: p.omw,
        deck: p.deck || "Sin registrar",
        montoPagado: p.montoPagado,
        estadoPago: p.estadoPago,
        deuda: p.estadoPago === "sin_marcar" ? 0 : Math.max(0, costo - p.montoPagado),
        premioGanado: p.premioGanado || null,
        productosPremios: p.productosPremios,
        notas: p.notas,
      });
    }
  }

  const porUsuario = new Map(clientes.filter((c) => c.userId).map((c) => [c.userId, c]));
  for (const pedido of ped.data || []) {
    const cliente = porUsuario.get(pedido.user_id);
    if (cliente) cliente.compras.push(pedido);
  }

  return clientes.sort((a, b) => b.torneos.length - a.torneos.length || a.nombre.localeCompare(b.nombre));
}

/** Marca la inscripción de un jugador como pagada o pendiente. */
export async function actualizarEstadoPagoCliente(torneo, nuevoEstado) {
  try {
    await marcarPagosTorneo(torneo.torneoId, [{ jugadorId: torneo.jugadorId, monto: nuevoEstado === "pagado" ? torneo.costoInscripcion : 0 }]);
    return true;
  } catch (e) {
    console.error("No se pudo actualizar el pago:", e);
    return false;
  }
}

/** Borra la ficha de un cliente. La base se niega si tiene deudas, pagos, préstamos o torneos. */
export async function eliminarCliente(clienteId) {
  const { error } = await supabase.rpc("eliminar_cliente", { p_jugador: clienteId });
  if (error) throw new Error(error.code === "P0001" ? error.message : "No se pudo eliminar el cliente. Revisa tu conexión.");
  await borrarFotosCliente(clienteId).catch((e) => console.warn("Quedaron fotos del cliente sin borrar:", e));
}

/**
 * Guarda los datos de un cliente en `jugadores` (y en `profiles` si tiene cuenta).
 * Devuelve true si se guardó correctamente.
 */
export async function actualizarClienteAdmin(clienteId, datos) {
  if (!supabase || !clienteId) return false;

  const cambios = { actualizado_en: new Date().toISOString() };
  if (datos.nombre !== undefined) cambios.nombre = String(datos.nombre || "").trim() || "Sin nombre";
  if (datos.email !== undefined) cambios.email = vacioANull(datos.email)?.toLowerCase() ?? null;
  if (datos.telefono !== undefined) cambios.telefono = vacioANull(datos.telefono);
  if (datos.bandaiId !== undefined) cambios.bandai_id = vacioANull(datos.bandaiId);
  if (datos.ciudad !== undefined) cambios.ciudad = vacioANull(datos.ciudad) || "Cali";

  // Las notas privadas van en una tabla que el cliente no puede leer.
  if (datos.notasAdmin !== undefined) {
    const texto = vacioANull(datos.notasAdmin);
    const r = texto
      ? await supabase.from("jugadores_notas").upsert({ jugador_id: clienteId, notas: texto, actualizado_en: cambios.actualizado_en })
      : await supabase.from("jugadores_notas").delete().eq("jugador_id", clienteId);
    if (r.error) {
      console.error("No se pudieron guardar las notas:", r.error);
      return false;
    }
  }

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

  // Si la ficha no tiene cuenta y el correo es el de una cuenta registrada, se vinculan.
  if (!data.user_id && cambios.email) {
    const { data: cuenta } = await supabase.from("profiles").select("id").eq("email", cambios.email).maybeSingle();
    if (cuenta) {
      const r = await supabase.from("jugadores").update({ user_id: cuenta.id }).eq("id", clienteId);
      if (r.error) console.warn("Esa cuenta ya está vinculada a otra ficha:", r.error);
      return true;
    }
  }

  if (data.user_id) {
    const perfil = { updated_at: new Date().toISOString() };
    if (cambios.nombre !== undefined) perfil.nombre = cambios.nombre;
    if (cambios.telefono !== undefined) perfil.telefono = cambios.telefono;
    if (cambios.bandai_id !== undefined) perfil.bandai_id = cambios.bandai_id;
    await supabase.from("profiles").update(perfil).eq("id", data.user_id);
  }
  return true;
}
