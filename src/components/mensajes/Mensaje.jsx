import { Link } from "react-router-dom";
import { Gift, Megaphone, Package, Sparkles, Trophy } from "lucide-react";
import { cn } from "../../lib/utils.js";

const CATEGORIAS = {
  pedido: ["Pedido", Package],
  torneo: ["Torneo", Trophy],
  promo: ["Promoción", Gift],
  preventa: ["Preventa", Sparkles],
};

// children: botones a la derecha del enlace. Sin `fecha` se usa como muestra y el enlace no navega.
export default function Mensaje({ titulo, mensaje, categoria, fecha, sinLeer, enlace, enlaceTexto, onClick, children }) {
  const [nombre, Icono] = CATEGORIAS[categoria] ?? ["Aviso", Megaphone];
  return (
    <article className={cn("mensaje", sinLeer && "mensaje-nuevo")} onClick={onClick}>
      <Icono size={20} aria-hidden="true" />
      <div>
        <h2>
          {titulo}
          {sinLeer && <span className="mensaje-punto" role="img" aria-label="Sin leer" />}
        </h2>
        <p className="cuenta-nota">{fecha ? `${nombre}, ${fecha}` : nombre}</p>
        <p className="mensaje-texto">{mensaje}</p>
        {(enlace || children) && (
          <div className="mensaje-pie">
            {enlace && (fecha
              ? <Link className="mensaje-enlace" to={enlace} onClick={(e) => e.stopPropagation()}>{enlaceTexto || "Ver detalles"}</Link>
              : <span className="mensaje-enlace">{enlaceTexto || "Ver detalles"}</span>)}
            {children && <div className="mensaje-acciones" onClick={(e) => e.stopPropagation()}>{children}</div>}
          </div>
        )}
      </div>
    </article>
  );
}
