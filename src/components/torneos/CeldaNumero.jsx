import { useState } from "react";

// Número editable en la tabla: guarda al salir del campo o con Enter.
export default function CeldaNumero({ valor, etiqueta, minimo = 0, onGuardar }) {
  const [borrador, setBorrador] = useState(null);
  const actual = String(valor ?? "");

  async function confirmar() {
    if (borrador === null) return;
    const nuevo = borrador.trim();
    if (nuevo !== actual && (nuevo === "" || (/^\d+$/.test(nuevo) && Number(nuevo) >= minimo))) await onGuardar(nuevo);
    setBorrador(null);
  }

  return (
    <input
      type="number"
      min={minimo}
      step="1"
      className="ui-control tor-numero"
      aria-label={etiqueta}
      title={etiqueta}
      placeholder="–"
      value={borrador ?? actual}
      onChange={(e) => setBorrador(e.target.value)}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setBorrador(null);
      }}
    />
  );
}
