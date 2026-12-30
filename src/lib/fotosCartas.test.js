import test from "node:test";
import assert from "node:assert/strict";
import { destinoFoto, guardarFotoCarta } from "./fotosCartas.js";

const OP = "https://www.optcgapi.com/media/static/Card_Images/OP01-003_p1.jpg";
const tienda = (error = null) => {
  const subidas = [];
  return {
    subidas,
    storage: {
      from: (b) => ({
        upload: async (ruta, foto, op) => (subidas.push({ b, ruta, op }), { error }),
        getPublicUrl: (ruta) => ({ data: { publicUrl: `https://t.co/${b}/${ruta}` } }),
      }),
    },
  };
};
const conFetch = async (fn, respuesta) => {
  const original = globalThis.fetch;
  const avisar = console.warn;
  globalThis.fetch = respuesta;
  console.warn = () => {};
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
    console.warn = avisar;
  }
};
const foto = async () => new Response("x", { headers: { "content-type": "image/jpeg" } });

test("conserva el código de la carta en el nombre", () => {
  assert.deepEqual(destinoFoto(OP), { leer: "/fotos-op/Card_Images/OP01-003_p1.jpg", ruta: "onepiece/OP01-003_p1.jpg" });
});

test("limpia nombres raros y quita lo que va después de ?", () => {
  assert.equal(destinoFoto("https://www.optcgapi.com/media/static/Card_Images/DON_Card_(Luffy%20%26%20Ace).jpg?v=2").ruta, "onepiece/DON_Card__Luffy_Ace_.jpg");
});

test("no toca fotos propias, vacías ni de otros sitios", () => {
  for (const u of [null, "", "/img/preventas.png", "data:image/png;base64,xx", "https://otro.com/a.jpg", "https://www.optcgapi.com.malo.com/a.jpg"]) assert.equal(destinoFoto(u), null);
});

test("sube la copia y devuelve la dirección propia", async () => {
  const t = tienda();
  const url = await conFetch(() => guardarFotoCarta(t, OP), foto);
  assert.equal(url, "https://t.co/fotos-cartas/onepiece/OP01-003_p1.jpg");
  assert.equal(t.subidas.length, 1);
});

test("si algo falla devuelve la original", async () => {
  assert.equal(await conFetch(() => guardarFotoCarta(tienda(), OP), async () => { throw new Error("caído"); }), OP);
  assert.equal(await conFetch(() => guardarFotoCarta(tienda(), OP), async () => new Response("<html>", { headers: { "content-type": "text/html" } })), OP);
  assert.equal(await conFetch(() => guardarFotoCarta(tienda({ message: "sin permiso" }), OP), foto), OP);
});
