import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { describirPremio } from "../../lib/distribucionPremios.js";
import { obtenerTorneosUsuario } from "../../lib/torneos.js";
import Cargando from "../Cargando.jsx";
import Etiqueta from "../ui/Etiqueta.jsx";
import Vacio from "./Vacio.jsx";
import { pesos as cop } from "../../lib/pesos.js";


// Número del puesto a partir de textos como "1", "1° lugar", "Campeón" o "Top 4".
function numeroDePuesto(puesto) {
  const texto = String(puesto ?? "").trim().toLowerCase();
  if (/^campe[oó]n/.test(texto)) return 1;
  const numero = texto.match(/^(?:top )?(\d+)/);
  return numero ? Number(numero[1]) : null;
}

function textoDePuesto(puesto) {
  const numero = numeroDePuesto(puesto);
  if (numero === 1) return "1° lugar, campeón";
  if (/^top/i.test(puesto)) return puesto;
  return numero ? `${numero}° lugar` : puesto || "Participante";
}

function textoDePago({ montoPagado, deuda, estadoPago }) {
  if (estadoPago === "sin_marcar") return "Pago por confirmar";
  if (estadoPago === "pagado" || !deuda) return montoPagado > 0 ? `Pagada, ${cop(montoPagado)}` : "Pagada";
  return estadoPago === "abono" ? `Abonaste ${cop(montoPagado)}, debes ${cop(deuda)}` : `Debes ${cop(deuda)}`;
}

function textoDeFecha(fecha) {
  if (!fecha) return "Fecha por confirmar";
  return new Date(fecha).toLocaleDateString("es-CO", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export default function MisTorneos({ user }) {
  const [torneos, setTorneos] = useState(null);

  useEffect(() => {
    obtenerTorneosUsuario(user).then((data) => setTorneos(data || []));
  }, [user]);

  if (torneos === null) return <Cargando texto="Cargando tus torneos…" />;

  if (torneos.length === 0) {
    return (
      <Vacio Icono={Trophy} titulo="Todavía no tienes torneos">
        <p>Cuando juegues en la tienda, aquí verás tu puesto, tus premios y el pago de la inscripción.</p>
      </Vacio>
    );
  }

  const puestos = torneos.map((t) => numeroDePuesto(t.puesto));
  const deudaTotal = torneos.reduce((suma, t) => suma + (Number(t.deuda) || 0), 0);
  const resumen = [
    ["Jugados", torneos.length],
    ["Ganados", puestos.filter((n) => n === 1).length],
    ["Veces en el top 4", puestos.filter((n) => n && n <= 4).length],
    ["Por pagar", deudaTotal > 0 ? cop(deudaTotal) : "Nada"],
  ];

  return (
    <section className="cuenta-seccion">
      <h1>Torneos</h1>
      <dl className="torneos-resumen">
        {resumen.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}
      </dl>
      {torneos.map((t, i) => <Torneo key={`${t.torneoId || i}-${t.participanteId || i}`} torneo={t} />)}
    </section>
  );
}

function Torneo({ torneo: t }) {
  const productos = Array.isArray(t.productosPremios) ? t.productosPremios : [];
  const gano = Boolean(t.premioGanado || productos.length);
  const primero = numeroDePuesto(t.puesto) === 1;

  return (
    <article className="cuenta-panel">
      <header className="cuenta-cabeza">
        <div>
          <h2>{t.nombreTorneo || "Torneo"}</h2>
          <p className="cuenta-nota">{textoDeFecha(t.fecha)}{t.lugar && `, ${t.lugar}`}</p>
        </div>
        <Etiqueta tono={primero ? "ok" : undefined}>{textoDePuesto(t.puesto)}</Etiqueta>
      </header>
      <dl className="torneo-datos">
        <div><dt>Juego</dt><dd>{t.juego || "One Piece TCG"}</dd></div>
        <div><dt>Inscripción</dt><dd className={t.deuda > 0 ? "torneo-debe" : undefined}>{textoDePago(t)}</dd></div>
        {t.deck && <div><dt>Mazo</dt><dd>{t.deck}</dd></div>}
        {gano && (
          <div className="torneo-premios">
            <dt>Ganaste</dt>
            <dd>
              {t.premioGanado}
              <ul>
                {productos.map((p, i) => (
                  <li key={i}>{p?.imagen && <img src={p.imagen} alt="" loading="lazy" />}{describirPremio(p)}</li>
                ))}
              </ul>
            </dd>
          </div>
        )}
        {!gano && t.premiosTorneo && <div className="torneo-premios"><dt>Premios del torneo</dt><dd>{t.premiosTorneo}</dd></div>}
        {t.notas && <div className="torneo-premios"><dt>Nota de la tienda</dt><dd>{t.notas}</dd></div>}
      </dl>
    </article>
  );
}
