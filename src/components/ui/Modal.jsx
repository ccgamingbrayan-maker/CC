import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/utils.js";
import Boton from "./Boton.jsx";

// Usa <dialog>: el navegador se encarga del foco, de Escape y de bloquear lo de atrás.
// Con data-foco en un campo, la ventana abre con el cursor ahí.
export default function Modal({ titulo, onCerrar, pie, className, children }) {
  const ref = useRef(null);
  const tituloId = useId();

  useEffect(() => {
    const dialogo = ref.current;
    dialogo.showModal();
    dialogo.querySelector("[data-foco]")?.focus();
    return () => dialogo.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={cn("ui-modal", className)}
      aria-labelledby={tituloId}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCerrar();
      }}
    >
      <div className="ui-modal-cabeza">
        <h2 id={tituloId}>{titulo}</h2>
        <Boton variante="texto" icono aria-label="Cerrar" onClick={onCerrar}><X size={20} /></Boton>
      </div>
      <div className="ui-modal-cuerpo">{children}</div>
      {pie && <div className="ui-modal-pie">{pie}</div>}
    </dialog>
  );
}
