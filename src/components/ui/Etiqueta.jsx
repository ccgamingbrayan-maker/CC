import { cn } from "../../lib/utils.js";

// tono: ok | aviso | mal | info. Sin tono queda neutra.
export default function Etiqueta({ tono, className, ...resto }) {
  return <span className={cn("ui-etiqueta", tono && `ui-etiqueta-${tono}`, className)} {...resto} />;
}
