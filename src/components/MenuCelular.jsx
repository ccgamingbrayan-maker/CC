import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, MapPin, X } from "lucide-react";
import { SEDE } from "../lib/tienda.js";

// Menú que entra desde la izquierda en pantallas angostas.
export default function MenuCelular({ juegos, sets, esAdmin, onCerrar }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialogo = ref.current;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="cab-cajon"
      aria-label="Menú"
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === ref.current || e.target.closest("a")) onCerrar();
      }}
    >
      <div className="cab-cajon-cabeza">
        <strong>Menú</strong>
        <button type="button" className="cab-icono" aria-label="Cerrar menú" onClick={onCerrar}><X size={24} /></button>
      </div>

      <nav aria-label="Menú">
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
    </dialog>
  );
}
