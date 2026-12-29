import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { imagenLiviana } from "../lib/portada.js";
import Boton from "./ui/Boton.jsx";

function existencias(n) {
  if (n === 1) return "Queda 1";
  return n <= 3 ? `Quedan ${n}` : `${n} disponibles`;
}

export default function TarjetaProducto({ producto: p, onAgregar }) {
  const ruta = `/${p.tipo}/${p.id}`;
  const enVenta = p.precio != null;

  return (
    <li className={`cat-tarjeta ${p.agotado ? "cat-agotada" : ""}`}>
      <Link to={ruta} className="cat-foto" tabIndex={-1} aria-hidden="true">
        {p.imagen ? <img src={imagenLiviana(p.imagen)} alt="" loading="lazy" /> : <span>Sin imagen</span>}
      </Link>
      <div className="cat-datos">
        <h2><Link to={ruta}>{p.nombre}</Link></h2>
        {p.detalles.map((d) => <p key={d}>{d}</p>)}
      </div>
      <div className="cat-valor">
        {enVenta ? <p className="cat-precio">${Number(p.precio).toLocaleString("es-CO")}</p> : <p>No está a la venta</p>}
        {enVenta && !p.agotado && <p className={p.stock <= 3 ? "cat-pocas" : "cat-hay"}>{existencias(p.stock)}</p>}
      </div>
      {enVenta && <Boton
        className="cat-agregar"
        disabled={p.agotado}
        aria-label={p.agotado ? `${p.nombre}, agotado` : `Agregar al carrito: ${p.nombre}`}
        onClick={() => onAgregar({ tipo: p.tipo, id: p.id })}
      >
        {!p.agotado && <ShoppingCart size={18} aria-hidden="true" />}
        <span>{p.agotado ? "Agotado" : "Agregar al carrito"}</span>
      </Boton>}
    </li>
  );
}
