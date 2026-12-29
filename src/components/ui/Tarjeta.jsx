import { cn } from "../../lib/utils.js";

export default function Tarjeta({ como: Como = "div", className, ...resto }) {
  return <Como className={cn("ui-tarjeta", className)} {...resto} />;
}
