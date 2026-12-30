import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { app } from "../src/app.js";
import { supabaseAdmin } from "../src/lib/supabaseAdmin.js";

const ROLES = { "usr-admin": "admin", "usr-cliente": "cliente" };
const USUARIOS = { "token-admin": "usr-admin", "token-cliente": "usr-cliente", "token-sin-perfil": "usr-nuevo" };

describe("Permisos del servidor", () => {
  let server;
  let baseUrl;
  const { getUser } = supabaseAdmin.auth;
  const { from } = supabaseAdmin;

  before(async () => {
    supabaseAdmin.auth.getUser = async (token) => (USUARIOS[token]
      // user_metadata lo puede cambiar el propio usuario: nunca debe dar permisos.
      ? { data: { user: { id: USUARIOS[token], user_metadata: { rol: "admin" } } }, error: null }
      : { data: { user: null }, error: { message: "Invalid token" } });
    supabaseAdmin.from = (tabla) => ({
      select: () => ({
        eq: (_campo, id) => ({
          maybeSingle: async () => ({ data: tabla === "profiles" && ROLES[id] ? { rol: ROLES[id] } : null, error: null }),
        }),
        order: () => Promise.resolve({ data: [], error: null }),
      }),
    });
    server = http.createServer(app);
    await new Promise((listo) => server.listen(0, "127.0.0.1", listo));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    supabaseAdmin.auth.getUser = getUser;
    supabaseAdmin.from = from;
    await new Promise((listo) => server.close(listo));
  });

  const pedir = async (ruta, authorization, opciones) => {
    const res = await fetch(baseUrl + ruta, { ...opciones, headers: authorization ? { authorization } : {} });
    return { estado: res.status, error: (await res.json().catch(() => ({}))).error };
  };

  const CASOS = [
    ["sin sesión", undefined, 401, /No autenticado/],
    ["con un token inválido", "Bearer otro", 401, /Sesión inválida/],
    ["con una cuenta de cliente", "Bearer token-cliente", 403, /rol de administrador/],
    ["con una cuenta sin perfil", "Bearer token-sin-perfil", 403, /rol de administrador/],
  ];
  for (const [quien, token, estado, error] of CASOS) {
    test(`${quien} no se entra a lo de administración`, async () => {
      for (const [ruta, method] of [["/enviadas", "GET"], ["/enviar", "POST"]]) {
        const res = await pedir(`/api/notificaciones${ruta}`, token, { method });
        assert.equal(res.estado, estado);
        assert.match(res.error, error);
      }
    });
  }

  test("la administración sí entra", async () => {
    assert.equal((await pedir("/api/notificaciones/enviadas", "Bearer token-admin")).estado, 200);
  });

  test("las rutas viejas ya no existen", async () => {
    for (const ruta of ["/api/torneos", "/api/pagos/probar-correo"]) {
      assert.equal((await pedir(ruta, "Bearer token-admin")).estado, 404);
    }
  });
});
