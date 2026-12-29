import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/utils.js";
import Boton from "./Boton.jsx";

// Panel que entra desde la izquierda. Como Modal, usa <dialog>: foco, Escape y fondo bloqueado.
export default function Cajon({ titulo, onCerrar, pie, className, children }) {
  const ref = useRef(null);
  const tituloId = useId();

  useEffect(() => {
    const dialogo = ref.current;
    dialogo.showModal();
    return () => dialogo.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={cn("ui-cajon", className)}
      aria-labelledby={tituloId}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCerrar();
      }}
    >
      <div className="ui-cajon-cabeza">
        <h2 id={tituloId}>{titulo}</h2>
        <Boton variante="texto" icono aria-label="Cerrar" onClick={onCerrar}><X size={24} /></Boton>
      </div>
      <div className="ui-cajon-cuerpo">{children}</div>
      {pie && <div className="ui-cajon-pie">{pie}</div>}
    </dialog>
  );
}
