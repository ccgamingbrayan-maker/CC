import { esFoil } from "../lib/foil.js";
import { imagenLiviana } from "../lib/portada.js";
import "../estilos/foil.css";

// El brillo sigue el puntero: --x y --y van de 0 a 1 sobre la carta.
function mover(e) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--x", ((e.clientX - r.left) / r.width).toFixed(3));
  e.currentTarget.style.setProperty("--y", ((e.clientY - r.top) / r.height).toFixed(3));
}

function soltar(e) {
  e.currentTarget.style.removeProperty("--x");
  e.currentTarget.style.removeProperty("--y");
}

// Foto de un producto. Las cartas foil llevan encima un reflejo tornasol.
export default function FotoProducto({ producto, ...img }) {
  const foto = <img src={imagenLiviana(producto.imagen)} {...img} />;
  if (!esFoil(producto)) return foto;
  return <span className="foil" onPointerMove={mover} onPointerLeave={soltar}>{foto}</span>;
}
