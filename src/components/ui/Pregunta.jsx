import { useId, useState } from "react";
import Boton from "./Boton.jsx";
import Campo from "./Campo.jsx";
import Modal from "./Modal.jsx";

// Ventana corta que pide confirmar algo. Con `campo` pide un dato y responde con el texto (null si se cancela).
// campo: { etiqueta, ayuda, valor, numero, validar: (texto) => mensaje de error }
export default function Pregunta({ titulo, texto, boton = "Aceptar", cancelar = "Cancelar", peligro, campo, onResponder }) {
  const [valor, setValor] = useState(campo?.valor ?? "");
  const [error, setError] = useState("");
  const formId = useId();
  const salir = () => onResponder(campo ? null : false);

  function aceptar(e) {
    e.preventDefault();
    const falla = campo?.validar?.(valor);
    if (falla) return setError(falla);
    onResponder(campo ? valor : true);
  }

  return (
    <Modal
      titulo={titulo}
      onCerrar={salir}
      pie={
        <>
          {cancelar && <Boton variante="secundario" onClick={salir}>{cancelar}</Boton>}
          <Boton type="submit" form={formId} variante={peligro ? "peligro" : "principal"}>{boton}</Boton>
        </>
      }
    >
      <form id={formId} onSubmit={aceptar} noValidate>
        {texto && <p>{texto}</p>}
        {campo && (
          <Campo
            etiqueta={campo.etiqueta}
            ayuda={campo.ayuda}
            error={error}
            data-foco
            inputMode={campo.numero ? "numeric" : undefined}
            value={valor}
            onChange={(e) => { setValor(e.target.value); setError(""); }}
          />
        )}
      </form>
    </Modal>
  );
}
