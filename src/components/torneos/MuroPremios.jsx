import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { Package, Trophy } from "lucide-react";
import { agruparMuro } from "../../lib/muro.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Modal from "../ui/Modal.jsx";
import Pestanas from "../ui/Pestanas.jsx";
import Tabla from "../ui/Tabla.jsx";
import { VALOR_COIN, pesos } from "./util.js";

function Canje({ articulo, saldos, jugadorInicial, ocupado, onCerrar, onCanjear }) {
  const [jugadorKey, setJugadorKey] = useState(jugadorInicial);
  const [cantidad, setCantidad] = useState("1");
  const unidades = Math.max(1, parseInt(cantidad, 10) || 1);
  const total = articulo.costoCcCoins * unidades;

  return (
    <Modal
      titulo={`Canjear ${articulo.nombre}`}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-canje" disabled={ocupado || !jugadorKey}>Canjear por {total} CC Coins</Boton>
        </>
      }
    >
      <form
        id="form-canje"
        className="tor-formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (jugadorKey) onCanjear({ item: articulo, jugadorKey, cantidad: unidades, total });
        }}
      >
        <Campo className="tor-ancho" etiqueta="Jugador" como="select" required value={jugadorKey} onChange={(e) => setJugadorKey(e.target.value)}>
          <option value="">Elige un jugador</option>
          {saldos.map((j) => (
            <option key={j.key} value={j.key} disabled={j.saldoActualCoins < total}>
              {j.nombre}, tiene {j.saldoActualCoins}{j.saldoActualCoins < total ? " (no le alcanza)" : ""}
            </option>
          ))}
        </Campo>
        <Campo
          className="tor-ancho"
          etiqueta="Cantidad"
          ayuda={`Cada uno cuesta ${articulo.costoCcCoins} CC Coins (${pesos(articulo.costoCcCoins * VALOR_COIN)}). Hay ${articulo.stock}.`}
          type="number"
          min="1"
          max={articulo.stock}
          required
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
        />
      </form>
    </Modal>
  );
}

export default function MuroPremios({ articulos, saldos, canjes, ocupado, onCerrar, onCanjear }) {
  const [tab, setTab] = useState("articulos");
  const [busqueda, setBusqueda] = useState("");
  const [seccion, setSeccion] = useState("");
  const [canjeando, setCanjeando] = useState(null);
  const [jugador, setJugador] = useState(null); // el que se eligió desde Saldos
  const [mensaje, setMensaje] = useState("");
  const q = busqueda.trim().toLowerCase();
  const coincide = (...textos) => !q || textos.some((t) => String(t || "").toLowerCase().includes(q));
  const sumar = (campo) => saldos.reduce((total, j) => total + j[campo], 0);
  const visibles = articulos.filter((x) => coincide(x.nombre, x.categoria, x.coleccion, x.descripcion));
  const secciones = agruparMuro(articulos).map((s) => s.nombre);
  const grupos = agruparMuro(visibles).filter((s) => !seccion || s.nombre === seccion);

  async function canjear(datos) {
    if (!(await onCanjear(datos))) return;
    setMensaje(`Canje registrado: ${datos.cantidad} de ${datos.item.nombre} por ${datos.total} CC Coins.`);
    setCanjeando(null);
    setJugador(null);
  }

  return (
    <Modal titulo="Prize wall" className="ui-modal-grande" onCerrar={onCerrar}>
      {mensaje && <p className="ui-mensaje-ok" role="status">{mensaje}</p>}
      <Pestanas
        etiqueta="Prize wall"
        activa={tab}
        onCambiar={setTab}
        opciones={[
          { id: "articulos", texto: `Artículos (${articulos.length})` },
          { id: "saldos", texto: `Saldos (${saldos.length})` },
          { id: "canjes", texto: `Canjes (${canjes.length})` },
        ]}
      />
      {(tab === "articulos" || (tab === "saldos" && saldos.length > 0)) && (
        <div className="tor-filtros">
          <input
            type="search"
            className="ui-control"
            aria-label={tab === "saldos" ? "Buscar jugador" : "Buscar artículo"}
            placeholder={tab === "saldos" ? "Busca un jugador" : "Busca un artículo"}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          {tab === "articulos" && (
            <select className="ui-control" aria-label="Sección" value={seccion} onChange={(e) => setSeccion(e.target.value)}>
              <option value="">Todas las secciones</option>
              {secciones.map((s) => <option key={s}>{s}</option>)}
            </select>
          )}
          {tab === "articulos" && <Boton como={Link} variante="secundario" to="/admin/inventario?ver=muro">Cambiar en Inventario</Boton>}
        </div>
      )}

      {tab === "articulos" && (
        <>
          {jugador && (
            <p className="ui-mensaje-info tor-canjeador">
              <span>Elige qué canjea {jugador.nombre}. Tiene {jugador.saldoActualCoins} CC Coins.</span>
              <Boton variante="texto" onClick={() => setJugador(null)}>Cancelar</Boton>
            </p>
          )}
          {grupos.length === 0 ? (
            <div className="tor-nada">
              <Package size={36} aria-hidden="true" />
              <p>{articulos.length === 0 ? "Todavía no hay artículos para canjear." : "Ningún artículo coincide."}</p>
            </div>
          ) : grupos.map((g) => (
            <Fragment key={g.nombre}>
              <h3 className="tor-seccion">{g.nombre} <span>{g.productos.length}</span></h3>
              <ul className="tor-productos tor-muro">
                {g.productos.map((x) => (
                  <li key={x.id}>
                    <span className="tor-foto">{x.imagen ? <img src={x.imagen} alt="" loading="lazy" /> : <Package size={22} aria-hidden="true" />}</span>
                    <span className="tor-producto">
                      <strong>{x.nombre}</strong>
                      {x.descripcion && <span className="cuenta-nota">{x.descripcion}</span>}
                    </span>
                    <span className="tor-valor">
                      <b>{x.costoCcCoins} CC Coins</b>
                      <span className="cuenta-nota">{pesos(x.costoCcCoins * VALOR_COIN)}</span>
                    </span>
                    <span className="tor-quedan">{x.stock === 1 ? "Queda" : "Quedan"} <b>{x.stock}</b></span>
                    <span className="tor-botones">
                      <Boton variante="secundario" disabled={x.stock <= 0} onClick={() => setCanjeando(x)}>{x.stock > 0 ? "Canjear" : "Agotado"}</Boton>
                    </span>
                  </li>
                ))}
              </ul>
            </Fragment>
          ))}
        </>
      )}

      {tab === "saldos" && (saldos.length === 0 ? (
        <div className="tor-nada">
          <Trophy size={36} aria-hidden="true" />
          <p>Todavía nadie ha ganado CC Coins.</p>
        </div>
      ) : (
        <>
          <dl className="admin-cifras">
            <div><dt>Ganadas por victorias</dt><dd>{sumar("totalGanadoCoins")} CC Coins</dd></div>
            <div><dt>Sin canjear</dt><dd>{sumar("saldoActualCoins")} CC Coins</dd></div>
          </dl>
          <Tabla
            descripcion="Saldos de CC Coins"
            claveFila={(j) => j.key}
            filas={saldos.filter((j) => coincide(j.nombre, j.nickname, j.bandaiId, j.email))}
            columnas={[
              {
                id: "jugador",
                titulo: "Jugador",
                celda: (j) => (
                  <div className="tor-jugador">
                    <span>
                      <strong>{j.nombre}</strong>
                      <span className="cuenta-nota">{[j.nickname && `@${j.nickname}`, j.bandaiId].filter(Boolean).join(", ")}</span>
                      {j.email && <span className="cuenta-nota">{j.email}</span>}
                    </span>
                  </div>
                ),
              },
              { id: "torneosJugados", titulo: "Torneos", numero: true },
              { id: "totalWins", titulo: "Victorias", numero: true },
              { id: "totalGanadoCoins", titulo: "Ganadas", numero: true },
              { id: "totalCanjeadoCoins", titulo: "Canjeadas", numero: true },
              { id: "saldo", titulo: "Saldo", numero: true, celda: (j) => <span className="tor-pagado"><strong>{j.saldoActualCoins}</strong><span className="cuenta-nota">{pesos(j.saldoActualCOP)}</span></span> },
              { id: "canjear", titulo: <span className="tor-oculto">Canjear</span>, celda: (j) => <Boton variante="secundario" onClick={() => { setJugador(j); setBusqueda(""); setTab("articulos"); }}>Canjear</Boton> },
            ]}
          />
        </>
      ))}

      {tab === "canjes" && (canjes.length === 0 ? (
        <div className="tor-nada">
          <Trophy size={36} aria-hidden="true" />
          <p>Todavía no hay canjes.</p>
        </div>
      ) : (
        <Tabla
          descripcion="Canjes"
          filas={canjes}
          columnas={[
            { id: "fecha", titulo: "Fecha", celda: (c) => new Date(c.fecha).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) },
            { id: "jugadorNombre", titulo: "Jugador" },
            { id: "itemNombre", titulo: "Artículo" },
            { id: "cantidad", titulo: "Cantidad", numero: true },
            { id: "costoTotalCoins", titulo: "CC Coins", numero: true },
            { id: "cop", titulo: "Valor (COP)", numero: true, celda: (c) => pesos(c.equivalenteTotalCOP || c.costoTotalCoins * VALOR_COIN) },
          ]}
        />
      ))}

      {canjeando && (
        <Canje articulo={canjeando} saldos={saldos} jugadorInicial={jugador?.key ?? ""} ocupado={ocupado} onCerrar={() => setCanjeando(null)} onCanjear={canjear} />
      )}
    </Modal>
  );
}
