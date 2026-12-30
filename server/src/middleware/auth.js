import { supabaseAdmin } from "../lib/supabaseAdmin.js";

// Lee el token (Authorization: Bearer ...) y deja el usuario en req. Si no es válido, responde 401 y devuelve false.
async function identificar(req, res) {
  const token = (req.headers.authorization ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    res.status(401).json({ error: "No autenticado" });
    return false;
  }
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: "Sesión inválida o expirada" });
    return false;
  }
  req.user = data.user;
  req.userId = data.user.id;
  return true;
}

export async function requireAuth(req, res, next) {
  try {
    if (await identificar(req, res)) next();
  } catch (err) {
    console.error("Error en requireAuth:", err);
    res.status(500).json({ error: "Error interno de autenticación" });
  }
}

// El rol se lee SIEMPRE de public.profiles, nunca de user_metadata ni del correo.
export async function requireAdmin(req, res, next) {
  try {
    if (!(await identificar(req, res))) return;

    const { data: perfil, error } = await supabaseAdmin.from("profiles").select("rol").eq("id", req.userId).maybeSingle();
    if (error) {
      console.error("Error al consultar perfil del usuario:", error);
      res.status(500).json({ error: "Error al verificar privilegios" });
    } else if (perfil?.rol !== "admin") {
      res.status(403).json({ error: "Acceso denegado: se requiere rol de administrador" });
    } else {
      next();
    }
  } catch (err) {
    console.error("Error en requireAdmin:", err);
    res.status(500).json({ error: "Error interno de autorización" });
  }
}
