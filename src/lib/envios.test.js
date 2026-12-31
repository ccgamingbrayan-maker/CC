import test from "node:test";
import assert from "node:assert/strict";
import { enlaceRastreo } from "./envios.js";

test("pone la guía en el enlace cuando la transportadora lo permite", () => {
  assert.match(enlaceRastreo("Coordinadora", "123 45"), /guia=123%2045$/);
});

test("sin guía o con otra transportadora no hay enlace", () => {
  assert.equal(enlaceRastreo("Coordinadora", null), null);
  assert.equal(enlaceRastreo("Domiciliario", "1234"), null);
  assert.equal(enlaceRastreo(null, "1234"), null);
});
