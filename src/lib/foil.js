import { esVersionEspecial } from "./mazos.js";

const FOIL = /\bfoil\b|\bholo\b|holofoil|signature|overnumbered/i;
const NO_FOIL = /\bnon?[- ]?foil\b/i;

// No hay un dato guardado: se sabe por el nombre o por la foto (Parallel, SP, Manga, Signature…).
// Para marcar cualquier otra carta basta con escribir "(Foil)" en su nombre.
export function esFoil({ tipo, nombre, imagen }) {
  if (tipo !== "carta" || NO_FOIL.test(nombre ?? "")) return false;
  return FOIL.test(nombre ?? "") || esVersionEspecial({ nombre, imagen });
}
