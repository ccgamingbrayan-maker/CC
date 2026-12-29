import { useRef } from "react";

// opciones: [{ id, texto }]
export default function Pestanas({ opciones, activa, onCambiar, etiqueta }) {
  const lista = useRef(null);

  function mover(e) {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!paso) return;
    e.preventDefault();
    const i = opciones.findIndex((o) => o.id === activa);
    const nueva = (i + paso + opciones.length) % opciones.length;
    onCambiar(opciones[nueva].id);
    lista.current.children[nueva].focus();
  }

  return (
    <div className="ui-pestanas" role="tablist" aria-label={etiqueta} ref={lista} onKeyDown={mover}>
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          className="ui-pestana"
          aria-selected={o.id === activa}
          tabIndex={o.id === activa ? 0 : -1}
          onClick={() => onCambiar(o.id)}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}
