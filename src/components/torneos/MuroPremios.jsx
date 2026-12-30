import { useState } from "react";
import { Package, Plus, Trash2, Trophy } from "lucide-react";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Cantidad from "../ui/Cantidad.jsx";
import Modal from "../ui/Modal.jsx";
import Pestanas from "../ui/Pestanas.jsx";
import Tabla from "../ui/Tabla.jsx";
import { VALOR_COIN, pesos } from "./util.js";

const CATEGORIAS = ["Playmats", "Fundas / Sleeves", "Deck Boxes", "Cartas Promo", "Accesorios", "Sobres"];

function FormularioArticulo({ ocupado, onCerrar, onGuardar }) {
  const [form, setForm] = useState({ nombre: "", categoria: "Accesorios", costo: "10", stock: "5", imagen: "", descripcion: "" });
  const campo = (id) => ({ value: form[id], onChange: (e) => setForm({ ...form, [id]: e.target.value }) });

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    const { costo, ...resto } = form;
    if (await onGuardar({ ...resto, costoCcCoins: costo })) onCerrar();
  }

  return (
    <Modal
      titulo="Nuevo artículo"
      className="ui-modal-media"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-articulo" disabled={ocupado}>Agregar artículo</Boton>
        </>
      }
    >
      <form id="form-articulo" className="tor-formulario" onSubmit={guardar}>
        <Campo className="tor-ancho" etiqueta="Nombre" required data-foco {...campo("nombre")} />
        <Campo etiqueta="Precio en CC Coins" type="number" min="1" required {...campo("costo")} />
        <Campo etiqueta="Stock" type="number" min="0" required {...campo("stock")} />
        <Campo etiqueta="Categoría" como="select" {...campo("categoria")}>
          {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
        </Campo>
        <Campo etiqueta="Enlace de la imagen (opcional)" type="url" {...campo("imagen")} />
        <Campo className="tor-ancho" etiqueta="Descripción (opcional)" {...campo("descripcion")} />
      </form>
    </Modal>
  );
}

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

export default function MuroPremios({ articulos, saldos, canjes, ocupado, onCerrar, onGuardar, onEliminar, onStock, onCanjear }) {
  const [tab, setTab] = useState("articulos");
  const [busqueda, setBusqueda] = useState("");
  const [nuevo, setNuevo] = useState(false);
  const [canjeando, setCanjeando] = useState(null);
  const [jugador, setJugador] = useState(null); // el que se eligió desde Saldos
  const [mensaje, setMensaje] = useState("");
  const q = busqueda.trim().toLowerCase();
  const coincide = (...textos) => !q || textos.some((t) => String(t || "").toLowerCase().includes(q));
  const sumar = (campo) => saldos.reduce((total, j) => total + j[campo], 0);
  const visibles = articulos.filter((x) => coincide(x.nombre, x.categoria, x.descripcion));

  async function canjear(datos) {
    if (!(await onCanjear(datos))) return;
    setMensaje(`Canje registrado: ${datos.cantidad} de ${datos.item.nombre} por ${datos.total} CC Coins.`);
    setCanjeando(null);
    setJugador(null);
  }

  return (
    <Modal titulo="Muro de premios" className="ui-modal-grande" onCerrar={onCerrar}>
      {mensaje && <p className="ui-mensaje-ok" role="status">{mensaje}</p>}
      <Pestanas
        etiqueta="Muro de premios"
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
          {tab === "articulos" && <Boton onClick={() => setNuevo(true)}><Plus size={18} aria-hidden="true" /> Nuevo artículo</Boton>}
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
          {visibles.length === 0 ? (
            <div className="tor-nada">
              <Package size={36} aria-hidden="true" />
              <p>{articulos.length === 0 ? "Todavía no hay artículos para canjear." : "Ningún artículo coincide."}</p>
            </div>
          ) : (
            <ul className="tor-productos">
              {visibles.map((x) => (
                <li key={x.id}>
                  <span className="tor-foto">{x.imagen ? <img src={x.imagen} alt="" loading="lazy" /> : <Package size={22} aria-hidden="true" />}</span>
                  <span className="tor-producto">
                    <strong>{x.nombre}</strong>
                    <span className="cuenta-nota">{x.categoria}</span>
                    {x.descripcion && <span className="cuenta-nota">{x.descripcion}</span>}
                  </span>
                  <span className="tor-valor">
                    <b>{x.costoCcCoins} CC Coins</b>
                    <span className="cuenta-nota">{pesos(x.costoCcCoins * VALOR_COIN)}</span>
                  </span>
                  <Cantidad valor={x.stock} minimo={0} etiqueta={`Stock de ${x.nombre}`} onCambiar={(delta) => onStock(x.id, delta)} />
                  <span className="tor-botones">
                    <Boton variante="secundario" disabled={x.stock <= 0} onClick={() => setCanjeando(x)}>{x.stock > 0 ? "Canjear" : "Agotado"}</Boton>
                    <Boton variante="texto" icono title="Eliminar" aria-label={`Eliminar ${x.nombre}`} onClick={() => onEliminar(x)}><Trash2 size={18} /></Boton>
                  </span>
                </li>
              ))}
            </ul>
          )}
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

      {nuevo && <FormularioArticulo ocupado={ocupado} onCerrar={() => setNuevo(false)} onGuardar={onGuardar} />}
      {canjeando && (
        <Canje articulo={canjeando} saldos={saldos} jugadorInicial={jugador?.key ?? ""} ocupado={ocupado} onCerrar={() => setCanjeando(null)} onCanjear={canjear} />
      )}
    </Modal>
  );
}
