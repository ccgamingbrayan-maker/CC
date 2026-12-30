import { Check, Copy, Trash2 } from "lucide-react";
import Boton from "../ui/Boton.jsx";

function buscarLider({ lider, cartas = [] }) {
  const esLider = (c) => [c.tipo, c.rareza, c.categoria].some((v) => ["LEADER", "L"].includes((v || "").toUpperCase()));
  return lider || cartas?.find(esLider) || cartas?.[0];
}

export default function TarjetaMazo({ deck, copiado, onAbrir, onCopiar, onEliminar }) {
  const lider = buscarLider(deck);
  const foto = lider?.imagenActiva || lider?.versiones?.normal?.imagen || lider?.imagen || lider?.image_url;
  const total = (deck.cartas || []).reduce((suma, c) => suma + (c.cantidad || 1), 0);
  const fecha = new Date(deck.creado_en).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });

  return (
    <li>
      <button type="button" className="mazos-abrir" onClick={onAbrir}>
        <span className="fila-foto">{foto ? <img src={foto} alt="" loading="lazy" /> : "Sin líder"}</span>
        <span className="fila-nombre">{deck.nombre}</span>
        {lider?.nombre && <span className="cuenta-nota">{lider.nombre}</span>}
        <span className="cuenta-nota">{total} cartas, creado el {fecha}</span>
      </button>
      <div>
        <Boton variante="secundario" onClick={onCopiar}>
          {copiado ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          {copiado ? "Copiada" : "Copiar lista"}
        </Boton>
        <Boton variante="texto" icono aria-label={`Eliminar mazo: ${deck.nombre}`} title="Eliminar" onClick={onEliminar}><Trash2 size={18} /></Boton>
      </div>
    </li>
  );
}
