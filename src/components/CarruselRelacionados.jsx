import { useRef } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { imagenLiviana } from "../lib/portada.js";
import Boton from "./ui/Boton.jsx";
import "../estilos/fila.css";

// Fila de productos que se desliza hacia los lados.
export default function CarruselRelacionados({ titulo, items }) {
  const ref = useRef(null);
  if (!items?.length) return null;

  const mover = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="fila">
      <div className="fila-cabeza">
        <h2>{titulo}</h2>
        <div>
          <Boton variante="secundario" icono aria-label="Anteriores" onClick={() => mover(-1)}><ChevronLeft size={20} /></Boton>
          <Boton variante="secundario" icono aria-label="Siguientes" onClick={() => mover(1)}><ChevronRight size={20} /></Boton>
        </div>
      </div>
      <ul ref={ref}>
        {items.map((it) => (
          <li key={`${it.tipo}-${it.id}`}>
            <Link to={`/${it.tipo}/${it.id}`}>
              <span className="fila-foto">{it.imagen ? <img src={imagenLiviana(it.imagen)} alt="" loading="lazy" /> : "Sin imagen"}</span>
              <span className="fila-nombre">{it.nombre}</span>
              {it.expansion && <span className="fila-set">{it.expansion}</span>}
              {it.precio != null && <strong>${Number(it.precio).toLocaleString("es-CO")}</strong>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
