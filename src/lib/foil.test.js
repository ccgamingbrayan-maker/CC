import test from "node:test";
import assert from "node:assert/strict";
import { esFoil } from "./foil.js";

const carta = (nombre, imagen = "https://x.com/a.jpg") => ({ tipo: "carta", nombre, imagen });

test("reconoce las cartas foil por el nombre o la foto", () => {
  for (const n of ["Luffy (024) (Parallel)", "Luffy (SP)", "Uta (061) (Manga)", "Sabo (120) (Super Alternate Art)", "Vi (Signature)", "Yasuo (Overnumbered)", "Sol Ring (Foil)", "Pikachu Reverse Holo"]) {
    assert.equal(esFoil(carta(n)), true, n);
  }
  assert.equal(esFoil(carta("Nami", "https://x.com/OP01-016_p1.jpg")), true);
});

test("no marca cartas normales ni accesorios", () => {
  for (const n of ["The One Ring", "DON!! Card (Yamato)", "Sol Ring (Non-Foil)", "Sol Ring (no foil)", "Hologram Trap", undefined]) {
    assert.equal(esFoil(carta(n)), false, n);
  }
  assert.equal(esFoil({ tipo: "accesorio", nombre: "Fundas foil" }), false);
});
