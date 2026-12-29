import { cn } from "../../lib/utils.js";

// variante: principal | secundario | texto | peligro.
// `como` permite usar Link o "a" con la misma apariencia.
export default function Boton({ como: Como = "button", variante = "principal", ancho, icono, className, ...resto }) {
  const tipo = Como === "button" ? { type: "button" } : null;
  return (
    <Como
      {...tipo}
      className={cn("ui-boton", `ui-boton-${variante}`, ancho && "ui-boton-ancho", icono && "ui-boton-icono", className)}
      {...resto}
    />
  );
}
