import { ExternalLink } from "lucide-react";

export default function BuyThisCard({ compra }) {
  if (!compra) return null;

  const tiendas = [
    { nombre: "TCGplayer", moneda: "USD", ...compra.tcgplayer },
    { nombre: "Cardmarket", moneda: "EUR", ...compra.cardmarket },
    { nombre: "Cardhoarder", moneda: "TIX", ...compra.cardhoarder },
  ].filter((t) => t.precio != null && t.precio !== "");

  if (tiendas.length === 0) return null;

  return (
    <section className="ficha-tiendas">
      <h2>Compra esta carta en</h2>
      <ul>
        {tiendas.map((t) => (
          <li key={t.nombre}>
            <a href={t.url ?? undefined} target="_blank" rel="noreferrer">
              {t.nombre}
              <span>{Number(t.precio).toFixed(2)} {t.moneda}{t.url && <ExternalLink size={16} aria-hidden="true" />}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
