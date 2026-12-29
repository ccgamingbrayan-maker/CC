import { Minus, Plus } from "lucide-react";

// Botones de menos y más con la cantidad en medio.
export default function Cantidad({ valor, onCambiar, minimo = 1, maximo = Infinity, etiqueta = "Cantidad" }) {
  return (
    <div className="ui-cantidad" role="group" aria-label={etiqueta}>
      <button type="button" aria-label="Menos" onClick={() => onCambiar(-1)} disabled={valor <= minimo}>
        <Minus size={16} />
      </button>
      <output aria-live="polite">{valor}</output>
      <button type="button" aria-label="Más" onClick={() => onCambiar(1)} disabled={valor >= maximo}>
        <Plus size={16} />
      </button>
    </div>
  );
}
