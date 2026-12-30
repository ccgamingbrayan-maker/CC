// En las preventas (juego 5) el campo "condicion" guarda la entrega: "Entrega el 15 de enero".
export const PREVENTAS = 5;

// La base no guarda el número de la carta; cuando la imagen es la oficial, viene en su nombre (OP01-024).
export function numeroDeCarta(carta) {
  return carta?.imagen?.match(/([A-Z]{1,4}\d{0,2}-\d{3})/)?.[1] ?? null;
}
