import { Loader2, Search } from "lucide-react";

const FOTO_BASE = "https://www.optcgapi.com/media/static/Card_Images/";

// Cartas encontradas en las bases oficiales. onElegir recibe la carta tocada.
export default function ResultadosCartas({ cartas, buscando, aviso, esElegida, esAlternativa, onElegir }) {
  if (buscando || cartas.length === 0) {
    return (
      <div className="hallazgos-vacio" role="status">
        {buscando ? <Loader2 size={28} className="spinner-icon" aria-hidden="true" /> : <Search size={28} aria-hidden="true" />}
        <p>{buscando ? "Buscando cartas…" : aviso}</p>
      </div>
    );
  }

  return (
    <ul className="hallazgos">
      {cartas.map((c, i) => (
        <li key={c.id || i}>
          <button type="button" aria-pressed={esElegida?.(c)} onClick={() => onElegir(c)}>
            <span className="fila-foto">
              {c.imagen ? (
                <img
                  src={c.imagen}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.target.onerror = null;
                    if (c.numero) e.target.src = `${FOTO_BASE}${c.numero}.jpg`;
                  }}
                />
              ) : "Sin imagen"}
            </span>
            <span className="fila-nombre">{c.nombre}</span>
            {c.set && <span className="cuenta-nota">{c.set}</span>}
            <span className="cuenta-nota">{[c.numero, c.rarity, esAlternativa?.(c) && "Arte alternativo"].filter(Boolean).join(", ")}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
