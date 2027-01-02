import { useState } from "react";
import { MessageCircle, Package, Pencil, Plus, Trash2, Users } from "lucide-react";
import { describirPremio, esKitGratuito, kitsParaTorneo, numeroPuesto, resumirKits, seleccionarSobreBase } from "../../lib/distribucionPremios.js";
import { PRECIO_SOBRE_DEFECTO, calcularMetricasTorneo, obtenerResumenStockTorneo } from "../../lib/torneos.js";
import Boton from "../ui/Boton.jsx";
import Etiqueta from "../ui/Etiqueta.jsx";
import Modal from "../ui/Modal.jsx";
import Pestanas from "../ui/Pestanas.jsx";
import Segmento from "../ui/Segmento.jsx";
import Tabla from "../ui/Tabla.jsx";
import CeldaNumero from "./CeldaNumero.jsx";
import InscribirJugador from "./InscribirJugador.jsx";
import { enlaceWhatsapp } from "../../lib/whatsapp.js";
import { ESTADOS_TORNEO, VALOR_COIN, esSobreEntregado, estimarReparto, obtenerPremiosFisicos, pesos } from "./util.js";

function Jugadores({ torneo, ocupado, onInscribir, onResultado, onPremio, onPago, onPagaronTodos, onQuitar }) {
  const participantes = torneo.participantes || [];
  const costo = Number(torneo.costoInscripcion) || 0;
  const cobro = calcularMetricasTorneo(torneo);

  return (
    <section>
      <header className="tor-cabeza">
        <h3>Tabla de posiciones</h3>
        <Boton onClick={onInscribir}><Plus size={18} aria-hidden="true" /> Inscribir jugador</Boton>
      </header>
      {costo > 0 && participantes.length > 0 && (
        <div className="tor-cobro">
          <dl className="admin-cifras">
            <div><dt>Ya pagaron</dt><dd>{pesos(cobro.totalRecaudado)}</dd></div>
            <div><dt>Te deben</dt><dd>{pesos(cobro.totalDeuda)}</dd></div>
            <div><dt>Sin marcar</dt><dd>{cobro.sinMarcar}</dd></div>
          </dl>
          {cobro.sinMarcar > 0 ? (
            <div className="tor-cobro-falta">
              <p>Marca primero a los que deben o abonan. Después, los demás quedan como pagados de una vez.</p>
              <Boton variante="secundario" disabled={ocupado} onClick={onPagaronTodos}>{cobro.sinMarcar === 1 ? "El que falta pagó" : `Los ${cobro.sinMarcar} que faltan pagaron`}</Boton>
            </div>
          ) : (
            <p className="cuenta-nota">Lo pagado ya está en Finanzas, y lo que deben, en la cuenta de cada cliente.</p>
          )}
        </div>
      )}
      {participantes.length === 0 ? (
        <div className="tor-nada">
          <Users size={36} aria-hidden="true" />
          <p>Todavía no hay jugadores inscritos.</p>
        </div>
      ) : (
        <Tabla
          descripcion="Tabla de posiciones"
          filas={participantes}
          columnas={[
            {
              id: "puesto",
              titulo: "Puesto",
              celda: (p) => <CeldaNumero valor={numeroPuesto(p.puesto)} minimo={1} etiqueta={`Puesto de ${p.nombre}`} onGuardar={(puesto) => onResultado(p, { puesto })} />,
            },
            {
              id: "jugador",
              titulo: "Jugador",
              celda: (p) => (
                <div className="tor-jugador">
                  <span>
                    <strong>{p.nombre}</strong>
                    {[p.bandaiId, p.email, p.notas].filter(Boolean).map((x, i) => <span key={i} className="cuenta-nota">{x}</span>)}
                  </span>
                  {p.telefono && (
                    <Boton como="a" variante="texto" icono href={enlaceWhatsapp(p.telefono)} target="_blank" rel="noreferrer" title={`WhatsApp ${p.telefono}`} aria-label={`WhatsApp de ${p.nombre}`}>
                      <MessageCircle size={18} />
                    </Boton>
                  )}
                </div>
              ),
            },
            {
              id: "wins",
              titulo: "Victorias",
              celda: (p) => (
                <div className="tor-victorias">
                  <CeldaNumero valor={p.wins} etiqueta={`Victorias de ${p.nombre}`} onGuardar={(n) => onResultado(p, { wins: Number(n) || 0 })} />
                  <span className="cuenta-nota">{pesos(p.wins * VALOR_COIN)}</span>
                </div>
              ),
            },
            {
              id: "premio",
              titulo: "Premio",
              celda: (p) => {
                const premios = obtenerPremiosFisicos(p);
                return (
                  <div className="tor-premio">
                    {premios.length > 0 && <ul>{premios.map((x, i) => <li key={i}>{x}</li>)}</ul>}
                    <Boton variante="texto" icono title="Cambiar premio" aria-label={`Cambiar premio de ${p.nombre}`} onClick={() => onPremio(p)}>
                      {premios.length > 0 ? <Pencil size={16} /> : <Plus size={18} />}
                    </Boton>
                  </div>
                );
              },
            },
            {
              id: "pagado",
              titulo: "Pagado",
              celda: (p) => {
                if (p.estadoPago === "sin_marcar") return <span className="cuenta-nota">Sin marcar</span>;
                const debe = Math.max(0, costo - (Number(p.montoPagado) || 0));
                return (
                  <div className="tor-pagado">
                    <span>{pesos(p.montoPagado)}</span>
                    {debe > 0 && <span className="tor-debe">debe {pesos(debe)}</span>}
                    {p.estadoPago === "abono" && <Boton variante="texto" onClick={() => onPago(p, "abono")}>Cambiar abono</Boton>}
                  </div>
                );
              },
            },
            {
              id: "estado",
              titulo: "Pago",
              celda: (p) => (
                <Segmento
                  etiqueta={`Pago de ${p.nombre}`}
                  activa={p.estadoPago}
                  onCambiar={(estado) => onPago(p, estado)}
                  opciones={[{ id: "pagado", texto: "Pagó" }, { id: "abono", texto: "Abono" }, { id: "debe", texto: "Debe" }]}
                />
              ),
            },
            {
              id: "quitar",
              titulo: <span className="tor-oculto">Quitar</span>,
              celda: (p) => <Boton variante="texto" icono title="Quitar del torneo" aria-label={`Quitar a ${p.nombre}`} onClick={() => onQuitar(p)}><Trash2 size={18} /></Boton>,
            },
          ]}
        />
      )}
    </section>
  );
}

function Premios({ torneo, catalogo, calculo, saldo, mensaje, sorteando, sinMarcar, onIrAJugadores, onRepartir, onSortear }) {
  const productos = torneo.productosPremios || [];
  const baseId = torneo.productoBasePremioId;
  const nombreSobre = seleccionarSobreBase(catalogo, baseId, torneo.juego, PRECIO_SOBRE_DEFECTO)?.nombre || "Sobre de tienda";
  const sobresRifa = saldo
    ? productos
      .filter((x) => (x.catalogoId || x.id) === baseId && x.puesto === "rifa")
      .reduce((total, x) => total + (Number(x.cantidad) || 0), 0)
    : calculo.sobresRifa;
  const enPremios = productos.reduce((total, x) => total + Math.max(0, Number(x.valorCop) || 0) * Math.max(0, Number(x.cantidad) || 0), 0);
  const premioDe = (puesto) => {
    if (!saldo) return `${calculo.sobresPorPuesto[puesto] ?? 0}x ${nombreSobre}`;
    return (torneo.participantes || [])
      .flatMap((p) => (numeroPuesto(p.puesto) === puesto ? p.productosPremios || [] : []))
      .filter((x) => x.puesto !== "rifa" && !esKitGratuito(x))
      .map(describirPremio)
      .join(", ");
  };
  const adicional = !saldo && catalogo.find((p) => p.id === torneo.premioAdicionalId);
  const ganador = torneo.ganadorRifa;
  const kits = resumirKits(saldo ? productos : kitsParaTorneo(catalogo, torneo.juego, torneo.participantes || []).productos);

  return (
    <section>
      <header className="tor-cabeza">
        <h3>{saldo ? "Premios asignados" : "Estimación por puesto"}</h3>
        <Boton className="tor-repartir" onClick={onRepartir} disabled={torneo.stockPremiosDescontado || sinMarcar > 0}>Repartir premios</Boton>
      </header>
      {sinMarcar > 0 && (
        <div className="ui-mensaje-aviso tor-cobro-falta">
          <p>Antes de repartir, marca quién pagó, quién debe y quién abonó. {sinMarcar === 1 ? "Falta 1 jugador." : `Faltan ${sinMarcar} jugadores.`}</p>
          <Boton variante="secundario" onClick={onIrAJugadores}>Marcar pagos</Boton>
        </div>
      )}
      <dl className="admin-cifras">
        <div><dt>Pozo para premios</dt><dd>{pesos(calculo.poolRestanteCOP)}</dd></div>
        {saldo && <div><dt>En premios</dt><dd>{pesos(enPremios)}</dd></div>}
        <div><dt>{saldo ? "Saldo en caja" : "Saldo estimado"}</dt><dd>{pesos(saldo ? saldo.montoCop : calculo.saldoRestanteCOP)}</dd></div>
      </dl>
      <ul className="tor-puestos">
        {Array.from({ length: calculo.puestosPremiados }, (_, i) => i + 1).map((puesto) => (
          <li key={puesto}>
            <strong>{puesto}°</strong>
            <span>{premioDe(puesto) || "Sin premio asignado"}</span>
          </li>
        ))}
        {adicional && (
          <li>
            <strong>Extra</strong>
            <span>{adicional.nombre}<span className="cuenta-nota">{calculo.productosSinAsignar.length > 0 || adicional.stock <= 0 ? (adicional.stock > 0 ? "El pozo no alcanza para este premio." : "Está agotado.") : `${adicional.partes} piezas, la más cara para el 1° y así en orden.`}</span></span>
          </li>
        )}
        {kits.length > 0 && (
          <li>
            <strong>Kits</strong>
            <span>{kits.map((k) => <span key={k.id} className="tor-kit">{k.puestos}: {k.nombre}</span>)}</span>
          </li>
        )}
        <li>
          <strong>Rifa</strong>
          {calculo.numJugadores < 5 ? (
            <span>La rifa es desde 5 jugadores.</span>
          ) : sobresRifa <= 0 ? (
            <span>El pozo no alcanza para el sobre de la rifa.</span>
          ) : (
            <>
              <span>
                {ganador ? <>Ganó <b>{ganador.nickname || ganador.nombre}</b></> : sobresRifa === 1 ? "1 sobre" : `${sobresRifa} sobres`}
                <span className="cuenta-nota">Participan quienes recibieron máximo 1 sobre.</span>
              </span>
              <Boton variante="secundario" onClick={onSortear} disabled={sorteando || !saldo}>
                {sorteando ? "Sorteando…" : !saldo ? "Reparte antes de sortear" : ganador ? "Volver a sortear" : "Sortear rifa"}
              </Boton>
            </>
          )}
        </li>
      </ul>
      {mensaje && <p className="ui-mensaje-ok" role="status">{mensaje}</p>}
    </section>
  );
}

function Inventario({ torneo, catalogo, descontando, onDescontar, onDevolver }) {
  const resumen = obtenerResumenStockTorneo(torneo, catalogo);
  const hayPremios = torneo.productosPremios?.length > 0;
  const descontado = torneo.stockPremiosDescontado;

  return (
    <section>
      <header className="tor-cabeza">
        <h3>Premios que salen del inventario</h3>
        {hayPremios && <Etiqueta tono={descontado ? "ok" : "aviso"}>{descontado ? "Descontados" : "Sin descontar"}</Etiqueta>}
      </header>
      {!hayPremios ? (
        <div className="tor-nada">
          <Package size={36} aria-hidden="true" />
          <p>Primero reparte los premios.</p>
        </div>
      ) : (
        <>
          <ul className="tor-productos">
            {resumen.requeridos.map((x) => (
              <li key={x.id}>
                <span className="tor-foto">{x.imagen ? <img src={x.imagen} alt="" /> : <Package size={22} aria-hidden="true" />}</span>
                <span className="tor-producto">
                  <strong>{x.nombre}</strong>
                  <span className="cuenta-nota">{x.detalle}</span>
                </span>
                <span>Se entregan <b>{x.requerido}</b>, hay <b>{x.stockActual}</b></span>
                {!descontado && <Etiqueta tono={x.suficiente ? "ok" : "mal"}>{x.suficiente ? "Alcanza" : "No alcanza"}</Etiqueta>}
              </li>
            ))}
          </ul>
          {descontado ? (
            <Boton variante="secundario" onClick={onDevolver}>Devolver al inventario</Boton>
          ) : (
            <Boton onClick={onDescontar} disabled={descontando || !resumen.todoSuficiente}>{descontando ? "Descontando…" : "Descontar del inventario"}</Boton>
          )}
        </>
      )}
    </section>
  );
}

export default function GestionTorneo({
  torneo, catalogo, saldo, vencido, mensaje, mensajeRifa, ocupado, sorteando, descontando,
  onCerrar, onImportar, onInscribir, onResultado, onPremio, onPago, onPagaronTodos, onQuitar, onRepartir, onSortear, onDescontar, onDevolver,
}) {
  const [tab, setTab] = useState("jugadores");
  const [inscribiendo, setInscribiendo] = useState(false);
  const calculo = estimarReparto(torneo.participantes || [], catalogo, torneo.juego, torneo.costoInscripcion, torneo.productoBasePremioId,
    catalogo.find((p) => p.id === torneo.premioAdicionalId));
  const sobres = saldo
    ? [...(torneo.productosPremios || []).filter((x) => x.puesto === "rifa"), ...(torneo.participantes || []).flatMap((p) => (p.productosPremios || []).filter((x) => x.puesto !== "rifa"))].filter(esSobreEntregado).reduce((total, x) => total + (Number(x.cantidad) || 0), 0)
    : calculo.totalSobresTienda;
  const [estado, tono] = ESTADOS_TORNEO[torneo.estado] ?? [torneo.estado];
  const fecha = torneo.fecha
    ? new Date(torneo.fecha).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })
    : "Fecha por definir";

  return (
    <Modal titulo={torneo.nombre} className="ui-modal-grande tor-gestion" onCerrar={onCerrar}>
      <div className="tor-datos">
        <p>
          <Etiqueta tono={tono}>{estado}</Etiqueta>
          <span>{[torneo.juego, fecha, torneo.lugar].filter(Boolean).join(", ")}</span>
        </p>
        <Boton variante="secundario" onClick={onImportar}>Importar resultados</Boton>
      </div>
      <dl className="admin-cifras">
        <div><dt>Inscripción</dt><dd>{pesos(torneo.costoInscripcion)}</dd></div>
        <div><dt>Inscritos</dt><dd>{calculo.numJugadores}</dd></div>
        <div><dt>Si todos pagan</dt><dd>{pesos(calculo.totalInscripcionCOP)}</dd></div>
        <div><dt>CC Coins</dt><dd>{calculo.totalWins} ({pesos(calculo.montoCcCoinsCOP)})</dd></div>
        <div><dt>Sobres</dt><dd>{sobres}</dd></div>
        <div><dt>Reparto</dt><dd>{vencido ? "Repetir" : saldo ? "Guardado" : "Pendiente"}</dd></div>
      </dl>

      {vencido && <p className="ui-mensaje-aviso" role="status">El torneo cambió después de repartir. Vuelve a repartir los premios.</p>}
      {mensaje && <p className="ui-mensaje-ok" role="status">{mensaje}</p>}

      <Pestanas
        etiqueta="Gestión del torneo"
        activa={tab}
        onCambiar={setTab}
        opciones={[
          { id: "jugadores", texto: `Jugadores (${torneo.participantes?.length || 0})` },
          { id: "premios", texto: "Premios y rifa" },
          { id: "inventario", texto: "Inventario" },
        ]}
      />
      {tab === "jugadores" && (
        <Jugadores torneo={torneo} ocupado={ocupado} onPagaronTodos={onPagaronTodos} onInscribir={() => setInscribiendo(true)} onResultado={onResultado} onPremio={onPremio} onPago={onPago} onQuitar={onQuitar} />
      )}
      {tab === "premios" && (
        <Premios torneo={torneo} catalogo={catalogo} calculo={calculo} saldo={saldo} mensaje={mensajeRifa} sorteando={sorteando} sinMarcar={calcularMetricasTorneo(torneo).sinMarcar} onIrAJugadores={() => setTab("jugadores")} onRepartir={onRepartir} onSortear={onSortear} />
      )}
      {tab === "inventario" && <Inventario torneo={torneo} catalogo={catalogo} descontando={descontando} onDescontar={onDescontar} onDevolver={onDevolver} />}

      {inscribiendo && (
        <InscribirJugador costo={Number(torneo.costoInscripcion) || 0} ocupado={ocupado} onCerrar={() => setInscribiendo(false)} onInscribir={onInscribir} />
      )}
    </Modal>
  );
}
