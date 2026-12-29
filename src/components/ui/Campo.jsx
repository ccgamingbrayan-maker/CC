import { useId } from "react";
import { cn } from "../../lib/utils.js";

// como: "input" | "select" | "textarea"
export default function Campo({ etiqueta, ayuda, error, como: Como = "input", id, className, ...resto }) {
  const propio = useId();
  const campoId = id ?? propio;
  const nota = error || ayuda;
  return (
    <div className={cn("ui-campo", className)}>
      <label className="ui-campo-etiqueta" htmlFor={campoId}>{etiqueta}</label>
      <Como
        id={campoId}
        className="ui-control"
        aria-invalid={error ? true : undefined}
        aria-describedby={nota ? `${campoId}-nota` : undefined}
        {...resto}
      />
      {nota && (
        <span id={`${campoId}-nota`} className={error ? "ui-campo-error" : "ui-campo-ayuda"}>{nota}</span>
      )}
    </div>
  );
}
