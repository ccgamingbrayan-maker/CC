import { Link } from "react-router-dom";
import { ChevronDown, MapPin } from "lucide-react";
import { SEDE } from "../lib/tienda.js";
import Cajon from "./ui/Cajon.jsx";

// Menú que entra desde la izquierda en pantallas angostas.
export default function MenuCelular({ juegos, sets, esAdmin, onCerrar }) {
  return (
    <Cajon titulo="Menú" className="cab-cajon" onCerrar={onCerrar}>
      <nav aria-label="Menú" onClick={(e) => e.target.closest("a") && onCerrar()}>
        {juegos.map((j) => {
          const lista = sets[j.id] ?? [];
          const ruta = `/catalogo/${j.id}`;
          if (lista.length === 0) return <Link key={j.id} to={ruta}>{j.nombre}</Link>;
          return (
            <details key={j.id} name="juegos">
              <summary>{j.nombre}<ChevronDown size={20} aria-hidden="true" /></summary>
              <Link to={ruta}><strong>Todas las cartas</strong></Link>
              {lista.map((s) => (
                <Link key={s} to={`${ruta}?set=${encodeURIComponent(s)}`}>{s}</Link>
              ))}
            </details>
          );
        })}
        <Link to="/accesorios">Accesorios</Link>
        {esAdmin && <Link to="/admin/pedidos">Administrar</Link>}
      </nav>

      <p className="cab-sede">
        <MapPin size={20} aria-hidden="true" />
        <span>Recoge en tienda<strong>{SEDE}</strong></span>
      </p>
    </Cajon>
  );
}
