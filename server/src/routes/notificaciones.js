import { Router } from "express";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { enviarCorreoMensaje } from "../lib/mailer.js";

const router = Router();

// Personas a las que va dirigido un mensaje: [{ user_id, email }]
async function resolverDestinatarios(tipo, emailEspecifico) {
  if (tipo === "especifico") {
    const email = String(emailEspecifico || "").trim().toLowerCase();
    return email ? [{ user_id: null, email }] : [];
  }

  const consultas = {
    todos: () => [
      supabaseAdmin.from("profiles").select("user_id:id, email"),
      supabaseAdmin.from("jugadores").select("user_id, email"),
    ],
    torneos: () => [supabaseAdmin.from("jugadores").select("user_id, email, torneo_inscripciones!inner(id)")],
    pedidos: () => [supabaseAdmin.from("pedidos").select("user_id").neq("estado", "cancelado")],
  }[tipo];
  if (!consultas) throw new Error("Tipo de destinatario inválido");

  const filas = [];
  for (const { data, error } of await Promise.all(consultas())) {
    if (error) throw error;
    filas.push(...(data || []));
  }

  if (tipo === "pedidos") {
    const ids = [...new Set(filas.map((f) => f.user_id).filter(Boolean))];
    if (ids.length === 0) return [];
    const { data, error } = await supabaseAdmin.from("profiles").select("user_id:id, email").in("id", ids);
    if (error) throw error;
    filas.splice(0, filas.length, ...(data || []));
  }

  const personas = new Map();
  for (const f of filas) {
    const email = f.email ? f.email.trim().toLowerCase() : null;
    const clave = email || f.user_id;
    if (clave && !personas.has(clave)) personas.set(clave, { user_id: f.user_id || null, email });
  }
  return [...personas.values()];
}

// Solo devuelve lo que le corresponde al usuario autenticado
function visiblesParaUsuario(lista, userId, email) {
  const correo = String(email || "").toLowerCase();
  return (lista || []).filter(
    (n) =>
      n.es_global ||
      (n.user_id && n.user_id === userId) ||
      (n.email && String(n.email).toLowerCase() === correo)
  );
}

// GET /api/notificaciones (requiere sesión; solo notificaciones del usuario o globales)
router.get("/", requireAuth, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from("notificaciones")
    .select("*")
    .order("creado_en", { ascending: false })
    .limit(500);
  if (error) return res.status(500).json({ error: "No se pudieron leer las notificaciones." });
  res.json(visiblesParaUsuario(data, req.userId, req.user?.email).slice(0, 50));
});

// GET /api/notificaciones/enviadas (Historial de mensajes enviados por el admin)
router.get("/enviadas", requireAdmin, async (_req, res) => {
  const { data, error } = await supabaseAdmin
    .from("notificaciones")
    .select("*")
    .order("creado_en", { ascending: false });
  if (error) return res.status(500).json({ error: "No se pudo leer el historial." });
  res.json(data || []);
});

// POST /api/notificaciones/enviar (Despachar notificación y/o correo)
router.post("/enviar", requireAdmin, async (req, res) => {
  const {
    titulo,
    asunto,
    mensaje,
    canal = "ambos", // "plataforma" | "correo" | "ambos"
    categoria = "general", // "general" | "torneo" | "pedido" | "preventa" | "promo"
    destinatarioTipo = "todos", // "todos" | "torneos" | "pedidos" | "especifico"
    destinatarioEmail = "",
    enlace = "",
    enlaceTexto = "",
  } = req.body || {};

  const tituloFinal = (titulo || asunto || "").trim();
  const mensajeFinal = (mensaje || "").trim();

  if (!tituloFinal || !mensajeFinal) {
    return res.status(400).json({ error: "El título/asunto y el mensaje son obligatorios." });
  }

  const esGlobal = destinatarioTipo === "todos";
  const conCorreo = canal === "correo" || canal === "ambos";
  const enPlataforma = canal === "plataforma" || canal === "ambos";

  let personas = [];
  try {
    if (!esGlobal || conCorreo) personas = await resolverDestinatarios(destinatarioTipo, destinatarioEmail);
  } catch (err) {
    console.error("[Notificaciones] No se pudieron cargar los destinatarios:", err.message);
    return res.status(500).json({ error: "No se pudieron cargar los destinatarios. No se envió nada." });
  }
  const correos = [...new Set(personas.map((p) => p.email).filter(Boolean))];
  if ((!esGlobal && personas.length === 0) || (canal === "correo" && correos.length === 0)) {
    return res.status(400).json({ error: "No hay destinatarios para este mensaje. No se envió nada." });
  }

  let correoEnviado = false;
  if (conCorreo && correos.length > 0) {
    correoEnviado = await enviarCorreoMensaje({
      destinatarios: correos,
      asunto: tituloFinal,
      titulo: tituloFinal,
      mensaje: mensajeFinal,
      enlace: enlace || null,
      enlaceTexto: enlaceTexto || "Ver detalles",
    });
  }
  if (canal === "correo" && !correoEnviado) {
    return res.status(502).json({ error: "No se pudo enviar el correo. Revisa EMAIL_USER y EMAIL_PASS en el servidor." });
  }

  // Un aviso global es una sola fila; para un grupo se crea una por persona.
  const lote = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const base = {
    titulo: tituloFinal,
    mensaje: mensajeFinal,
    canal,
    categoria,
    es_global: esGlobal && enPlataforma,
    enlace: enlace || null,
    metadatos: {
      lote,
      destinatario_tipo: destinatarioTipo,
      destinatarios_conteo: correos.length,
      correo_enviado: correoEnviado,
      enlace_texto: enlaceTexto || null,
    },
    enviado_por: req.userId,
    creado_en: new Date().toISOString(),
  };
  const filas = esGlobal || !enPlataforma
    ? [{ ...base, id: lote }]
    : personas.map((p, i) => ({ ...base, id: `${lote}-${i}`, user_id: p.user_id, email: p.email }));

  const { error: errDb } = await supabaseAdmin.from("notificaciones").insert(filas);
  if (errDb) {
    console.error("[Notificaciones] No se pudo guardar el aviso:", errDb.message);
    return res.status(500).json({
      error: correoEnviado
        ? "Los correos sí se enviaron, pero no se pudo guardar el aviso en la plataforma. No lo reenvíes."
        : "No se pudo guardar el aviso en la plataforma.",
    });
  }

  const partes = [];
  if (enPlataforma) partes.push("Aviso publicado en la plataforma.");
  if (correoEnviado) partes.push(`Correo enviado a ${correos.length} destinatario(s).`);
  else if (conCorreo) partes.push("El correo NO se envió: revisa la configuración de correo del servidor.");

  return res.json({
    ok: true,
    mensaje: partes.join(" "),
    notificacion: filas[0],
    destinatariosConteo: correos.length,
    correoEnviado,
  });
});

// DELETE /api/notificaciones/:id (Eliminar del historial)
router.delete("/:id", requireAdmin, async (req, res) => {
  const { id } = req.params;

  const { error } = await supabaseAdmin.from("notificaciones").delete().eq("id", id);
  if (error) return res.status(500).json({ error: "No se pudo eliminar." });
  res.json({ ok: true });
});

export default router;
