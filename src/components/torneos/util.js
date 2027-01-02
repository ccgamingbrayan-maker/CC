import { calcularReparto, describirPremio, seleccionarSobreBase } from "../../lib/distribucionPremios.js";
import { PRECIO_SOBRE_DEFECTO, VALOR_COIN_COP } from "../../lib/torneos.js";

export const VALOR_COIN = VALOR_COIN_COP;
export const JUEGOS_TORNEO = [
  { id: "One Piece TCG", texto: "One Piece" },
  { id: "Riftbound TCG", texto: "Riftbound" },
];
export const ESTADOS_TORNEO = {
  proximo: ["Próximo", "info"],
  en_curso: ["En curso", "aviso"],
  finalizado: ["Finalizado", "ok"],
  cancelado: ["Cancelado", "mal"],
};
export const pesos = (n) => `$${Number(n || 0).toLocaleString("es-CO")}`;

export function obtenerPremiosFisicos(participante) {
  const texto = String(participante.premioGanado || "")
    .replace(/(?:🪙\s*)?\d+\s*CC Coins?(?:\s*\([^)]*\))?/gi, "")
    .replace(/^\s*\+\s*|\s*\+\s*$/g, "")
    .trim();
  if (texto) return texto.split(/\r?\n|\s+\+\s+/).map((premio) => premio.trim()).filter(Boolean);

  return (participante.productosPremios || []).map(describirPremio);
}

export function fechaLocalAhora() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

// Los celulares colombianos tienen 10 dígitos; si ya viene con indicativo se respeta.
export function enlaceWhatsapp(telefono) {
  const digitos = String(telefono || "").replace(/\D/g, "");
  return `https://wa.me/${digitos.length === 10 ? `57${digitos}` : digitos}`;
}

// Unidades de sobres de expansión de un reparto guardado (las carpetas por piezas no cuentan).
export const esSobreEntregado = (producto) => producto.divisible !== true && Number(producto.valorCop) > 0
  && String(producto.categoria || "").trim().toLowerCase() === "sobres";

// Mismo cálculo del reparto real, con el premio adicional si el torneo tiene uno: así la estimación coincide.
export function estimarReparto(participantes, catalogo, juego, costo, sobreBaseId = null, adicional = null) {
  const sobre = seleccionarSobreBase(catalogo, sobreBaseId, juego, PRECIO_SOBRE_DEFECTO);
  return calcularReparto({
    participantes,
    sobres: [sobre || { id: "sobre-estimado", nombre: "Sobre de tienda", valorCop: PRECIO_SOBRE_DEFECTO }],
    costoInscripcion: costo,
    productos: adicional?.stock > 0 ? [{ producto: adicional, cantidad: 1 }] : [],
  });
}
