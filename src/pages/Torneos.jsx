import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import Cargando from "../components/Cargando.jsx";
import RepartoPremios from "../components/RepartoPremios.jsx";
import CatalogoPremios from "../components/torneos/CatalogoPremios.jsx";
import FormularioTorneo from "../components/torneos/FormularioTorneo.jsx";
import GestionTorneo from "../components/torneos/GestionTorneo.jsx";
import ImportarTorneo from "../components/torneos/ImportarTorneo.jsx";
import MuroPremios from "../components/torneos/MuroPremios.jsx";
import { ESTADOS_TORNEO, JUEGOS_TORNEO, pesos } from "../components/torneos/util.js";
import Boton from "../components/ui/Boton.jsx";
import Etiqueta from "../components/ui/Etiqueta.jsx";
import Pregunta from "../components/ui/Pregunta.jsx";
import Segmento from "../components/ui/Segmento.jsx";
import {
  listarTorneos,
  guardarTorneo,
  eliminarTorneo,
  guardarParticipante,
  eliminarParticipante,
  calcularMetricasTorneo,
  listarCatalogoPremios,
  guardarProductoCatalogo,
  eliminarProductoCatalogo,
  ajustarStockCatalogo,
  descontarStockCatalogoPorTorneo,
  revertirDescuentoStockCatalogoPorTorneo,
  guardarReparticionPersonalizadaTorneo,
  listarSaldosPremiosTorneo,
  PRECIO_SOBRE_DEFECTO,
  LUGAR_DEFECTO,
  sortearRifaTorneo,
  cargarKitsMensualesBandai,
  listarPrizeWall,
  guardarItemPrizeWall,
  eliminarItemPrizeWall,
  ajustarStockPrizeWall,
  listarCanjesPrizeWall,
  obtenerSaldosCcCoinsJugadores,
  canjearItemPrizeWall,
} from "../lib/torneos.js";
import { KITS_POR_MES, PACKS_POR_KIT, numeroPuesto, repartoDesactualizado } from "../lib/distribucionPremios.js";
import { useAuth } from "../lib/AuthContext.jsx";
import "../estilos/perfil.css";
import "../estilos/admin.css";
import "../estilos/torneos.css";

export default function Torneos() {
  const { user, esAdmin, cargando: cargandoAuth } = useAuth();
  const navigate = useNavigate();

  // BLOQUEO ABSOLUTO: Los clientes o visitantes jamás pueden ver ni gestionar torneos
  useEffect(() => {
    if (!cargandoAuth && !esAdmin) {
      if (user) {
        navigate("/perfil?tab=torneos", { replace: true });
      } else {
        navigate("/login", { replace: true });
      }
    }
  }, [cargandoAuth, esAdmin, user, navigate]);

  const [torneos, setTorneos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");

  // Preguntas y avisos en una ventana: preguntar() espera la respuesta.
  const [pregunta, setPregunta] = useState(null);
  function preguntar(opciones) {
    return new Promise((resolver) => {
      setPregunta({ ...opciones, onResponder: (respuesta) => { setPregunta(null); resolver(respuesta); } });
    });
  }
  const avisar = (texto) => preguntar({ titulo: "No se puede continuar", texto, boton: "Entendido", cancelar: null });

  // Evita que un doble clic repita una acción (por ejemplo, crear dos veces el mismo torneo).
  const ocupadoRef = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  // Devuelve true si la acción terminó bien.
  async function ejecutar(accion, mensajeError) {
    if (ocupadoRef.current) return false;
    ocupadoRef.current = true;
    setOcupado(true);
    try {
      await accion();
      return true;
    } catch (error) {
      avisar(error?.message || mensajeError);
      return false;
    } finally {
      ocupadoRef.current = false;
      setOcupado(false);
    }
  }

  // Cambios rápidos (puestos, pagos, stock): se guardan uno tras otro sin perder ninguno.
  const colaRef = useRef(Promise.resolve());
  function encolar(accion, mensajeError) {
    colaRef.current = colaRef.current.then(accion).catch((error) => {
      avisar(error?.message || mensajeError);
    });
    return colaRef.current;
  }

  // Filtros
  const [filtroJuego, setFiltroJuego] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos"); // "todos" | "proximo" | "en_curso" | "finalizado"
  const [busqueda, setBusqueda] = useState("");

  // Ventanas abiertas
  const [formulario, setFormulario] = useState(null); // { torneo } o { torneo: null } para crear
  const [importacion, setImportacion] = useState(null); // { destino } o { destino: null } para crear
  const [torneoDetalle, setTorneoDetalle] = useState(null);
  const [modalRepartirPremiosAbierto, setModalRepartirPremiosAbierto] = useState(false);
  const [saldosPremios, setSaldosPremios] = useState([]);
  const [errorSaldosPremios, setErrorSaldosPremios] = useState("");

  // Catálogo General de Premios e Inventario
  const [catalogoPremios, setCatalogoPremios] = useState([]);
  const [modalCatalogoAbierto, setModalCatalogoAbierto] = useState(false);
  const [descontandoStock, setDescontandoStock] = useState(false);

  // Apartado de Productos de Premiación
  const [mensajeProdPremio, setMensajeProdPremio] = useState("");

  // Sorteo del sobre reservado para la rifa
  const [sorteandoRifa, setSorteandoRifa] = useState(false);
  const [notifRifa, setNotifRifa] = useState("");

  // Muro de Premios (Prize Wall) & CC Coins
  const [itemsPrizeWall, setItemsPrizeWall] = useState([]);
  const [saldosCcCoins, setSaldosCcCoins] = useState([]);
  const [canjesPrizeWall, setCanjesPrizeWall] = useState([]);
  const [modalPrizeWallAbierto, setModalPrizeWallAbierto] = useState(false);
  useEffect(() => {
    cargarDatos();
  }, []);

  function abrirImportar(destino = null) {
    if (destino?.stockPremiosDescontado) {
      avisar("Devuelve los premios al inventario antes de volver a importar los resultados.");
      return;
    }
    setImportacion({ destino });
  }

  function handleImportar({ juego, fecha, costo, detectados }) {
    const destino = importacion.destino;
    return ejecutar(async () => {
      // A quien ya estaba inscrito solo se le actualizan los resultados, no los pagos ni los premios.
      const clave = (valor) => String(valor || "").trim().toLowerCase();
      const inscritos = destino?.participantes || [];
      const jugadores = detectados.map((p) => {
        const yaInscrito = inscritos.some((i) => (
          (p.bandaiId && i.bandaiId === p.bandaiId) || (clave(p.nickname) && clave(i.nickname) === clave(p.nickname))
        ));
        return yaInscrito ? p : { ...p, montoPagado: costo };
      });

      const guardado = await guardarTorneo(destino
        ? {
          ...destino,
          costoInscripcion: costo,
          participantes: jugadores,
          productosPremios: undefined,
          productoBasePremioId: undefined,
          estado: "finalizado",
        }
        : {
          juego,
          formato: "Estándar Suizo (4 Rondas)",
          fecha,
          lugar: LUGAR_DEFECTO,
          costoInscripcion: costo,
          cupoMaximo: Math.max(jugadores.length, 16),
          premios: "Premiación pendiente de repartir desde el catálogo. Las CC Coins se calculan por victoria; el saldo restante se asigna a productos y sobres.",
          estado: "finalizado",
          notas: `Importado automáticamente desde Bandai TCG+ (${jugadores.length} jugadores). Reparte los premios antes de descontar inventario.`,
          participantes: jugadores,
        });
      setImportacion(null);
      await cargarDatos();
      if (guardado) setTorneoDetalle(guardado);
    }, "No se pudo importar el torneo.");
  }

  async function cargarDatos() {
    setCargando(true);
    try {
      const [dataTorneos, dataCatalogo, dataPW, dataSaldos, dataCanjes] = await Promise.all([
        listarTorneos(),
        listarCatalogoPremios(),
        listarPrizeWall(),
        obtenerSaldosCcCoinsJugadores(),
        listarCanjesPrizeWall(),
      ]);
      setTorneos(dataTorneos);
      setCatalogoPremios(dataCatalogo);
      setItemsPrizeWall(dataPW);
      setSaldosCcCoins(dataSaldos);
      setCanjesPrizeWall(dataCanjes);
      setErrorCarga("");
    } catch (error) {
      setErrorCarga(error?.message || "No se pudieron cargar los torneos.");
    }
    try {
      setSaldosPremios(await listarSaldosPremiosTorneo());
      setErrorSaldosPremios("");
    } catch (error) {
      setSaldosPremios([]);
      setErrorSaldosPremios(error?.message || "No se pudo consultar la caja de saldos.");
    }
    setCargando(false);
  }

  // Actualiza el detalle solo si ese torneo sigue abierto.
  function refrescarDetalle(torneo) {
    if (torneo) setTorneoDetalle((actual) => (actual?.id === torneo.id ? torneo : actual));
  }

  function abrirModalRepartirPremios() {
    if (!torneoDetalle) return;
    if (torneoDetalle.stockPremiosDescontado) {
      avisar("Devuelve los premios al inventario antes de cambiar la premiación.");
      return;
    }

    setModalRepartirPremiosAbierto(true);
  }

  async function handleGuardarReparticion(reparto, productoBaseId) {
    const resultado = await guardarReparticionPersonalizadaTorneo(torneoDetalle.id, reparto, productoBaseId);
    setTorneoDetalle(resultado.torneo);
    setTorneos((prev) => prev.map((torneo) => (
      torneo.id === resultado.torneo.id ? resultado.torneo : torneo
    )));
    setSaldosPremios(resultado.saldos);
    setErrorSaldosPremios("");
    setModalRepartirPremiosAbierto(false);
    setMensajeProdPremio("Premiación guardada. Falta descontarla del inventario.");
    setTimeout(() => setMensajeProdPremio(""), 6000);
  }

  async function handleDescontarStockPremios() {
    if (!torneoDetalle) return;
    if (!torneoDetalle.productosPremios?.length) {
      avisar("Primero reparte y guarda los premios del torneo.");
      return;
    }
    if (repartoVencido && !(await preguntar({
      titulo: "El reparto quedó viejo",
      texto: "Los jugadores, puestos, victorias o el costo cambiaron después de guardar este reparto. ¿Descontarlo del inventario de todos modos?",
      boton: "Descontar",
    }))) return;
    setDescontandoStock(true);
    try {
      const resultado = await descontarStockCatalogoPorTorneo(torneoDetalle.id);
      if (resultado?.error) throw new Error(resultado.error);
      if (resultado?.torneo) {
        setTorneoDetalle(resultado.torneo);
        setTorneos((prev) => prev.map((torneo) => (
          torneo.id === resultado.torneo.id ? resultado.torneo : torneo
        )));
        setCatalogoPremios(resultado.catalogo || await listarCatalogoPremios());
        const detalle = (resultado.itemsDescontados || [])
          .map((item) => `${item.descontado}x ${item.nombre}`)
          .join(", ");
        setMensajeProdPremio(detalle
          ? `Inventario descontado: ${detalle}.`
          : "Inventario descontado.");
        setTimeout(() => setMensajeProdPremio(""), 6000);
      }
    } catch (error) {
      avisar(error?.message || "No se pudo descontar el inventario.");
    } finally {
      setDescontandoStock(false);
    }
  }

  function handleCanjear({ item, jugadorKey, cantidad }) {
    return ejecutar(async () => {
      const res = await canjearItemPrizeWall({ itemId: item.id, jugadorIdentificador: jugadorKey, cantidad });
      if (res.error) throw new Error(res.error);
      await cargarDatos();
    }, "No se pudo registrar el canje.");
  }

  function handleGuardarItemPW(item) {
    return ejecutar(async () => {
      await guardarItemPrizeWall(item);
      await cargarDatos();
    }, "No se pudo guardar el artículo.");
  }

  async function handleEliminarItemPW(item) {
    if (!(await preguntar({ titulo: "Eliminar artículo", texto: `“${item.nombre}” deja de estar en el muro de premios.`, boton: "Eliminar", peligro: true }))) return;
    await ejecutar(async () => {
      await eliminarItemPrizeWall(item.id);
      await cargarDatos();
    }, "No se pudo eliminar el artículo.");
  }

  function handleAjustarStockPW(id, delta) {
    return encolar(async () => {
      await ajustarStockPrizeWall(id, delta);
      await cargarDatos();
    }, "No se pudo ajustar el stock.");
  }

  function handleGuardarTorneo(campos) {
    return ejecutar(async () => {
      const guardado = await guardarTorneo({
        ...(formulario.torneo || {}),
        // Los premios se guardan aparte, desde el reparto.
        productosPremios: undefined,
        productoBasePremioId: undefined,
        ...campos,
      });
      setFormulario(null);
      await cargarDatos();
      refrescarDetalle(guardado);
    }, "No se pudo guardar el torneo.");
  }

  async function handleEliminarTorneo(t) {
    const m = calcularMetricasTorneo(t);
    if (!(await preguntar({
      titulo: "Eliminar torneo",
      texto: `“${t.nombre}” se borra para siempre, con sus ${m.totalInscritos} jugadores y ${pesos(m.totalRecaudado)} recaudados. Se anulan sus cobros y los jugadores pierden las CC Coins de este torneo.`,
      boton: "Eliminar torneo",
      peligro: true,
    }))) return;
    await ejecutar(async () => {
      await eliminarTorneo(t.id);
      if (torneoDetalle?.id === t.id) setTorneoDetalle(null);
      await cargarDatos();
    }, "No se pudo eliminar el torneo.");
  }

  function handleInscribir(participante) {
    return ejecutar(async () => {
      refrescarDetalle(await guardarParticipante(torneoDetalle.id, participante));
      await cargarDatos();
    }, "No se pudo inscribir al jugador.");
  }

  async function handleEditarPremio(p) {
    const torneoId = torneoDetalle.id;
    const texto = await preguntar({
      titulo: `Premio de ${p.nombre}`,
      boton: "Guardar premio",
      campo: { etiqueta: "Premio", valor: p.premioGanado || "" },
    });
    if (texto === null) return;
    await ejecutar(async () => {
      refrescarDetalle(await guardarParticipante(torneoId, { jugadorId: p.jugadorId, premioGanado: texto.trim() }));
      await cargarDatos();
    }, "No se pudo guardar el premio.");
  }

  function handleGuardarResultado(p, cambios) {
    const torneoId = torneoDetalle.id;
    return encolar(async () => {
      refrescarDetalle(await guardarParticipante(torneoId, { jugadorId: p.jugadorId, ...cambios }));
      await cargarDatos();
    }, "No se pudo guardar el resultado del jugador.");
  }

  // --- SORTEO DEL SOBRE RESERVADO PARA LA RIFA ---
  async function handleSortearRifa() {
    if (!torneoDetalle) return;
    setSorteandoRifa(true);
    setNotifRifa("Sorteando entre quienes recibieron máximo un sobre…");

    setTimeout(async () => {
      try {
        const res = await sortearRifaTorneo(torneoDetalle.id);
        if (res.error) {
          avisar(res.error);
          setNotifRifa("");
          return;
        }
        setTorneoDetalle(res.torneo);
        setNotifRifa(`Ganó la rifa ${res.ganador.nickname || res.ganador.nombre}.`);
        await cargarDatos();
        setTimeout(() => setNotifRifa(""), 6000);
      } catch (error) {
        avisar(error?.message || "No se pudo sortear la rifa.");
        setNotifRifa("");
      } finally {
        setSorteandoRifa(false);
      }
    }, 600);
  }

  async function handleRevertirStock() {
    if (!torneoDetalle) return;
    if (!(await preguntar({
      titulo: "Devolver al inventario",
      texto: "Los premios de este torneo vuelven al catálogo de premios.",
      boton: "Devolver",
    }))) return;
    await ejecutar(async () => {
      const res = await revertirDescuentoStockCatalogoPorTorneo(torneoDetalle.id);
      if (res?.error) throw new Error(res.error);
      if (res?.torneo) {
        setTorneoDetalle(res.torneo);
        setTorneos((prev) => prev.map((t) => (t.id === res.torneo.id ? res.torneo : t)));
        const catActualizado = await listarCatalogoPremios();
        setCatalogoPremios(catActualizado);
        if (res.itemsRestaurados?.length > 0) {
          const restTexto = res.itemsRestaurados
            .map((i) => `${i.restaurado} de ${i.nombre} (ahora hay ${i.nuevoStock})`)
            .join(", ");
          setMensajeProdPremio(`Volvieron al inventario: ${restTexto}.`);
        } else {
          setMensajeProdPremio("Los premios volvieron al inventario.");
        }
        setTimeout(() => setMensajeProdPremio(""), 6000);
      }
    }, "No se pudo devolver el inventario.");
  }

  async function handleCargarKitsMensuales() {
    if (!(await preguntar({
      titulo: "Reponer kits de Bandai",
      texto: `Se suman ${KITS_POR_MES} sobres Winner y ${KITS_POR_MES * PACKS_POR_KIT} Tournament Packs a lo que ya hay.`,
      boton: "Sumar kits",
    }))) return;
    await ejecutar(async () => {
      const nuevoCat = await cargarKitsMensualesBandai();
      setCatalogoPremios(nuevoCat);
    }, "No se pudieron cargar los kits.");
  }

  function handleGuardarProducto(item) {
    return ejecutar(async () => {
      await guardarProductoCatalogo(item);
      setCatalogoPremios(await listarCatalogoPremios());
    }, "No se pudo guardar el producto del catálogo.");
  }

  async function handleEliminarProducto(item) {
    if (!(await preguntar({ titulo: "Eliminar producto", texto: `“${item.nombre}” deja de estar en el catálogo de premios.`, boton: "Eliminar", peligro: true }))) return;
    await ejecutar(async () => {
      setCatalogoPremios(await eliminarProductoCatalogo(item.id));
    }, "No se pudo eliminar el producto.");
  }

  function handleAjustarStock(id, delta) {
    return encolar(async () => {
      const res = await ajustarStockCatalogo(id, delta);
      if (res) {
        setCatalogoPremios((prev) =>
          prev.map((item) => (item.id === id ? { ...item, stock: res.stock } : item))
        );
      }
    }, "No se pudo ajustar el stock.");
  }

  async function handleEliminarParticipante(p) {
    if (!torneoDetalle) return;
    if (torneoDetalle.stockPremiosDescontado) {
      avisar("Devuelve los premios al inventario antes de quitar jugadores.");
      return;
    }
    const torneoId = torneoDetalle.id;
    if (!(await preguntar({
      titulo: `Quitar a ${p.nombre}`,
      texto: "Se anulan su cobro y sus pagos de este torneo, y pierde los premios y CC Coins que ganó aquí.",
      boton: "Quitar jugador",
      peligro: true,
    }))) return;
    await ejecutar(async () => {
      refrescarDetalle(await eliminarParticipante(torneoId, p.id));
      await cargarDatos();
    }, "No se pudo quitar al jugador.");
  }

  async function handleCambiarEstadoPago(p, nuevoEstado) {
    if (!torneoDetalle) return;
    const torneoId = torneoDetalle.id;
    const costo = Number(torneoDetalle.costoInscripcion || 0);
    let nuevoPagado = Number(p.montoPagado) || 0;
    if (nuevoEstado === "pagado") nuevoPagado = costo;
    if (nuevoEstado === "debe") nuevoPagado = 0;

    if (nuevoEstado === "abono") {
      const montoSugerido =
        p.estadoPago === "abono" && nuevoPagado > 0
          ? nuevoPagado
          : Math.max(1, Math.floor(costo / 2));
      const leer = (texto) => (/^\d+$/.test(texto.trim()) ? Number(texto) : NaN);
      const escrito = await preguntar({
        titulo: `Abono de ${p.nombre}`,
        boton: "Guardar abono",
        campo: {
          etiqueta: "Total abonado hasta ahora (COP)",
          ayuda: `La inscripción cuesta ${pesos(costo)}.`,
          valor: String(montoSugerido),
          numero: true,
          validar: (texto) => (leer(texto) > 0 && leer(texto) < costo ? "" : `Escribe un valor entero mayor que $0 y menor que ${pesos(costo)}.`),
        },
      });
      if (escrito === null) return;
      nuevoPagado = leer(escrito);
    }

    return encolar(async () => {
      refrescarDetalle(await guardarParticipante(torneoId, { jugadorId: p.jugadorId, montoPagado: nuevoPagado }));
      await cargarDatos();
    }, "No se pudo actualizar el estado de pago.");
  }

  // Filtrado de torneos
  const torneosFiltrados = torneos.filter((t) => {
    if (filtroJuego !== "todos" && t.juego !== filtroJuego) return false;
    if (filtroEstado !== "todos" && t.estado !== filtroEstado) return false;
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      const match =
        (t.nombre || "").toLowerCase().includes(q) ||
        (t.lugar || "").toLowerCase().includes(q) ||
        (t.formato || "").toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  }).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || b.numero - a.numero);

  // Métricas globales
  const metricasGlobales = torneos.reduce(
    (acc, t) => {
      const m = calcularMetricasTorneo(t);
      acc.totalJugadores += m.totalInscritos;
      acc.totalRecaudado += m.totalRecaudado;
      acc.totalDeuda += m.totalDeuda;
      if (t.estado === "proximo" || t.estado === "en_curso") acc.torneosActivos++;
      return acc;
    },
    { torneosActivos: 0, totalJugadores: 0, totalRecaudado: 0, totalDeuda: 0 }
  );
  const saldoActualTorneo = saldosPremios.find((saldo) => saldo.torneoId === torneoDetalle?.id);
  const repartoVencido = !!saldoActualTorneo && !!torneoDetalle
    && repartoDesactualizado(torneoDetalle, saldoActualTorneo.montoCop);
  const totalCajaSaldos = saldosPremios.reduce((total, saldo) => total + saldo.montoCop, 0);

  // Verificación de autenticación y permisos de Administrador tras inicializar todos los hooks
  if (cargandoAuth) {
    return <Cargando texto="Cargando…" />;
  }

  if (!esAdmin) {
    return null;
  }

  const quitarFiltros = () => { setBusqueda(""); setFiltroJuego("todos"); setFiltroEstado("todos"); };

  return (
    <section className="admin">
      <header className="admin-cabeza">
        <h1>Torneos</h1>
        <div className="tor-botones">
          <Boton variante="secundario" onClick={() => setModalCatalogoAbierto(true)}>Catálogo de premios</Boton>
          <Boton variante="secundario" onClick={() => setModalPrizeWallAbierto(true)}>Muro de premios</Boton>
          {torneos.length > 0 && (
            <>
              <Boton variante="secundario" onClick={() => abrirImportar()}>Importar</Boton>
              <Boton onClick={() => setFormulario({ torneo: null })}><Plus size={18} aria-hidden="true" /> Crear torneo</Boton>
            </>
          )}
        </div>
      </header>

      {errorSaldosPremios && <p className="ui-mensaje-mal" role="alert">No se pudo cargar la caja de saldos: {errorSaldosPremios}</p>}

      {(torneos.length > 0 || saldosPremios.length > 0) && (
        <dl className="admin-cifras tor-cifras">
          <div><dt>Activos</dt><dd>{metricasGlobales.torneosActivos}</dd></div>
          <div><dt>Jugadores</dt><dd>{metricasGlobales.totalJugadores}</dd></div>
          <div><dt>Recaudado</dt><dd>{pesos(metricasGlobales.totalRecaudado)}</dd></div>
          <div><dt>Por cobrar</dt><dd>{pesos(metricasGlobales.totalDeuda)}</dd></div>
          <div>
            <dt>Caja de saldos</dt>
            <dd>{pesos(totalCajaSaldos)}</dd>
            {saldosPremios.length > 0 && (
              <dd className="tor-caja">
                <details>
                  <summary>Ver por torneo</summary>
                  <ul>
                    {saldosPremios.map((saldo) => (
                      <li key={saldo.id}><span>{saldo.nombreTorneo}</span><strong>{pesos(saldo.montoCop)}</strong></li>
                    ))}
                  </ul>
                </details>
              </dd>
            )}
          </div>
        </dl>
      )}

      {torneos.length > 0 && (
        <div className="tor-filtros">
          <input type="search" className="ui-control" placeholder="Busca un torneo" aria-label="Buscar torneo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <select className="ui-control" aria-label="Juego" value={filtroJuego} onChange={(e) => setFiltroJuego(e.target.value)}>
            <option value="todos">Todos los juegos</option>
            {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
          </select>
          <Segmento
            etiqueta="Estado"
            activa={filtroEstado}
            onCambiar={setFiltroEstado}
            opciones={[
              { id: "todos", texto: "Todos" },
              { id: "proximo", texto: "Próximos" },
              { id: "en_curso", texto: "En curso" },
              { id: "finalizado", texto: "Finalizados" },
            ]}
          />
        </div>
      )}

      {cargando && torneos.length === 0 ? (
        <Cargando texto="Cargando torneos…" />
      ) : errorCarga ? (
        <div className="admin-vacio">
          <AlertCircle size={40} aria-hidden="true" />
          <h2>No se pudieron cargar los torneos</h2>
          <p>{errorCarga}</p>
          <Boton onClick={cargarDatos}>Reintentar</Boton>
        </div>
      ) : torneos.length === 0 ? (
        <div className="admin-vacio">
          <Trophy size={40} aria-hidden="true" />
          <h2>Crea tu primer torneo</h2>
          <div className="tor-botones">
            <Boton onClick={() => setFormulario({ torneo: null })}>Crear torneo</Boton>
            <Boton variante="secundario" onClick={() => abrirImportar()}>Importar de Bandai</Boton>
          </div>
        </div>
      ) : torneosFiltrados.length === 0 ? (
        <div className="admin-vacio">
          <h2>Ningún torneo coincide</h2>
          <Boton variante="secundario" onClick={quitarFiltros}>Quitar filtros</Boton>
        </div>
      ) : (
        <ul className="tor-lista">
          {torneosFiltrados.map((t) => {
            const m = calcularMetricasTorneo(t);
            const fecha = t.fecha ? new Date(t.fecha) : null;
            const [estado, tono] = ESTADOS_TORNEO[t.estado] ?? [t.estado];
            const ganador = t.estado === "finalizado" && t.participantes.find((p) => numeroPuesto(p.puesto) === 1);
            return (
              <li key={t.id}>
                <button type="button" className="tor-abrir" onClick={() => setTorneoDetalle(t)} aria-label={`Gestionar ${t.nombre}`}>
                  <span className="tor-fecha">
                    <strong>{fecha ? fecha.getDate() : "–"}</strong>
                    {fecha ? fecha.toLocaleDateString("es-CO", { month: "short" }).replace(".", "") : "sin fecha"}
                  </span>
                  <span className="tor-nombre">
                    <strong>{t.nombre}</strong>
                    <span className="cuenta-nota">
                      {[t.juego, t.formato, fecha?.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })].filter(Boolean).join(", ")}
                    </span>
                    {ganador && <span className="cuenta-nota">Ganó {ganador.nickname || ganador.nombre}</span>}
                  </span>
                  <Etiqueta tono={tono}>{estado}</Etiqueta>
                  <span className="tor-dato">
                    <strong>{m.totalInscritos}/{t.cupoMaximo}</strong>
                    <span className="cuenta-nota">jugadores</span>
                  </span>
                  <span className="tor-dato">
                    <strong>{pesos(m.totalRecaudado)}</strong>
                    {m.totalDeuda > 0 ? <span className="tor-debe">deben {pesos(m.totalDeuda)}</span> : <span className="cuenta-nota">recaudado</span>}
                  </span>
                </button>
                <Boton variante="texto" icono title="Editar" aria-label={`Editar ${t.nombre}`} onClick={() => setFormulario({ torneo: t })}><Pencil size={18} /></Boton>
                <Boton variante="texto" icono title="Eliminar" aria-label={`Eliminar ${t.nombre}`} onClick={() => handleEliminarTorneo(t)}><Trash2 size={18} /></Boton>
              </li>
            );
          })}
        </ul>
      )}

      {torneoDetalle && (
        <GestionTorneo
          key={torneoDetalle.id}
          torneo={torneoDetalle}
          catalogo={catalogoPremios}
          saldo={saldoActualTorneo}
          vencido={repartoVencido}
          mensaje={mensajeProdPremio}
          mensajeRifa={notifRifa}
          ocupado={ocupado}
          sorteando={sorteandoRifa}
          descontando={descontandoStock}
          onCerrar={() => setTorneoDetalle(null)}
          onImportar={() => abrirImportar(torneoDetalle)}
          onInscribir={handleInscribir}
          onResultado={handleGuardarResultado}
          onPremio={handleEditarPremio}
          onPago={handleCambiarEstadoPago}
          onQuitar={handleEliminarParticipante}
          onRepartir={abrirModalRepartirPremios}
          onSortear={handleSortearRifa}
          onDescontar={handleDescontarStockPremios}
          onDevolver={handleRevertirStock}
        />
      )}

      {modalRepartirPremiosAbierto && torneoDetalle && (
        <RepartoPremios
          torneo={torneoDetalle}
          catalogo={catalogoPremios}
          guardado={!!saldoActualTorneo}
          vencido={repartoVencido}
          precioReferencia={PRECIO_SOBRE_DEFECTO}
          preguntar={preguntar}
          onCerrar={() => setModalRepartirPremiosAbierto(false)}
          onGuardar={handleGuardarReparticion}
        />
      )}

      {formulario && (
        <FormularioTorneo torneo={formulario.torneo} torneos={torneos} ocupado={ocupado} onCerrar={() => setFormulario(null)} onGuardar={handleGuardarTorneo} />
      )}

      {importacion && (
        <ImportarTorneo destino={importacion.destino} torneos={torneos} catalogo={catalogoPremios} ocupado={ocupado} onCerrar={() => setImportacion(null)} onImportar={handleImportar} />
      )}

      {modalCatalogoAbierto && (
        <CatalogoPremios
          productos={catalogoPremios}
          ocupado={ocupado}
          onCerrar={() => setModalCatalogoAbierto(false)}
          onGuardar={handleGuardarProducto}
          onEliminar={handleEliminarProducto}
          onStock={handleAjustarStock}
          onKits={handleCargarKitsMensuales}
          avisar={avisar}
        />
      )}

      {modalPrizeWallAbierto && (
        <MuroPremios
          articulos={itemsPrizeWall}
          saldos={saldosCcCoins}
          canjes={canjesPrizeWall}
          ocupado={ocupado}
          onCerrar={() => setModalPrizeWallAbierto(false)}
          onGuardar={handleGuardarItemPW}
          onEliminar={handleEliminarItemPW}
          onStock={handleAjustarStockPW}
          onCanjear={handleCanjear}
        />
      )}

      {pregunta && <Pregunta {...pregunta} />}
    </section>
  );
}
