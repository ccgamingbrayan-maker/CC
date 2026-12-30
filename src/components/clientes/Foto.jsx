import { cn } from "../../lib/utils.js";

function iniciales(c) {
  return (c.nombre || c.nickname || "CL").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

export default function Foto({ cliente, grande }) {
  return (
    <span className={cn("cliente-foto", grande && "cliente-foto-grande")} aria-hidden="true">
      {cliente.avatarUrl ? <img src={cliente.avatarUrl} alt="" loading="lazy" /> : iniciales(cliente)}
    </span>
  );
}
