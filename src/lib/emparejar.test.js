import assert from "node:assert/strict";
import test from "node:test";
import { buscarPrecios, codigoDeImagen, gruposDe, normal } from "../../supabase/functions/actualizar-precios/emparejar.js";

const G = [
  { groupId: 1, name: "PRB01: Premium Booster -The Best-" },
  { groupId: 2, name: "PRB02: Premium Booster -The Best- Vol. 2" },
  { groupId: 3, name: "OP16: The Time of Battle Release Event Cards" },
  { groupId: 4, name: "OP16: The Time of Battle" },
  { groupId: 5, name: "OP14-EB04: The Azure Sea's Seven" },
];
const don = (codigo) => `https://x.co/DON_Card_Yamato_-_Set_${codigo}_img.jpg`;

test("compara nombres sin signos ni tildes", () => {
  assert.equal(normal("Yasuo - Windrider (Signature)"), normal("Yasuo, Windrider (Signature)"));
  assert.notEqual(normal("DON!! Card (Yamato)"), normal("DON!! Card (Yamato) (Gold)"));
});

test("lee el set en la imagen de las DON!!", () => {
  assert.equal(codigoDeImagen(don("PRB-01")), "PRB01");
  assert.equal(codigoDeImagen("https://x.co/DON_Card_Double_Pack_-_Time_of_Battle_OP16.jpg"), "OP16");
  assert.equal(codigoDeImagen("https://x.co/OP01-024_p1.jpg"), null);
});

test("encuentra el set y descarta las cartas de lanzamiento", () => {
  assert.deepEqual(gruposDe({ imagen: don("OP16") }, G).porCodigo.map((g) => g.groupId), [4]);
  assert.deepEqual(gruposDe({ imagen: don("OP14") }, G).porCodigo.map((g) => g.groupId), [5]);
  assert.deepEqual(gruposDe({ expansion: "The Azure Sea's Seven" }, G).porSet.map((g) => g.groupId), [5]);
});

test("devuelve cada versión, y si la fuente falla la carta no aparece", async () => {
  const fuente = async (url) => {
    if (url.endsWith("/groups")) return { results: G };
    if (url.includes("/1/products")) return { results: [{ productId: 9, name: "DON!! Card (Yamato)" }, { productId: 8, name: "DON!! Card (Yamato) (Gold)" }] };
    if (url.includes("/1/prices")) return { results: [{ productId: 9, subTypeName: "Normal", marketPrice: 2.5 }, { productId: 9, subTypeName: "Foil", marketPrice: 12 }, { productId: 8, subTypeName: "Foil", marketPrice: 180 }] };
    throw new Error("caída");
  };
  const avisos = [];
  const filas = await buscarPrecios([
    { id: 1, juego_id: 1, nombre: "DON!! Card (Yamato)", imagen: don("PRB-01") },
    { id: 2, juego_id: 1, nombre: "DON!! Card (Yamato)", imagen: don("PRB-02") },
  ], fuente, (a) => avisos.push(a));
  assert.deepEqual(filas.map((f) => [f.carta_id, f.opciones.map((o) => [o.version, o.usd])]), [[1, [["Normal", 2.5], ["Foil", 12]]]]);
  assert.equal(avisos.length, 1);
});
