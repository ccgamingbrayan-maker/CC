import { test, describe, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { app } from "../src/app.js";
import { supabaseAdmin } from "../src/lib/supabaseAdmin.js";
import { generarHtmlMensaje } from "../src/lib/mailer.js";
describe("Pruebas de Notificaciones y Mensajería en Express", () => {
  let server;
  let baseUrl;
  let insertadas = [];
  const originalGetUser = supabaseAdmin?.auth?.getUser;
  const originalFrom = supabaseAdmin?.from;

  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, "127.0.0.1", () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (originalGetUser) supabaseAdmin.auth.getUser = originalGetUser;
    if (originalFrom) supabaseAdmin.from = originalFrom;
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    insertadas = [];
    supabaseAdmin.auth.getUser = async (token) => {
      if (token === "token-valido-cliente") {
        return { data: { user: { id: "usr-cliente-1" } }, error: null };
      }
      if (token === "token-valido-admin") {
        return { data: { user: { id: "usr-admin-1" } }, error: null };
      }
      return { data: { user: null }, error: { message: "Invalid token" } };
    };

    supabaseAdmin.from = (table) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: (_col, val) => ({
              maybeSingle: async () => {
                if (val === "usr-admin-1") {
                  return { data: { rol: "admin" }, error: null };
                }
                return { data: { rol: "cliente" }, error: null };
              },
            }),
          }),
        };
      }
      if (table === "jugadores") {
        return {
          select: () => Promise.resolve({
            data: [
              { user_id: "u1", email: "Uno@example.com" },
              { user_id: "u1", email: "uno@example.com" },
              { user_id: "u2", email: null },
            ],
            error: null,
          }),
        };
      }
      return {
        select: () => ({
          order: () => Object.assign(Promise.resolve({ data: [], error: null }), {
            limit: () => Promise.resolve({
              data: [
                { id: "global", es_global: true },
                { id: "mia", user_id: "usr-cliente-1" },
                { id: "ajena", user_id: "otro", email: "otro@example.com" },
              ],
              error: null,
            }),
          }),
        }),
        insert: (filas) => {
          insertadas = filas;
          return Promise.resolve({ error: null });
        },
        delete: () => ({
          eq: () => Promise.resolve({ error: null }),
        }),
      };
    };
  });

  test("GET /api/notificaciones exige sesión y solo devuelve las propias o globales", async () => {
    const anonimo = await fetch(`${baseUrl}/api/notificaciones`);
    assert.equal(anonimo.status, 401);

    const res = await fetch(`${baseUrl}/api/notificaciones`, {
      headers: { Authorization: "Bearer token-valido-cliente" },
    });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).map((n) => n.id), ["global", "mia"]);
  });

  test("un aviso a jugadores de torneos crea una fila por persona", async () => {
    const res = await fetch(`${baseUrl}/api/notificaciones/enviar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer token-valido-admin" },
      body: JSON.stringify({ titulo: "Hola", mensaje: "Torneo", canal: "plataforma", destinatarioTipo: "torneos" }),
    });
    assert.equal(res.status, 200);
    assert.deepEqual(insertadas.map((f) => [f.user_id, f.email, f.es_global]), [
      ["u1", "uno@example.com", false],
      ["u2", null, false],
    ]);
  });

  test("un correo a todos sin destinatarios avisa que no se envió nada", async () => {
    const original = supabaseAdmin.from;
    supabaseAdmin.from = (tabla) => tabla === "profiles"
      ? {
          select: (columnas) => columnas === "rol"
            ? original(tabla).select()
            : Promise.resolve({ data: [], error: null }),
        }
      : tabla === "jugadores"
        ? { select: () => Promise.resolve({ data: [], error: null }) }
        : original(tabla);
    const res = await fetch(`${baseUrl}/api/notificaciones/enviar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer token-valido-admin" },
      body: JSON.stringify({ titulo: "Hola", mensaje: "Texto", canal: "correo", destinatarioTipo: "todos" }),
    });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /No se envió nada/);
  });

  test("escapa el HTML del mensaje en los correos", () => {
    const html = generarHtmlMensaje({ titulo: "<b>x</b>", mensaje: "<script>alert(1)</script>", enlace: "/perfil" });
    assert.ok(!html.includes("<script>"));
    assert.ok(!html.includes("<b>x</b>"));
  });

  test("POST /api/notificaciones/enviar sin token debe responder 401 Unauthorized", async () => {
    const res = await fetch(`${baseUrl}/api/notificaciones/enviar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titulo: "Test", mensaje: "Hola mundo" }),
    });
    assert.equal(res.status, 401);
  });

  test("POST /api/notificaciones/enviar con token cliente debe responder 403 Forbidden", async () => {
    const res = await fetch(`${baseUrl}/api/notificaciones/enviar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer token-valido-cliente",
      },
      body: JSON.stringify({ titulo: "Test", mensaje: "Hola mundo" }),
    });
    assert.equal(res.status, 403);
  });

  test("POST /api/notificaciones/enviar con token admin debe despachar y responder 200 OK", async () => {
    const res = await fetch(`${baseUrl}/api/notificaciones/enviar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer token-valido-admin",
      },
      body: JSON.stringify({
        titulo: "Torneo de Fin de Semana",
        asunto: "Torneo de Fin de Semana",
        mensaje: "¡Inscripciones abiertas para One Piece OP-09!",
        canal: "plataforma",
        destinatarioTipo: "todos",
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.ok(data.notificacion.id);
  });

  test("GET /api/notificaciones/enviadas con token admin debe responder 200 OK", async () => {
    const res = await fetch(`${baseUrl}/api/notificaciones/enviadas`, {
      headers: { Authorization: "Bearer token-valido-admin" },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
  });
});

