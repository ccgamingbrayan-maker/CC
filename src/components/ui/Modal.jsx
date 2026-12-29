import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import Boton from "./Boton.jsx";

// Usa <dialog>: el navegador se encarga del foco, de Escape y de bloquear lo de atrás.
export default function Modal({ titulo, onCerrar, pie, children }) {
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
      className="ui-modal"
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
