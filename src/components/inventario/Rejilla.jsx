import { cn } from "../../lib/utils.js";

const TASA = 3500;
export const enPesos = (usd) => Math.round(Number(usd) * TASA);

// Productos para elegir uno. productos: [{ clave, imagen, nombre, notas: [texto], usd, elegido, alternativa }]
export default function Rejilla({ productos, tamano = "medio", onElegir }) {
  return (
    <ul className={cn("hallazgos", `hallazgos-${tamano}`)}>
      {productos.map((p, i) => (
        <li key={p.clave ?? i}>
          <button type="button" aria-pressed={p.elegido} onClick={() => onElegir(i)}>
            <span className="fila-foto">
              {p.imagen ? (
                <img
                  src={p.imagen}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.target.onerror = null;
                    if (p.alternativa) e.target.src = p.alternativa;
                  }}
                />
              ) : "Sin imagen"}
            </span>
            <span className="fila-nombre">{p.nombre}</span>
            {p.notas.filter(Boolean).map((n) => <span key={n} className="cuenta-nota">{n}</span>)}
            <strong>{p.usd ? `US$ ${Number(p.usd).toFixed(2)}` : "Sin precio de referencia"}</strong>
            {p.usd ? <span className="cuenta-nota">cerca de ${enPesos(p.usd).toLocaleString("es-CO")}</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
