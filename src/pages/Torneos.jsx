import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import Cargando from "../components/Cargando.jsx";
import {
  Trophy,
  Calendar,
  MapPin,
  Users,
  Plus,
  Clock,
  Sparkles,
  Search,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  X,
  Layers,
  MessageCircle,
  Check,
  TrendingUp,
  CreditCard,
  Award,
  Coins,
  Mail,
  UserCheck,
  Camera,
  RefreshCw,
  Gift,
  Package,
  Minus,
} from "lucide-react";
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
  obtenerResumenStockTorneo,
  guardarReparticionPersonalizadaTorneo,
  listarSaldosPremiosTorneo,
  PRECIO_SOBRE_DEFECTO,
  COSTO_INSCRIPCION_DEFECTO,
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
  PRIZE_WALL_ITEMS_INICIALES,
} from "../lib/torneos.js";
import {
  parsearTextoBandai,
  EJEMPLO_BANDAI_TEXTO,
} from "../lib/bandaiParser.js";
import {
  calcularReparticionPersonalizada,
  describirPremio,
  esSobreBaseElegible,
  etiquetaPuesto,
  kitsParaTorneo,
  numeroPuesto,
  ordenarParticipantesPorPuesto,
  repartoDesactualizado,
  seleccionarSobreBase,
} from "../lib/distribucionPremios.js";
import { WHATSAPP_TIENDA } from "../lib/tienda.js";
import { useAuth } from "../lib/AuthContext.jsx";

const JUEGOS_FILTRO = [
  { id: "todos", label: "Todos los juegos", badge: "ALL" },
  { id: "One Piece TCG", label: "One Piece TCG", badge: "OP TCG" },
  { id: "Riftbound TCG", label: "Riftbound TCG", badge: "RIFT" },
];

function obtenerPremiosFisicos(participante) {
  const texto = String(participante.premioGanado || "")
    .replace(/(?:🪙\s*)?\d+\s*CC Coins?(?:\s*\([^)]*\))?/gi, "")
    .replace(/^\s*\+\s*|\s*\+\s*$/g, "")
    .trim();
  if (texto) return texto.split(/\r?\n|\s+\+\s+/).map((premio) => premio.trim()).filter(Boolean);

  return (participante.productosPremios || []).map(describirPremio);
}

function fechaLocalAhora() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

// Los celulares colombianos tienen 10 dígitos; si ya viene con indicativo se respeta.
function enlaceWhatsapp(telefono) {
  const digitos = String(telefono || "").replace(/\D/g, "");
  return `https://wa.me/${digitos.length === 10 ? `57${digitos}` : digitos}`;
}

// Mismo cálculo del reparto real, sin productos elegidos: así la estimación coincide.
function estimarReparto(participantes, catalogo, juego, costo, sobreBaseId = null) {
  const sobre = seleccionarSobreBase(catalogo, sobreBaseId, juego, PRECIO_SOBRE_DEFECTO);
  return calcularReparticionPersonalizada({
    participantes,
    productoSobre: sobre || { id: "sobre-estimado", nombre: "Sobre de tienda", valorCop: PRECIO_SOBRE_DEFECTO },
    costoInscripcion: costo,
  });
}

// Número editable en la tabla: guarda al salir del campo o con Enter.
function CeldaNumero({ valor, etiqueta, className = "", minimo = 0, onGuardar }) {
  const [borrador, setBorrador] = useState(null);
  const actual = String(valor ?? "");

  async function confirmar() {
    if (borrador === null) return;
    const nuevo = borrador.trim();
    if (nuevo !== actual && (nuevo === "" || (/^\d+$/.test(nuevo) && Number(nuevo) >= minimo))) await onGuardar(nuevo);
    setBorrador(null);
  }

  return (
    <input
      type="number"
      min={minimo}
      step="1"
      className={`celda-numero ${className}`}
      aria-label={etiqueta}
      title={etiqueta}
      placeholder="–"
      value={borrador ?? actual}
      onChange={(e) => setBorrador(e.target.value)}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setBorrador(null);
      }}
    />
  );
}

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

  // Evita que un doble clic repita una acción (por ejemplo, crear dos veces el mismo torneo).
  const ocupadoRef = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  async function ejecutar(accion, mensajeError) {
    if (ocupadoRef.current) return;
    ocupadoRef.current = true;
    setOcupado(true);
    try {
      await accion();
    } catch (error) {
      window.alert(error?.message || mensajeError);
    } finally {
      ocupadoRef.current = false;
      setOcupado(false);
    }
  }

  // Cambios rápidos (puestos, pagos, stock): se guardan uno tras otro sin perder ninguno.
  const colaRef = useRef(Promise.resolve());
  function encolar(accion, mensajeError) {
    colaRef.current = colaRef.current.then(accion).catch((error) => {
      window.alert(error?.message || mensajeError);
    });
    return colaRef.current;
  }

  // Filtros
  const [filtroJuego, setFiltroJuego] = useState("todos");
  const [filtroEstado, setFiltroEstado] = useState("todos"); // "todos" | "proximo" | "en_curso" | "finalizado"
  const [busqueda, setBusqueda] = useState("");

  // Modales
  const [modalTorneoAbierto, setModalTorneoAbierto] = useState(false);
  const [torneoEditando, setTorneoEditando] = useState(null);
  const [torneoDetalle, setTorneoDetalle] = useState(null);
  const [modalRepartirPremiosAbierto, setModalRepartirPremiosAbierto] = useState(false);
  const [seleccionProductosReparto, setSeleccionProductosReparto] = useState({});
  const [productoBaseRepartoId, setProductoBaseRepartoId] = useState("");
  const [busquedaProductosReparto, setBusquedaProductosReparto] = useState("");
  const [categoriaProductosReparto, setCategoriaProductosReparto] = useState("todos");
  const [errorSeleccionReparto, setErrorSeleccionReparto] = useState("");
  const [guardandoReparto, setGuardandoReparto] = useState(false);
  const [incluirKitsReparto, setIncluirKitsReparto] = useState(true);
  const [saldosPremios, setSaldosPremios] = useState([]);
  const [errorSaldosPremios, setErrorSaldosPremios] = useState("");

  // Formulario de Torneo
  const [formNombre, setFormNombre] = useState("");
  const [formJuego, setFormJuego] = useState("One Piece TCG");
  const [formFormato, setFormFormato] = useState("Estándar Suizo");
  const [formFecha, setFormFecha] = useState("");
  const [formLugar, setFormLugar] = useState(LUGAR_DEFECTO);
  const [formCosto, setFormCosto] = useState("26000");
  const [formCupo, setFormCupo] = useState("16");
  const [formPremios, setFormPremios] = useState("");
  const [formGastos, setFormGastos] = useState("0");
  const [formEstado, setFormEstado] = useState("proximo");
  const [formNotas, setFormNotas] = useState("");

  // Formulario de Participante dentro de modal detalle
  const [pNombre, setPNombre] = useState("");
  const [pBandaiId, setPBandaiId] = useState("");
  const [pEmail, setPEmail] = useState("");
  const [pTelefono, setPTelefono] = useState("");
  const [pDeck, setPDeck] = useState("");
  const [pPuesto, setPPuesto] = useState("");
  const [pWins, setPWins] = useState("0");
  const [pPremioGanado, setPPremioGanado] = useState("");
  const [pMontoPagado, setPMontoPagado] = useState("");
  const [pEstadoPago, setPEstadoPago] = useState("pagado");
  const [pNotas, setPNotas] = useState("");
  const [mostrarFormNuevoJugador, setMostrarFormNuevoJugador] = useState(false);

  // Pestaña de Gestión del Torneo ("participantes" | "economia" | "productos_premios")
  const [tabGestionTorneo, setTabGestionTorneo] = useState("participantes");

  // Catálogo General de Premios e Inventario
  const [catalogoPremios, setCatalogoPremios] = useState([]);
  const [modalCatalogoAbierto, setModalCatalogoAbierto] = useState(false);
  const [filtroCatJuego, setFiltroCatJuego] = useState("todos");
  const [busquedaCat, setBusquedaCat] = useState("");

  // Formulario de Producto para el Catálogo General
  const [catNombre, setCatNombre] = useState("");
  const [catJuego, setCatJuego] = useState("One Piece TCG");
  const [catCategoria, setCatCategoria] = useState("Sobres");
  const [catStock, setCatStock] = useState("12");
  const [catValorCop, setCatValorCop] = useState("");
  const [catImagen, setCatImagen] = useState("");
  const [catNotas, setCatNotas] = useState("");
  const [catDivisible, setCatDivisible] = useState(false);
  const [catPartes, setCatPartes] = useState("2");
  const [catEdicionId, setCatEdicionId] = useState(null);
  const [mostrarFormNuevoCat, setMostrarFormNuevoCat] = useState(false);
  const [guardandoCatItem, setGuardandoCatItem] = useState(false);
  const catFormRef = useRef(null);

  useEffect(() => {
    if (catEdicionId) {
      catFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [catEdicionId]);

  const [descontandoStock, setDescontandoStock] = useState(false);

  // Apartado de Productos de Premiación
  const [mensajeProdPremio, setMensajeProdPremio] = useState("");

  // Edición rápida de premio individual
  const [editandoPremioId, setEditandoPremioId] = useState(null);
  const [textoPremioEdicion, setTextoPremioEdicion] = useState("");

  // Sorteo del sobre reservado para la rifa
  const [sorteandoRifa, setSorteandoRifa] = useState(false);
  const [notifRifa, setNotifRifa] = useState("");

  // Muro de Premios (Prize Wall) & CC Coins
  const [itemsPrizeWall, setItemsPrizeWall] = useState(PRIZE_WALL_ITEMS_INICIALES);
  const [saldosCcCoins, setSaldosCcCoins] = useState([]);
  const [canjesPrizeWall, setCanjesPrizeWall] = useState([]);
  const [modalPrizeWallAbierto, setModalPrizeWallAbierto] = useState(false);
  const [subTabPrizeWall, setSubTabPrizeWall] = useState("items"); // "items" | "jugadores" | "historial"
  const [busquedaPW, setBusquedaPW] = useState("");
  const [canjeItemActivo, setCanjeItemActivo] = useState(null);
  const [canjeJugadorKey, setCanjeJugadorKey] = useState("");
  const [canjeCantidad, setCanjeCantidad] = useState("1");
  const [canjeando, setCanjeando] = useState(false);
  const [mensajeCanje, setMensajeCanje] = useState("");

  // Formulario nuevo artículo Prize Wall
  const [mostrarFormNuevoPW, setMostrarFormNuevoPW] = useState(false);
  const [pwNombre, setPwNombre] = useState("");
  const [pwCategoria, setPwCategoria] = useState("Accesorios");
  const [pwCostoCoins, setPwCostoCoins] = useState("10");
  const [pwStock, setPwStock] = useState("5");
  const [pwImagen, setPwImagen] = useState("");
  const [pwDescripcion, setPwDescripcion] = useState("");
  const [guardandoPWItem, setGuardandoPWItem] = useState(false);

  // Modal Importador Automático Bandai TCG+ / Riftbound
  const [modalImportarAbierto, setModalImportarAbierto] = useState(false);
  const [importTexto, setImportTexto] = useState("");
  const [importJuego, setImportJuego] = useState("One Piece TCG");
  const [importNombre, setImportNombre] = useState("Torneo Store Championship OP-09 (Bandai TCG+)");
  const importFormato = "Estándar Suizo (4 Rondas)";
  const [importFecha, setImportFecha] = useState(fechaLocalAhora);
  const [importCosto, setImportCosto] = useState("26000");
  const participantesParseados = useMemo(
    () => importTexto.trim() ? parsearTextoBandai(importTexto) : [],
    [importTexto]
  );
  const [torneoDestinoImportacion, setTorneoDestinoImportacion] = useState(null);

  useEffect(() => {
    cargarDatos();
  }, []);

  function abrirModalImportar(torneoExistente = null) {
    if (torneoExistente?.stockPremiosDescontado) {
      window.alert("Revierte el descuento de inventario antes de volver a importar los resultados.");
      return;
    }
    setImportFecha(fechaLocalAhora());
    setTorneoDestinoImportacion(torneoExistente);
    if (torneoExistente) {
      setImportNombre(torneoExistente.nombre || "");
      setImportJuego(torneoExistente.juego || "One Piece TCG");
      setImportCosto(String(torneoExistente.costoInscripcion ?? COSTO_INSCRIPCION_DEFECTO));
    } else {
      setImportNombre("Torneo Store Championship OP-09 (Bandai TCG+)");
      setImportJuego("One Piece TCG");
      setImportCosto("26000");
    }
    setImportTexto("");
    setModalImportarAbierto(true);
  }

  function cargarEjemploBandai() {
    setImportTexto(EJEMPLO_BANDAI_TEXTO);
    setImportNombre("Torneo Store Championship OP-09 (Bandai TCG+)");
    setImportJuego("One Piece TCG");
    setImportCosto("26000");
  }

  function handleConfirmarImportacion(e) {
    e.preventDefault();
    return ejecutar(async () => {
      if (participantesParseados.length === 0) {
        alert("Por favor pega la tabla de Bandai TCG+ para detectar los participantes.");
        return;
      }

      const costo = costoImportacion;

      // A quien ya estaba inscrito solo se le actualizan los resultados, no los pagos ni los premios.
      const clave = (valor) => String(valor || "").trim().toLowerCase();
      const inscritos = torneoDestinoImportacion?.participantes || [];
      const jugadores = participantesParseados.map((p) => {
        const yaInscrito = inscritos.some((i) => (
          (p.bandaiId && i.bandaiId === p.bandaiId) || (clave(p.nickname) && clave(i.nickname) === clave(p.nickname))
        ));
        return yaInscrito ? p : { ...p, montoPagado: costo };
      });

      if (torneoDestinoImportacion) {
        const actualizado = await guardarTorneo({
          ...torneoDestinoImportacion,
          costoInscripcion: costo,
          participantes: jugadores,
          productosPremios: undefined,
          productoBasePremioId: undefined,
          estado: "finalizado",
        });
        setModalImportarAbierto(false);
        await cargarDatos();
        if (actualizado) setTorneoDetalle(actualizado);
        return;
      }

      const nuevoTorneo = {
        nombre: importNombre.trim(),
        juego: importJuego,
        formato: importFormato.trim(),
        fecha: importFecha,
        lugar: LUGAR_DEFECTO,
        costoInscripcion: costo,
        cupoMaximo: Math.max(participantesParseados.length, 16),
        premios: "Premiación pendiente de repartir desde el catálogo. Las CC Coins se calculan por victoria; el saldo restante se asigna a productos y sobres.",
        estado: "finalizado",
        notas: `Importado automáticamente desde Bandai TCG+ (${participantesParseados.length} jugadores). Reparte los premios antes de descontar inventario.`,
        participantes: jugadores,
      };

      const guardado = await guardarTorneo(nuevoTorneo);
      setModalImportarAbierto(false);
      await cargarDatos();
      if (guardado) {
        setTorneoDetalle(guardado);
      }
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
      window.alert("Revierte el descuento de inventario antes de cambiar la premiación.");
      return;
    }

    const sobresConStock = catalogoPremios.filter(
      (producto) => esSobreBaseElegible(producto, PRECIO_SOBRE_DEFECTO)
        && Number(producto.stock) > 0
    );
    // Con un reparto ya guardado se respeta lo elegido, incluso "guardar el restante en caja".
    const sobre = saldoActualTorneo
      ? sobresConStock.find((producto) => producto.id === torneoDetalle.productoBasePremioId) || null
      : seleccionarSobreBase(
        sobresConStock,
        torneoDetalle.productoBasePremioId,
        torneoDetalle.juego,
        PRECIO_SOBRE_DEFECTO
      );
    setProductoBaseRepartoId(sobre?.id || "");
    setBusquedaProductosReparto("");
    setCategoriaProductosReparto("todos");
    setErrorSeleccionReparto("");
    setIncluirKitsReparto(true);

    const seleccionInicial = {};
    for (const producto of torneoDetalle.productosPremios || []) {
      const catalogoId = producto.catalogoId || producto.id;
      if (
        !catalogoId
        || catalogoId === sobre?.id
        || producto.puesto === "rifa"
        || Number(producto.valorCop) <= 0
      ) continue;
      seleccionInicial[catalogoId] = (seleccionInicial[catalogoId] || 0) + (Number(producto.cantidad) || 0);
    }
    setSeleccionProductosReparto(seleccionInicial);
    setModalRepartirPremiosAbierto(true);
  }

  function seleccionarSobreBaseReparto(productoId) {
    setProductoBaseRepartoId(productoId);
    if (productoId) {
      setSeleccionProductosReparto((actual) => {
        const siguiente = { ...actual };
        delete siguiente[productoId];
        return siguiente;
      });
    }
  }

  function cambiarCantidadProductoReparto(producto, incremento) {
    const maximo = Math.max(0, Math.floor(Number(producto.stock) || 0));
    const presupuestoDisponible = previsualizacionReparto?.reparto?.presupuestoPremios;
    const valorSeleccionActual = productosSeleccionadosReparto.reduce(
      (total, seleccion) => total + (Number(seleccion.producto.valorCop) || 0) * seleccion.cantidad,
      0
    );
    if (
      incremento > 0
      && Number.isFinite(presupuestoDisponible)
      && valorSeleccionActual + Number(producto.valorCop) > presupuestoDisponible + 1e-7
    ) {
      setErrorSeleccionReparto(
        `No alcanza el pozo para agregar otro ${producto.nombre}. Quedan $${Math.max(0, presupuestoDisponible - valorSeleccionActual).toLocaleString("es-CO")} disponibles.`
      );
      return;
    }

    setErrorSeleccionReparto("");
    setSeleccionProductosReparto((actual) => {
      const cantidadActualizada = Math.max(0, Math.floor(Number(actual[producto.id]) || 0));
      const cantidad = Math.min(maximo, Math.max(0, cantidadActualizada + incremento));
      return { ...actual, [producto.id]: cantidad };
    });
  }

  async function handleGuardarReparticion() {
    if (!torneoDetalle || !previsualizacionReparto?.reparto) return;
    const reparto = previsualizacionReparto.reparto;
    const valorSeleccionado = productosSeleccionadosReparto.reduce(
      (total, seleccion) => total + (Number(seleccion.producto.valorCop) || 0) * seleccion.cantidad,
      0
    );
    if (
      reparto.productosSinAsignar.length > 0
      || valorSeleccionado > reparto.presupuestoPremios + 1e-7
    ) {
      window.alert("Reduce los productos seleccionados para que todos quepan en el presupuesto disponible.");
      return;
    }

    if (torneoDetalle.ganadorRifa && !window.confirm(
      "Este torneo ya tiene ganador de la rifa. Si guardas un reparto nuevo, tendrás que sortearla otra vez. ¿Continuar?"
    )) return;

    setGuardandoReparto(true);
    try {
      const resultado = await guardarReparticionPersonalizadaTorneo(
        torneoDetalle.id,
        previsualizacionReparto.reparto,
        productoBaseRepartoId || null,
        { incluirKits: incluirKitsReparto }
      );
      setTorneoDetalle(resultado.torneo);
      setTorneos((prev) => prev.map((torneo) => (
        torneo.id === resultado.torneo.id ? resultado.torneo : torneo
      )));
      setSaldosPremios(resultado.saldos);
      setErrorSaldosPremios("");
      setModalRepartirPremiosAbierto(false);
      setMensajeProdPremio("Premiación guardada. El inventario sigue sin descontar.");
      setTimeout(() => setMensajeProdPremio(""), 6000);
    } catch (error) {
      window.alert(error?.message || "No se pudo guardar la distribución de premios.");
    } finally {
      setGuardandoReparto(false);
    }
  }

  async function handleDescontarStockPremios() {
    if (!torneoDetalle) return;
    if (!torneoDetalle.productosPremios?.length) {
      window.alert("Primero reparte y guarda los premios del torneo.");
      return;
    }
    if (repartoVencido && !window.confirm(
      "Los jugadores, puestos, victorias o costo cambiaron después de guardar este reparto. ¿Descontar el inventario de todos modos?"
    )) return;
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
      window.alert(error?.message || "No se pudo descontar el inventario.");
    } finally {
      setDescontandoStock(false);
    }
  }

  function handleCanjearItem(e) {
    if (e) e.preventDefault();
    return ejecutar(async () => {
      if (!canjeItemActivo || !canjeJugadorKey) {
        alert("Por favor selecciona el jugador para procesar el canje.");
        return;
      }
      const cant = Math.max(1, parseInt(canjeCantidad, 10) || 1);
      setCanjeando(true);
      setMensajeCanje("");

      const res = await canjearItemPrizeWall({
        itemId: canjeItemActivo.id,
        jugadorIdentificador: canjeJugadorKey,
        cantidad: cant,
      });

      if (res.error) {
        alert(res.error);
        setCanjeando(false);
        return;
      }

      setMensajeCanje(`¡Canje exitoso! Se entregó "${res.item.nombre}" (${cant}x) por ${res.canje.costoTotalCoins} CC Coins.`);
      setCanjeItemActivo(null);
      setCanjeJugadorKey("");
      setCanjeCantidad("1");
      setCanjeando(false);
      await cargarDatos();
    }, "No se pudo registrar el canje.");
  }

  function handleGuardarItemPW(e) {
    e.preventDefault();
    return ejecutar(async () => {
      if (!pwNombre.trim()) {
        alert("El nombre del artículo es obligatorio.");
        return;
      }
      setGuardandoPWItem(true);
      await guardarItemPrizeWall({
        nombre: pwNombre,
        categoria: pwCategoria,
        costoCcCoins: pwCostoCoins,
        stock: pwStock,
        imagen: pwImagen,
        descripcion: pwDescripcion,
      });
      setPwNombre("");
      setPwCostoCoins("10");
      setPwStock("5");
      setPwImagen("");
      setPwDescripcion("");
      setMostrarFormNuevoPW(false);
      setGuardandoPWItem(false);
      await cargarDatos();
    }, "No se pudo guardar el artículo.");
  }

  function handleEliminarItemPW(id) {
    return ejecutar(async () => {
      if (!window.confirm("¿Seguro que deseas eliminar este artículo del Prize Wall?")) return;
      await eliminarItemPrizeWall(id);
      await cargarDatos();
    }, "No se pudo eliminar el artículo.");
  }

  function handleAjustarStockPW(id, delta) {
    return encolar(async () => {
      await ajustarStockPrizeWall(id, delta);
      await cargarDatos();
    }, "No se pudo ajustar el stock.");
  }

  function abrirModalCrear() {
    setTorneoEditando(null);
    setFormNombre("");
    setFormJuego("One Piece TCG");
    setFormFormato("Estándar Suizo");
    setFormFecha("");
    setFormLugar(LUGAR_DEFECTO);
    setFormCosto("26000");
    setFormCupo("16");
    setFormPremios("");
    setFormGastos("0");
    setFormEstado("proximo");
    setFormNotas("");
    setModalTorneoAbierto(true);
  }

  function abrirModalEditar(t) {
    setTorneoEditando(t);
    setFormNombre(t.nombre || "");
    setFormJuego(t.juego || "One Piece TCG");
    setFormFormato(t.formato || "Estándar Suizo");
    setFormFecha(t.fecha || "");
    setFormLugar(t.lugar || "");
    setFormCosto(String(t.costoInscripcion ?? 0));
    setFormCupo(String(t.cupoMaximo ?? 16));
    setFormPremios(t.premios || "");
    setFormGastos(String(t.gastosEvento ?? 0));
    setFormEstado(t.estado || "proximo");
    setFormNotas(t.notas || "");
    setModalTorneoAbierto(true);
  }

  function handleGuardarTorneo(e) {
    e.preventDefault();
    return ejecutar(async () => {
      if (!formNombre.trim()) return;

      const registro = {
        ...(torneoEditando || {}),
        // Los premios se guardan aparte, desde el reparto.
        productosPremios: undefined,
        productoBasePremioId: undefined,
        nombre: formNombre.trim(),
        juego: formJuego,
        formato: formFormato.trim(),
        fecha: formFecha,
        lugar: formLugar.trim(),
        costoInscripcion: Number(formCosto) || 0,
        cupoMaximo: Number(formCupo) || 16,
        premios: formPremios.trim(),
        gastosEvento: Number(formGastos) || 0,
        estado: formEstado,
        notas: formNotas.trim(),
      };

      const guardado = await guardarTorneo(registro);
      setModalTorneoAbierto(false);
      await cargarDatos();

      if (torneoDetalle && torneoDetalle.id === guardado.id) {
        setTorneoDetalle(guardado);
      }
    }, "No se pudo guardar el torneo.");
  }

  function handleEliminarTorneo(id) {
    return ejecutar(async () => {
      const t = torneos.find((x) => x.id === id);
      if (!t) return;
      const m = calcularMetricasTorneo(t);
      if (!window.confirm(
        `¿Eliminar "${t.nombre}"?\n\nTiene ${m.totalInscritos} jugadores y ${m.totalRecaudado.toLocaleString('es-CO')} COP recaudados. Se anularán sus cobros en la cuenta de los jugadores y los jugadores perderán las CC Coins de este torneo.`
      )) return;
      if (!window.confirm(`Confirmación final: ¿borrar "${t.nombre}" definitivamente?`)) return;
      try {
        await eliminarTorneo(id);
        if (torneoDetalle?.id === id) setTorneoDetalle(null);
        await cargarDatos();
      } catch (e) {
        window.alert(e.message || 'No se pudo eliminar el torneo.');
      }
    }, "No se pudo eliminar el torneo.");
  }

  function handleAgregarParticipante(e) {
    e.preventDefault();
    return ejecutar(async () => {
      if (!torneoDetalle || !pNombre.trim()) return;

      const costo = Number(torneoDetalle.costoInscripcion) || 0;
      let pagado = costo;
      if (pEstadoPago === "debe") pagado = 0;
      if (pEstadoPago === "abono") {
        pagado = Number(pMontoPagado);
        if (!Number.isInteger(pagado) || pagado <= 0 || pagado >= costo) {
          window.alert(`Escribe el monto del abono: mayor que $0 y menor que $${costo.toLocaleString("es-CO")}.`);
          return;
        }
      }
      const winsVal = Math.max(0, parseInt(pWins, 10) || 0);

      const participante = {
        nombre: pNombre.trim(),
        nickname: pNombre.trim(),
        bandaiId: pBandaiId.trim(),
        email: pEmail.trim(),
        telefono: pTelefono.trim(),
        deck: pDeck.trim(),
        puesto: pPuesto.trim(),
        wins: winsVal,
        premioGanado: pPremioGanado.trim(),
        montoPagado: pagado,
        notas: pNotas.trim(),
      };

      const actualizado = await guardarParticipante(torneoDetalle.id, participante);
      if (actualizado) {
        setTorneoDetalle(actualizado);
        setPNombre("");
        setPBandaiId("");
        setPEmail("");
        setPTelefono("");
        setPDeck("");
        setPPuesto("");
        setPWins("0");
        setPPremioGanado("");
        setPMontoPagado("");
        setPEstadoPago("pagado");
        setPNotas("");
        setMostrarFormNuevoJugador(false);
        await cargarDatos();
      }
    }, "No se pudo inscribir al jugador.");
  }

  function handleGuardarPremioManual(p, nuevoPremio) {
    return ejecutar(async () => {
      if (!torneoDetalle) return;
      const actualizado = await guardarParticipante(torneoDetalle.id, {
        jugadorId: p.jugadorId,
        premioGanado: nuevoPremio.trim(),
      });
      refrescarDetalle(actualizado);
      setEditandoPremioId(null);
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
    setNotifRifa("🎲 Sorteando entre participantes con máximo un sobre de tienda...");

    setTimeout(async () => {
      try {
        const res = await sortearRifaTorneo(torneoDetalle.id);
        if (res.error) {
          alert(res.error);
          setNotifRifa("");
          return;
        }
        setTorneoDetalle(res.torneo);
        setNotifRifa(`🎉 ¡Ganador de la rifa: ${res.ganador.nickname || res.ganador.nombre}!`);
        await cargarDatos();
        setTimeout(() => setNotifRifa(""), 6000);
      } catch (error) {
        alert(error?.message || "No se pudo sortear la rifa.");
        setNotifRifa("");
      } finally {
        setSorteandoRifa(false);
      }
    }, 600);
  }

  function handleRevertirStock() {
    return ejecutar(async () => {
      if (!torneoDetalle) return;
      if (!window.confirm("¿Seguro que deseas revertir el descuento de stock? Las unidades asignadas se devolverán al inventario del catálogo de premios.")) return;
      const res = await revertirDescuentoStockCatalogoPorTorneo(torneoDetalle.id);
      if (res?.error) throw new Error(res.error);
      if (res?.torneo) {
        setTorneoDetalle(res.torneo);
        setTorneos((prev) => prev.map((t) => (t.id === res.torneo.id ? res.torneo : t)));
        const catActualizado = await listarCatalogoPremios();
        setCatalogoPremios(catActualizado);
        if (res.itemsRestaurados?.length > 0) {
          const restTexto = res.itemsRestaurados
            .map((i) => `+${i.restaurado} ${i.nombre} (nuevo stock: ${i.nuevoStock})`)
            .join(" • ");
          setMensajeProdPremio(`Stock devuelto al catálogo: ${restTexto}`);
        } else {
          setMensajeProdPremio("Descuento de stock revertido.");
        }
        setTimeout(() => setMensajeProdPremio(""), 6000);
      }
    }, "No se pudo devolver el inventario.");
  }

  function handleCargarKitsMensuales() {
    return ejecutar(async () => {
      if (!window.confirm("¿Sumar los kits de este mes al inventario? Se agregan 7 sobres Winner y 56 Tournament Packs al stock actual.")) return;
      const nuevoCat = await cargarKitsMensualesBandai();
      setCatalogoPremios(nuevoCat);
      window.alert("Se sumaron 7 sobres Winner y 56 Tournament Packs al inventario.");
    }, "No se pudieron cargar los kits.");
  }

  // --- HANDLERS DEL CATÁLOGO DE PREMIOS (INVENTARIO) ---
  function handleSubirFotoCatalogo(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert("La imagen es mayor a 2MB. Por favor sube una imagen más ligera.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCatImagen(ev.target.result);
    };
    reader.readAsDataURL(file);
  }

  function limpiarFormularioCat() {
    setCatEdicionId(null);
    setCatNombre("");
    setCatJuego("One Piece TCG");
    setCatCategoria("Sobres");
    setCatStock("12");
    setCatValorCop("");
    setCatImagen("");
    setCatNotas("");
    setCatDivisible(false);
    setCatPartes("2");
    setMostrarFormNuevoCat(false);
  }

  function handleEditarItemCatalogo(item) {
    setCatEdicionId(item.id);
    setCatNombre(item.nombre || "");
    setCatJuego(item.juego || "One Piece TCG");
    setCatCategoria(item.categoria || "Sobres");
    setCatStock(String(item.stock ?? 0));
    setCatValorCop(Number(item.valorCop) > 0 ? String(item.valorCop) : "");
    setCatImagen(item.imagen || "");
    setCatNotas(item.notas || "");
    setCatDivisible(item.divisible === true);
    setCatPartes(String(item.partes ?? 2));
    setMostrarFormNuevoCat(true);
  }

  function handleGuardarItemCatalogo(e) {
    e.preventDefault();
    return ejecutar(async () => {
      if (!catNombre.trim()) return;
      const partes = Number(catPartes);
      if (catDivisible && (!Number.isInteger(partes) || partes < 2)) {
        window.alert("Un producto divisible debe tener al menos 2 partes enteras.");
        return;
      }
      setGuardandoCatItem(true);
      const item = {
        ...(catEdicionId ? { id: catEdicionId } : {}),
        nombre: catNombre.trim(),
        juego: catJuego,
        categoria: catCategoria,
        stock: Math.max(0, parseInt(catStock, 10) || 0),
        valorCop: Number(catValorCop) || 0,
        imagen: catImagen.trim(),
        notas: catNotas.trim(),
        divisible: catDivisible,
        partes: catDivisible ? partes : null,
      };
      try {
        await guardarProductoCatalogo(item);
        const actualizado = await listarCatalogoPremios();
        setCatalogoPremios(actualizado);
        limpiarFormularioCat();
      } catch (error) {
        window.alert(error?.message || "No se pudo guardar el producto del catálogo.");
      } finally {
        setGuardandoCatItem(false);
      }
    }, "No se pudo guardar el producto del catálogo.");
  }

  function handleEliminarItemCatalogo(id) {
    return ejecutar(async () => {
      if (!window.confirm("¿Seguro de eliminar este producto del catálogo de premios?")) return;
      const actualizado = await eliminarProductoCatalogo(id);
      setCatalogoPremios(actualizado);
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

  function handleEliminarParticipante(p) {
    if (!torneoDetalle) return;
    if (torneoDetalle.stockPremiosDescontado) {
      window.alert("Revierte el descuento de inventario antes de quitar jugadores.");
      return;
    }
    if (!window.confirm(
      `¿Quitar a ${p.nombre} de este torneo?\n\nSe anulan su cobro y sus pagos de este torneo, y pierde los premios y CC Coins que ganó aquí.`
    )) return;
    const torneoId = torneoDetalle.id;
    return ejecutar(async () => {
      refrescarDetalle(await eliminarParticipante(torneoId, p.id));
      await cargarDatos();
    }, "No se pudo quitar al jugador.");
  }

  function handleCambiarEstadoPago(p, nuevoEstado) {
    if (!torneoDetalle) return;
    const costo = Number(torneoDetalle.costoInscripcion || 0);
    let nuevoPagado = Number(p.montoPagado) || 0;
    if (nuevoEstado === "pagado") nuevoPagado = costo;
    if (nuevoEstado === "debe") nuevoPagado = 0;

    if (nuevoEstado === "abono") {
      const montoSugerido =
        p.estadoPago === "abono" && nuevoPagado > 0
          ? nuevoPagado
          : Math.max(1, Math.floor(costo / 2));
      const escrito = window.prompt(
        `Ingresa el total abonado hasta ahora por ${p.nombre} (COP). Debe ser menor al total de $${costo.toLocaleString("es-CO")}:`,
        String(montoSugerido)
      );
      if (escrito === null) return;

      const montoTexto = escrito.trim().replace(/[$.,\s]/g, "");
      const montoAbonado = Number(montoTexto);
      if (!/^\d+$/.test(montoTexto) || !Number.isSafeInteger(montoAbonado) || montoAbonado <= 0 || montoAbonado >= costo) {
        window.alert(`El abono debe ser un valor entero mayor que $0 y menor que $${costo.toLocaleString("es-CO")}.`);
        return;
      }
      nuevoPagado = montoAbonado;
    }

    const torneoId = torneoDetalle.id;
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
  });

  // Métricas globales
  const metricasGlobales = torneos.reduce(
    (acc, t) => {
      const m = calcularMetricasTorneo(t);
      acc.totalJugadores += m.totalInscritos;
      acc.totalRecaudado += m.totalRecaudado;
      acc.totalDeuda += m.totalDeuda;
      acc.totalGanancia += m.gananciaNeta;
      if (t.estado === "proximo" || t.estado === "en_curso") acc.torneosActivos++;
      return acc;
    },
    { torneosActivos: 0, totalJugadores: 0, totalRecaudado: 0, totalDeuda: 0, totalGanancia: 0 }
  );
  const productoBaseReparto = catalogoPremios.find(
    (producto) => producto.id === productoBaseRepartoId
  ) || null;
  const productosSeleccionadosReparto = catalogoPremios.flatMap((producto) => {
    const cantidad = Math.max(0, Math.floor(Number(seleccionProductosReparto[producto.id]) || 0));
    if (cantidad === 0 || producto.id === productoBaseRepartoId || Number(producto.valorCop) <= 0) return [];
    return [{ producto, cantidad }];
  }).sort((a, b) => (
    Number(b.producto.valorCop) - Number(a.producto.valorCop)
      || a.producto.nombre.localeCompare(b.producto.nombre, "es")
  ));
  const previsualizacionReparto = useMemo(() => {
    if (!torneoDetalle) return null;
    try {
      return {
        reparto: calcularReparticionPersonalizada({
          participantes: torneoDetalle.participantes || [],
          productosSeleccionados: productosSeleccionadosReparto,
          productoSobre: productoBaseReparto,
          costoInscripcion: torneoDetalle.costoInscripcion || 0,
        }),
        error: "",
      };
    } catch (error) {
      return { reparto: null, error: error?.message || "No se pudo calcular la distribución." };
    }
  }, [torneoDetalle, productosSeleccionadosReparto, productoBaseReparto]);
  const sobresDisponiblesReparto = catalogoPremios.filter(
    (producto) => esSobreBaseElegible(producto, PRECIO_SOBRE_DEFECTO)
  );
  const productosDisponiblesReparto = catalogoPremios.filter(
    (producto) => producto.id !== productoBaseRepartoId
  );
  const categoriasDisponiblesReparto = [
    "todos",
    ...new Set(productosDisponiblesReparto.map((producto) => producto.categoria || "Sin categoría")),
  ];
  const busquedaNormalizadaReparto = busquedaProductosReparto.trim().toLocaleLowerCase("es");
  const productosFiltradosReparto = productosDisponiblesReparto
    .filter((producto) => {
      const coincideCategoria = categoriaProductosReparto === "todos"
        || (producto.categoria || "Sin categoría") === categoriaProductosReparto;
      const textoProducto = `${producto.nombre} ${producto.categoria || ""}`.toLocaleLowerCase("es");
      return coincideCategoria && textoProducto.includes(busquedaNormalizadaReparto);
    })
    .sort((a, b) => {
      const seleccionA = Number(seleccionProductosReparto[a.id]) || 0;
      const seleccionB = Number(seleccionProductosReparto[b.id]) || 0;
      return Number(seleccionB > 0) - Number(seleccionA > 0) || a.nombre.localeCompare(b.nombre, "es");
    });
  const participantesOrdenadosReparto = ordenarParticipantesPorPuesto(torneoDetalle?.participantes || []);
  const saldoActualTorneo = saldosPremios.find((saldo) => saldo.torneoId === torneoDetalle?.id);
  const repartoVencido = !!saldoActualTorneo && !!torneoDetalle
    && repartoDesactualizado(torneoDetalle, saldoActualTorneo.montoCop);
  const kitsReparto = kitsParaTorneo(catalogoPremios, torneoDetalle?.juego, torneoDetalle?.participantes || []);
  const costoImportacion = importCosto.trim() === "" ? COSTO_INSCRIPCION_DEFECTO : Math.max(0, Number(importCosto) || 0);
  const estimacionImportacion = estimarReparto(participantesParseados, catalogoPremios, importJuego, costoImportacion);
  const totalCajaSaldos = saldosPremios.reduce((total, saldo) => total + saldo.montoCop, 0);

  function formatearFecha(iso) {
    if (!iso) return "Fecha por definir";
    try {
      const d = new Date(iso);
      return d.toLocaleDateString("es-CO", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  }

  function getJuegoBadge(juego) {
    if (!juego) return "OP TCG";
    if (juego.includes("Riftbound")) return "RIFT";
    return "OP TCG";
  }

  // Verificación de autenticación y permisos de Administrador tras inicializar todos los hooks
  if (cargandoAuth) {
    return <Cargando texto="Verificando permisos de administrador..." />;
  }

  if (!esAdmin) {
    return null;
  }

  return (
    <div className="torneos-page-view">
      {/* HEADER DE MÓDULO */}
      <div className="torneos-header-banner">
        <div className="torneos-header-left">
          <h1 className="torneos-main-title">Torneos</h1>
        </div>

        <div className="torneos-header-actions">
          <Link
            to="/admin/agregar"
            className="btn-ver-clientes"
            title="Ir al panel de administración de cartas y catálogo"
          >
            <Layers size={16} />
            <span>Admin Cartas</span>
          </Link>
          <Link
            to="/admin/clientes"
            className="btn-ver-clientes"
          >
            <Users size={16} />
            <span>Clientes</span>
          </Link>
          <button
            type="button"
            className="btn-catalogo-premios"
            onClick={() => setModalCatalogoAbierto(true)}
            title="Inventario y catálogo general de premios para torneos"
          >
            <Package size={16} />
            <span>Catálogo de Premios</span>
            {catalogoPremios.length > 0 && (
              <span className="badge-cat-count">{catalogoPremios.length}</span>
            )}
          </button>
          <button
            type="button"
            className="btn-prizewall-banner"
            onClick={() => setModalPrizeWallAbierto(true)}
            title="Muro de Premios (Prize Wall): Canjea productos exclusivos con tus CC Coins ganadas por victorias"
          >
            <Coins size={16} />
            <span>Muro de Premios (Prize Wall)</span>
            <span className="badge-prizewall-chip">1 Win = 1 CC Coin</span>
          </button>
          <button
            type="button"
            className="btn-importar-bandai"
            onClick={() => abrirModalImportar(null)}
          >
            <Sparkles size={16} />
            <span>Importar Torneo</span>
          </button>
          <button
            type="button"
            className="btn-nuevo-torneo"
            onClick={abrirModalCrear}
          >
            <Plus size={16} />
            <span>Crear Torneo</span>
          </button>
        </div>
      </div>

      {/* METRIC CARDS SUPERIORES */}
      <div className="torneos-kpi-grid">
        <div className="torneo-kpi-card">
          <div className="kpi-icon-wrap">
            <Calendar size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Eventos Activos</span>
            <strong className="kpi-val">{metricasGlobales.torneosActivos}</strong>
          </div>
        </div>

        <div className="torneo-kpi-card">
          <div className="kpi-icon-wrap">
            <Users size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Jugadores Inscritos</span>
            <strong className="kpi-val">{metricasGlobales.totalJugadores}</strong>
          </div>
        </div>

        <div className="torneo-kpi-card">
          <div className="kpi-icon-wrap">
            <CreditCard size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Total Recaudado</span>
            <strong className="kpi-val">${metricasGlobales.totalRecaudado.toLocaleString("es-CO")} COP</strong>
          </div>
        </div>

        <div className="torneo-kpi-card">
          <div className="kpi-icon-wrap">
            <TrendingUp size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Ganancia Neta Est.</span>
            <strong className="kpi-val">${metricasGlobales.totalGanancia.toLocaleString("es-CO")} COP</strong>
          </div>
        </div>
      </div>

      <section className="torneo-saldos-caja" aria-labelledby="torneo-saldos-title">
        <div className="tsc-heading">
          <div>
            <h2 id="torneo-saldos-title">Caja de saldos</h2>
            <p>Remanentes de premiaciones guardados entre todos los torneos.</p>
          </div>
          <strong>${totalCajaSaldos.toLocaleString("es-CO")} COP</strong>
        </div>
        {errorSaldosPremios ? (
          <p className="tsc-error">No se pudo cargar la caja: {errorSaldosPremios}</p>
        ) : saldosPremios.length === 0 ? (
          <p className="tsc-empty">Aún no hay saldos registrados.</p>
        ) : (
          <div className="tsc-entries">
            {saldosPremios.map((saldo) => (
              <div key={saldo.id} className="tsc-entry">
                <span>{saldo.nombreTorneo}</span>
                <strong>${saldo.montoCop.toLocaleString("es-CO")}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* TOOLBAR DE FILTROS */}
      <div className="torneos-filter-toolbar">
        {/* Filtro por juego */}
        <div className="torneos-game-chips">
          {JUEGOS_FILTRO.map((j) => (
            <button
              key={j.id}
              type="button"
              className={`chip-game-btn ${filtroJuego === j.id ? "active" : ""}`}
              onClick={() => setFiltroJuego(j.id)}
            >
              <span className="chip-badge">{j.badge}</span>
              <span>{j.label}</span>
            </button>
          ))}
        </div>

        {/* Filtro por estado y buscador */}
        <div className="torneos-toolbar-controls">
          <div className="torneo-search-box">
            <Search size={14} className="search-icon" />
            <input
              type="text"
              placeholder="Buscar torneo por nombre, formato o sede..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            {busqueda && (
              <button
                type="button"
                className="btn-clear"
                onClick={() => setBusqueda("")}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="torneo-status-tabs">
            <button
              type="button"
              className={`status-tab ${filtroEstado === "todos" ? "active" : ""}`}
              onClick={() => setFiltroEstado("todos")}
            >
              Todos
            </button>
            <button
              type="button"
              className={`status-tab ${filtroEstado === "proximo" ? "active" : ""}`}
              onClick={() => setFiltroEstado("proximo")}
            >
              Próximos
            </button>
            <button
              type="button"
              className={`status-tab ${filtroEstado === "en_curso" ? "active" : ""}`}
              onClick={() => setFiltroEstado("en_curso")}
            >
              En Curso
            </button>
            <button
              type="button"
              className={`status-tab ${filtroEstado === "finalizado" ? "active" : ""}`}
              onClick={() => setFiltroEstado("finalizado")}
            >
              Finalizados
            </button>
          </div>
        </div>
      </div>

      {/* LISTA / GRID DE TORNEOS */}
      {cargando ? (
        <div className="torneos-empty-state">
          <p>Cargando torneos y eventos...</p>
        </div>
      ) : errorCarga ? (
        <div className="torneos-empty-state">
          <AlertCircle size={42} className="empty-icon" />
          <h3>No se pudieron cargar los torneos</h3>
          <p>{errorCarga}</p>
          <button type="button" className="btn-nuevo-torneo" onClick={cargarDatos}>
            <RefreshCw size={15} />
            <span>Reintentar</span>
          </button>
        </div>
      ) : torneosFiltrados.length === 0 ? (
        <div className="torneos-empty-state">
          <Trophy size={42} className="empty-icon" />
          <h3>No se encontraron torneos</h3>
          <p>No hay eventos registrados para los filtros seleccionados.</p>
          <button
            type="button"
            className="btn-nuevo-torneo"
            onClick={abrirModalCrear}
          >
            <Plus size={15} />
            <span>Crear el primer torneo</span>
          </button>
        </div>
      ) : (
        <div className="torneos-grid">
          {torneosFiltrados.map((t) => {
            const m = calcularMetricasTorneo(t);
            const badge = getJuegoBadge(t.juego);
            const inscripcionCop = (t.costoInscripcion || 0).toLocaleString("es-CO");

            return (
              <div key={t.id} className="torneo-card">
                {/* Cabecera de la tarjeta */}
                <div className="torneo-card-header">
                  <div className="torneo-badges-row">
                    <span className="badge-franchise">{badge}</span>
                    <span className={`badge-status status-${t.estado}`}>
                      {t.estado === "proximo"
                        ? "Próximo"
                        : t.estado === "en_curso"
                        ? "En Curso"
                        : t.estado === "finalizado"
                        ? "Finalizado"
                        : "Cancelado"}
                    </span>
                  </div>

                  {/* Acciones de administración en tarjeta */}
                  <div className="torneo-card-admin-actions">
                    <button
                      type="button"
                      className="btn-icon-action"
                      onClick={() => abrirModalEditar(t)}
                      title="Editar torneo"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon-action delete"
                      onClick={() => handleEliminarTorneo(t.id)}
                      title="Eliminar torneo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Título y formato */}
                <h3 className="torneo-card-title">{t.nombre}</h3>
                <p className="torneo-card-format">
                  <Sparkles size={13} />
                  <span>{t.formato || "Formato oficial"}</span>
                </p>

                {/* Info de Fecha y Lugar */}
                <div className="torneo-info-rows">
                  <div className="info-row">
                    <Calendar size={14} className="info-icon" />
                    <span>{formatearFecha(t.fecha)}</span>
                  </div>
                  <div className="info-row">
                    <MapPin size={14} className="info-icon" />
                    <span className="truncate">{t.lugar || "Capsule Corp Gaming - Cali"}</span>
                  </div>
                </div>

                {/* Barra de Cupos */}
                <div className="torneo-cupos-section">
                  <div className="cupos-labels">
                    <span>
                      <strong>{m.totalInscritos}</strong> / {t.cupoMaximo} participantes
                    </span>
                    <span className="cupos-left">
                      {m.cuposDisponibles > 0 ? `${m.cuposDisponibles} disponibles` : "Cupos llenos"}
                    </span>
                  </div>
                  <div className="cupos-bar-track">
                    <div
                      className="cupos-bar-fill"
                      style={{ width: `${m.porcentajeLleno}%` }}
                    />
                  </div>
                </div>

                {/* Premios y costo */}
                <div className="torneo-pricing-footer">
                  <div className="pricing-box">
                    <span className="pricing-label">Inscripción</span>
                    <span className="pricing-val">${inscripcionCop} COP</span>
                  </div>

                  <div className="recaudo-box">
                    <span className="pricing-label">Recaudado</span>
                    <span className="recaudo-val">${m.totalRecaudado.toLocaleString("es-CO")} COP</span>
                  </div>
                </div>

                {t.premios && (
                  <div className="torneo-premios-snippet">
                    <strong>Premios:</strong> {t.premios}
                  </div>
                )}

                {t.productosPremios && t.productosPremios.length > 0 && (
                  <div className="torneo-card-prize-prods">
                    <span className="tcpp-title">
                      <Gift size={12} />
                      <span>Premios en Producto:</span>
                    </span>
                    <div className="tcpp-chips">
                      {t.productosPremios.slice(0, 3).map((pr) => (
                        <span key={pr.id} className="tcpp-chip" title={`${pr.nombre} (${etiquetaPuesto(pr.puesto)})`}>
                          {pr.imagen ? (
                            <img src={pr.imagen} alt={pr.nombre} className="tcpp-thumb" />
                          ) : (
                            <Package size={11} />
                          )}
                          <span>{etiquetaPuesto(pr.puesto)}: {pr.cantidad > 1 ? `${pr.cantidad}x ` : ""}{pr.nombre}</span>
                        </span>
                      ))}
                      {t.productosPremios.length > 3 && (
                        <span className="tcpp-more">+{t.productosPremios.length - 3} más</span>
                      )}
                    </div>
                  </div>
                )}

                {/* Botones de Acción */}
                <div className="torneo-card-actions">
                  <button
                    type="button"
                    className="btn-torneo-manage"
                    onClick={() => {
                      setTorneoDetalle(t);
                      setTabGestionTorneo("participantes");
                    }}
                  >
                    <Users size={15} />
                    <span>Gestionar Jugadores ({m.totalInscritos})</span>
                  </button>

                  <a
                    href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(
                      `¡Hola Capsule Corp Gaming! Quisiera inscribirme al torneo "${t.nombre}" del ${formatearFecha(t.fecha)}.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-torneo-whatsapp"
                    title="Inscribirme por WhatsApp"
                  >
                    <MessageCircle size={15} />
                    <span>Inscribir</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: GESTIÓN DE PARTICIPANTES, PAGOS Y DEUDAS        */}
      {/* ========================================================= */}
      {torneoDetalle && (
        <div className="torneo-modal-backdrop" onClick={() => setTorneoDetalle(null)}>
          <div
            className="torneo-modal-dialog modal-large"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header modal */}
            <div className="torneo-modal-header">
              <div className="torneo-modal-header-info">
                <div className="modal-badge-row">
                  <span className="modal-badge">{torneoDetalle.juego || "One Piece TCG"}</span>
                  <span className="modal-state-badge">{torneoDetalle.estado === "finalizado" ? "Finalizado" : torneoDetalle.estado === "en_curso" ? "En Curso" : "Próximo"}</span>
                </div>
                <h2 className="modal-title">{torneoDetalle.nombre}</h2>
                <p className="modal-subtitle">
                  {formatearFecha(torneoDetalle.fecha)} • {torneoDetalle.lugar}
                </p>
              </div>
              <div className="torneo-modal-header-actions">
                <button
                  type="button"
                  className="btn-tm-action secondary"
                  onClick={() => abrirModalImportar(torneoDetalle)}
                  title="Importar resultados oficiales desde la tabla de Bandai TCG+"
                >
                  <Sparkles size={14} />
                  <span>Importar Bandai</span>
                </button>
                <button
                  type="button"
                  className="btn-tm-action secondary"
                  onClick={() => setModalPrizeWallAbierto(true)}
                  title="Abrir el Muro de Premios (Prize Wall)"
                >
                  <Coins size={14} />
                  <span>Prize Wall</span>
                </button>
                <button
                  type="button"
                  className="btn-modal-close"
                  onClick={() => setTorneoDetalle(null)}
                  title="Cerrar ventana"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Contenido modal */}
            <div className="torneo-modal-body">
              {/* Resumen económico del torneo */}
              {(() => {
                const calculoPremios = estimarReparto(
                  torneoDetalle.participantes || [],
                  catalogoPremios,
                  torneoDetalle.juego,
                  torneoDetalle.costoInscripcion,
                  torneoDetalle.productoBasePremioId
                );
                const repartoGuardado = saldoActualTorneo?.torneoId === torneoDetalle.id;
                const sobresAsignados = repartoGuardado
                  ? (torneoDetalle.productosPremios || [])
                    .filter((producto) => (producto.catalogoId || producto.id) === torneoDetalle.productoBasePremioId)
                    .reduce((total, producto) => total + (Number(producto.cantidad) || 0), 0)
                  : calculoPremios.totalSobresTienda;
                return (
                  <div className="torneo-compact-kpi-bar">
                    <div className="tck-pill">
                      <span className="tck-label">Inscripción</span>
                      <strong className="tck-val">${(torneoDetalle.costoInscripcion || 0).toLocaleString("es-CO")}</strong>
                    </div>
                    <div className="tck-pill">
                      <span className="tck-label">Inscritos</span>
                      <strong className="tck-val text-accent">{calculoPremios.numJugadores} Jugadores</strong>
                    </div>
                    <div className="tck-pill">
                      <span className="tck-label">Recaudo total</span>
                      <strong className="tck-val text-green">${calculoPremios.totalInscripcionCOP.toLocaleString("es-CO")}</strong>
                    </div>
                    <div className="tck-pill">
                      <span className="tck-label">Bolsa CC Coins</span>
                      <strong className="tck-val text-gold">🪙 {calculoPremios.totalWins} Coins (${calculoPremios.montoCcCoinsCOP.toLocaleString("es-CO")})</strong>
                    </div>
                    <div className="tck-pill">
                      <span className="tck-label">Sobres base</span>
                      <strong className="tck-val text-cyan">📦 {sobresAsignados} sobres</strong>
                    </div>
                    <div className="tck-pill tck-guarantee">
                      {repartoVencido ? <AlertCircle size={13} /> : repartoGuardado ? <CheckCircle2 size={13} className="text-green" /> : <Clock size={13} />}
                      <span>{repartoVencido ? "Vuelve a repartir" : repartoGuardado ? "Reparto guardado" : "Falta repartir"}</span>
                    </div>
                  </div>
                );
              })()}

              {repartoVencido && (
                <div className="reparto-warning" role="status">
                  <AlertCircle size={16} />
                  <span>
                    Los jugadores, puestos, victorias o costo cambiaron después de guardar el reparto. Los premios y el saldo
                    en caja ya no coinciden: vuelve a repartir la premiación.
                  </span>
                </div>
              )}

              {/* Pestañas de Gestión del Torneo (3 pestañas limpias) */}
              <div className="torneo-modal-tabs">
                <button
                  type="button"
                  className={`torneo-tab-btn ${tabGestionTorneo === "participantes" ? "active" : ""}`}
                  onClick={() => setTabGestionTorneo("participantes")}
                >
                  <Users size={15} />
                  <span>Jugadores & Posiciones ({torneoDetalle.participantes?.length || 0})</span>
                </button>

                <button
                  type="button"
                  className={`torneo-tab-btn ${tabGestionTorneo === "economia" ? "active" : ""}`}
                  onClick={() => setTabGestionTorneo("economia")}
                >
                  <Coins size={15} />
                  <span>Economía y rifa</span>
                </button>

                <button
                  type="button"
                  className={`torneo-tab-btn ${tabGestionTorneo === "productos_premios" ? "active" : ""}`}
                  onClick={() => setTabGestionTorneo("productos_premios")}
                >
                  <Gift size={15} />
                  <span>
                    Premios de Tienda & Inventario
                    {torneoDetalle.productosPremios?.length > 0 && (
                      <span className="tab-counter-badge">{torneoDetalle.productosPremios.length}</span>
                    )}
                  </span>
                </button>
              </div>

              {/* ========================================================= */}
              {/* PESTAÑA 1: PARTICIPANTES, POSICIONES Y ESTADO DE PAGO    */}
              {/* ========================================================= */}
              {tabGestionTorneo === "participantes" && (
                <div className="torneo-tab-content">
                  {/* Cajón desplegable para inscribir participante */}
                  {mostrarFormNuevoJugador && (
                    <div className="torneo-add-player-box">
                      <div className="tpa-drawer-header">
                        <div className="tpa-drawer-title">
                          <Plus size={16} className="text-accent" />
                          <div>
                            <strong>Inscribir Nuevo Participante</strong>
                            <span>Ingresa los datos del jugador. Se vinculará su mazo, Bandai ID y victorias.</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn-close-drawer"
                          onClick={() => setMostrarFormNuevoJugador(false)}
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <form onSubmit={handleAgregarParticipante} className="add-player-form">
                        <div className="form-cols-row">
                          <label className="form-field">
                            <span>Nombre o Nickname Bandai *</span>
                            <input
                              type="text"
                              placeholder="Ej: Carlos Méndez / Mugiwara99"
                              value={pNombre}
                              onChange={(e) => setPNombre(e.target.value)}
                              required
                            />
                          </label>

                          <label className="form-field">
                            <span>ID Bandai TCG+</span>
                            <input
                              type="text"
                              placeholder="Ej: BN-84920"
                              value={pBandaiId}
                              onChange={(e) => setPBandaiId(e.target.value)}
                            />
                          </label>

                          <label className="form-field">
                            <span>Teléfono / WhatsApp</span>
                            <input
                              type="text"
                              placeholder="Ej: 3101234567"
                              value={pTelefono}
                              onChange={(e) => setPTelefono(e.target.value)}
                            />
                          </label>

                          <label className="form-field">
                            <span>Correo Electrónico</span>
                            <input
                              type="email"
                              placeholder="ejemplo@correo.com"
                              value={pEmail}
                              onChange={(e) => setPEmail(e.target.value)}
                            />
                          </label>
                        </div>

                        <div className="form-cols-row">
                          <label className="form-field">
                            <span>Mazo / Arquetipo</span>
                            <input
                              type="text"
                              placeholder="Ej: Luffy Red-Purple / Doflamingo"
                              value={pDeck}
                              onChange={(e) => setPDeck(e.target.value)}
                            />
                          </label>

                          <label className="form-field">
                            <span>Puesto final (si ya terminó)</span>
                            <input
                              type="number"
                              min="1"
                              placeholder="Ej: 1"
                              value={pPuesto}
                              onChange={(e) => setPPuesto(e.target.value)}
                            />
                          </label>

                          <label className="form-field">
                            <span>Victorias (1 Win = 1 CC Coin)</span>
                            <input
                              type="number"
                              min="0"
                              placeholder="0"
                              value={pWins}
                              onChange={(e) => setPWins(e.target.value)}
                            />
                          </label>

                          <label className="form-field">
                            <span>Premio Ganado</span>
                            <input
                              type="text"
                              placeholder="Ej: 4 Sobres + 1 Winner"
                              value={pPremioGanado}
                              onChange={(e) => setPPremioGanado(e.target.value)}
                            />
                          </label>
                        </div>

                        <div className="form-cols-row">
                          <label className="form-field">
                            <span>Monto Pagado (COP)</span>
                            <input
                              type="number"
                              min="0"
                              placeholder={pEstadoPago === "abono" ? "Escribe cuánto abonó" : ""}
                              value={pEstadoPago === "abono" ? pMontoPagado : String(pEstadoPago === "debe" ? 0 : torneoDetalle.costoInscripcion)}
                              disabled={pEstadoPago !== "abono"}
                              required={pEstadoPago === "abono"}
                              onChange={(e) => setPMontoPagado(e.target.value)}
                            />
                          </label>

                          <label className="form-field">
                            <span>Estado del Pago</span>
                            <select
                              value={pEstadoPago}
                              onChange={(e) => setPEstadoPago(e.target.value)}
                            >
                              <option value="pagado">Pagado Completo (${torneoDetalle.costoInscripcion.toLocaleString("es-CO")})</option>
                              <option value="abono">Abono Parcial</option>
                              <option value="debe">Pendiente (Debe)</option>
                            </select>
                          </label>

                          <label className="form-field" style={{ gridColumn: "span 2" }}>
                            <span>Notas Adicionales</span>
                            <input
                              type="text"
                              placeholder="Ej: Pagó por Nequi / Llegó a segunda ronda"
                              value={pNotas}
                              onChange={(e) => setPNotas(e.target.value)}
                            />
                          </label>
                        </div>

                        <div className="drawer-actions-row">
                          <button type="submit" className="btn-add-player-submit" disabled={ocupado}>
                            <Plus size={15} />
                            <span>Guardar e Inscribir</span>
                          </button>
                          <button
                            type="button"
                            className="btn-add-player-cancel"
                            onClick={() => setMostrarFormNuevoJugador(false)}
                          >
                            Cancelar
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Barra de acción de la tabla de posiciones */}
                  <div className="torneo-players-action-bar">
                    <div className="tpa-left">
                      <h4 className="tpa-title">Tabla Oficial de Posiciones ({torneoDetalle.participantes?.length || 0})</h4>
                      <span className="tpa-subtitle">
                        Escribe el puesto y las victorias de cada jugador (1 victoria = 1 CC Coin). Registra aquí los pagos; asigna premios y sincroniza stock en «Premios de Tienda e Inventario».
                      </span>
                    </div>
                    <div className="tpa-actions">
                      <button
                        type="button"
                        className="btn-tm-action primary"
                        onClick={() => setMostrarFormNuevoJugador(!mostrarFormNuevoJugador)}
                      >
                        <Plus size={14} />
                        <span>{mostrarFormNuevoJugador ? "Ocultar Formulario" : "Inscribir Jugador"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Tabla de participantes */}
                  <div className="torneo-players-table-wrapper">
                    {(!torneoDetalle.participantes || torneoDetalle.participantes.length === 0) ? (
                      <div className="table-empty-notice">
                        <Users size={32} className="text-muted" />
                        <p>Aún no hay jugadores inscritos en este torneo.</p>
                      </div>
                    ) : (
                      <table className="torneo-table">
                        <thead>
                          <tr>
                            <th style={{ width: "64px", textAlign: "center" }}>Puesto</th>
                            <th>Jugador / Bandai ID</th>
                            <th style={{ width: "110px", textAlign: "center" }}>Victorias / CC Coins</th>
                            <th className="col-prize-heading">Premio Ganado</th>
                            <th style={{ width: "95px" }}>Pagado</th>
                            <th style={{ width: "85px" }}>Deuda</th>
                            <th style={{ width: "160px", textAlign: "center" }}>Estado Pago</th>
                            <th style={{ width: "65px", textAlign: "right" }}>Acción</th>
                          </tr>
                        </thead>
                        <tbody>
                          {torneoDetalle.participantes.map((p) => {
                            const costo = Number(torneoDetalle.costoInscripcion) || 0;
                            const pagado = Number(p.montoPagado || 0);
                            const pendiente = Math.max(0, costo - pagado);

                            const puesto = numeroPuesto(p.puesto);
                            const playerCoins = p.wins;
                            const premiosFisicos = obtenerPremiosFisicos(p);

                            return (
                              <tr key={p.id}>
                                <td className="col-idx" style={{ textAlign: "center" }}>
                                  <CeldaNumero
                                    valor={puesto}
                                    minimo={1}
                                    etiqueta={`Puesto de ${p.nombre}`}
                                    className={puesto && puesto <= 4 ? `rank-${puesto}` : ""}
                                    onGuardar={(nuevo) => handleGuardarResultado(p, { puesto: nuevo })}
                                  />
                                </td>
                                <td className="col-name">
                                  <div className="player-name-cell">
                                    <div className="player-title-row">
                                      <strong className="player-name">{p.nombre}</strong>
                                      {p.bandaiId && (
                                        <span className="player-bandai-tag" title="ID Oficial Bandai TCG+">
                                          {p.bandaiId}
                                        </span>
                                      )}
                                      {p.telefono && (
                                        <a
                                          href={enlaceWhatsapp(p.telefono)}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="player-wpp-btn"
                                          title={`Contactar por WhatsApp (${p.telefono})`}
                                        >
                                          <MessageCircle size={12} />
                                        </a>
                                      )}
                                    </div>
                                    {p.email && (
                                      <span className="player-linked-chip" title="Correo registrado">
                                        <Mail size={11} />
                                        <span>{p.email}</span>
                                      </span>
                                    )}
                                    {p.notas && <small className="player-note">{p.notas}</small>}
                                  </div>
                                </td>

                                {/* CC COINS */}
                                <td className="col-cc-coins" style={{ textAlign: "center" }}>
                                  <div className="cc-coins-cell">
                                    <span className="coin-chip">
                                      🪙
                                      <CeldaNumero
                                        valor={playerCoins}
                                        etiqueta={`Victorias de ${p.nombre}`}
                                        onGuardar={(nuevo) => handleGuardarResultado(p, { wins: Number(nuevo) || 0 })}
                                      />
                                    </span>
                                    <small className="coin-fiat-eq">${(playerCoins * 2000).toLocaleString("es-CO")}</small>
                                  </div>
                                </td>

                                {/* PREMIO GANADO CON EDICIÓN INLINE */}
                                <td className="col-prize">
                                  {editandoPremioId === p.id ? (
                                    <div className="edit-prize-inline">
                                      <input
                                        type="text"
                                        value={textoPremioEdicion}
                                        onChange={(e) => setTextoPremioEdicion(e.target.value)}
                                        placeholder="Premio en producto físico"
                                        autoFocus
                                      />
                                      <button
                                        type="button"
                                        className="btn-save-inline-prize"
                                        onClick={() => handleGuardarPremioManual(p, textoPremioEdicion)}
                                      >
                                        <Check size={13} />
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-cancel-inline-prize"
                                        onClick={() => setEditandoPremioId(null)}
                                      >
                                        <X size={13} />
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="prize-list">
                                      {premiosFisicos.length > 0 ? premiosFisicos.map((premio, premioIdx) => (
                                        <div key={`${p.id}-${premioIdx}`} className="prize-list-item">
                                          <Package size={12} />
                                          <span title={premio}>{premio}</span>
                                          {premioIdx === 0 && (
                                            <button
                                              type="button"
                                              className="btn-edit-prize-btn"
                                              title="Modificar premio"
                                              aria-label={`Modificar premio de ${p.nombre}`}
                                              onClick={() => {
                                                setEditandoPremioId(p.id);
                                                setTextoPremioEdicion(p.premioGanado || "");
                                              }}
                                            >
                                              <Edit2 size={11} />
                                            </button>
                                          )}
                                        </div>
                                      )) : (
                                        <button
                                          type="button"
                                          className="btn-add-prize-placeholder"
                                          onClick={() => {
                                            setEditandoPremioId(p.id);
                                            setTextoPremioEdicion("");
                                          }}
                                        >
                                          + Asignar premio físico
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </td>

                                <td className="col-paid">${pagado.toLocaleString("es-CO")}</td>
                                <td className="col-due">
                                  {pendiente > 0 ? (
                                    <span className="due-amount">${pendiente.toLocaleString("es-CO")}</span>
                                  ) : (
                                    <span className="due-none">$0</span>
                                  )}
                                </td>
                                <td className="col-status">
                                  <div className="payment-toggle-buttons">
                                    <button
                                      type="button"
                                      className={`btn-pay-status status-pagado ${p.estadoPago === "pagado" ? "active" : ""}`}
                                      onClick={() => handleCambiarEstadoPago(p, "pagado")}
                                      aria-pressed={p.estadoPago === "pagado"}
                                      title={`Marcar como pagado completo ($${costo.toLocaleString("es-CO")})`}
                                    >
                                      <Check size={11} />
                                      <span>Pagado</span>
                                    </button>
                                    <button
                                      type="button"
                                      className={`btn-pay-status status-abono ${p.estadoPago === "abono" ? "active" : ""}`}
                                      onClick={() => handleCambiarEstadoPago(p, "abono")}
                                      aria-pressed={p.estadoPago === "abono"}
                                      title="Registrar el total abonado hasta ahora"
                                    >
                                      <span>Abono</span>
                                    </button>
                                    <button
                                      type="button"
                                      className={`btn-pay-status status-debe ${p.estadoPago === "debe" ? "active" : ""}`}
                                      onClick={() => handleCambiarEstadoPago(p, "debe")}
                                      aria-pressed={p.estadoPago === "debe"}
                                      title="Marcar como pendiente (Debe)"
                                    >
                                      <Clock size={11} />
                                      <span>Debe</span>
                                    </button>
                                  </div>
                                </td>
                                <td className="col-actions" style={{ textAlign: "right" }}>
                                  <button
                                    type="button"
                                    className="btn-del-player"
                                    onClick={() => handleEliminarParticipante(p)}
                                    title="Eliminar participante"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {/* ========================================================= */}
              {/* PESTAÑA 2: ECONOMÍA Y RIFA                             */}
              {/* ========================================================= */}
              {tabGestionTorneo === "economia" && (
                <div className="torneo-tab-content">
                  {(() => {
                    const sobreBase = seleccionarSobreBase(
                      catalogoPremios,
                      torneoDetalle.productoBasePremioId,
                      torneoDetalle.juego,
                      PRECIO_SOBRE_DEFECTO
                    );
                    const calculoPremios = estimarReparto(
                      torneoDetalle.participantes || [],
                      catalogoPremios,
                      torneoDetalle.juego,
                      torneoDetalle.costoInscripcion,
                      torneoDetalle.productoBasePremioId
                    );
                    const nombreSobre = sobreBase?.nombre || "Sobre de tienda";
                    const productosTorneo = torneoDetalle.productosPremios || [];
                    const repartoGuardado = saldoActualTorneo?.torneoId === torneoDetalle.id;
                    const baseId = torneoDetalle.productoBasePremioId;
                    const sobresPorPuesto = repartoGuardado
                      ? productosTorneo
                        .filter((producto) => (producto.catalogoId || producto.id) === baseId && /^\d+$/.test(String(producto.puesto)))
                        .reduce((resultado, producto) => {
                          const puesto = Number(producto.puesto);
                          resultado[puesto] = (resultado[puesto] || 0) + (Number(producto.cantidad) || 0);
                          return resultado;
                        }, {})
                      : calculoPremios.sobresPorPuesto;
                    const sobresRifa = repartoGuardado
                      ? productosTorneo
                        .filter((producto) => (producto.catalogoId || producto.id) === baseId && producto.puesto === "rifa")
                        .reduce((total, producto) => total + (Number(producto.cantidad) || 0), 0)
                      : calculoPremios.sobresRifa;
                    const valorProductos = productosTorneo.reduce(
                      (total, producto) => total + Math.max(0, Number(producto.valorCop) || 0) * Math.max(0, Number(producto.cantidad) || 0),
                      0
                    );
                    const saldoCaja = repartoGuardado ? saldoActualTorneo.montoCop : calculoPremios.saldoRestanteCOP;
                    return (
                      <>
                        <div className="torneo-economic-pool-card">
                          <div className="tep-header">
                            <div className="tep-title-group">
                              <div className="tep-icon-wrap">
                                <Coins size={22} />
                              </div>
                              <div>
                                <div className="tep-title-row">
                                  <strong>Reparto del recaudo</strong>
                                  <span className="badge-tep-guarantee">
                                    <CheckCircle2 size={13} />
                                    <span>CC Coins, premios y saldo</span>
                                  </span>
                                </div>
                                <p>
                                  Cada victoria genera 1 CC Coin. El resto del pozo se reparte en productos del catálogo según el porcentaje de cada puesto; lo que no complete otro producto queda en la caja de saldos.
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn-repartir-premios"
                              onClick={abrirModalRepartirPremios}
                              disabled={torneoDetalle.stockPremiosDescontado}
                            >
                              <Gift size={15} />
                              <span>Repartir premiación</span>
                            </button>
                          </div>

                          <div className="tep-grid">
                            <div className="tep-col">
                              <span className="tep-label">Recaudo Total ({calculoPremios.numJugadores} jugadores)</span>
                              <strong className="tep-value">${calculoPremios.totalInscripcionCOP.toLocaleString("es-CO")} COP</strong>
                              <small className="tep-sub">${(torneoDetalle.costoInscripcion || 0).toLocaleString("es-CO")} COP por jugador</small>
                            </div>

                            <div className="tep-col highlight-coins">
                              <span className="tep-label">Asignado a CC Coins (Prize Wall)</span>
                              <strong className="tep-value">${calculoPremios.montoCcCoinsCOP.toLocaleString("es-CO")} COP</strong>
                              <small className="tep-sub">🪙 {calculoPremios.totalWins} Wins acumuladas ($2.000 COP/win)</small>
                            </div>

                            <div className="tep-col highlight-packs">
                              <span className="tep-label">Pozo después de CC Coins</span>
                              <strong className="tep-value">${calculoPremios.poolRestanteCOP.toLocaleString("es-CO")} COP</strong>
                              <small className="tep-sub">{repartoGuardado ? `$${valorProductos.toLocaleString("es-CO")} en productos asignados` : "Pendiente de asignar desde el catálogo"}</small>
                            </div>

                            <div className="tep-col">
                              <span className="tep-label">{repartoGuardado ? "Saldo en caja" : "Saldo estimado"}</span>
                              <strong className="tep-value">${saldoCaja.toLocaleString("es-CO")} COP</strong>
                              <small className="tep-sub">{repartoGuardado ? "Acumulado con los demás torneos" : "Se guarda al confirmar el reparto"}</small>
                            </div>
                          </div>

                          <div className="tep-footer-bar">
                            <span className="tep-footer-note">
                              Sobre base: <strong>{nombreSobre}</strong> · Valor unitario: <strong>${calculoPremios.precioSobre.toLocaleString("es-CO")} COP</strong> · El inventario se descuenta por separado.
                            </span>
                          </div>
                        </div>

                        {/* Desglose de Premios por Puesto */}
                        <div className="torneo-prize-breakdown-card">
                          <h4 className="tpb-title">
                            <Trophy size={16} className="text-accent" />
                            <span>{repartoGuardado ? "Premios asignados" : "Estimación por puesto"} ({calculoPremios.numJugadores} jugadores)</span>
                          </h4>
                          <div className="tpb-grid">
                            {Array.from({ length: calculoPremios.puestosPremiados || 4 }, (_, i) => i + 1).map((puesto) => {
                              const premiosPuesto = repartoGuardado
                                ? (torneoDetalle.participantes || []).flatMap((participante) => {
                                  return numeroPuesto(participante.puesto) === puesto ? participante.productosPremios || [] : [];
                                }).filter((producto) => producto.puesto !== "rifa")
                                : [];
                              const descripcion = repartoGuardado
                                ? premiosPuesto.map(describirPremio).join(" · ")
                                : `${sobresPorPuesto[puesto] ?? 0}x ${nombreSobre}`;
                              return (
                                <div key={puesto} className={`tpb-col ${["tpb-gold", "tpb-silver", "tpb-bronze"][puesto - 1] || "tpb-star"}`}>
                                  <span className="tpb-pos">{["🏆", "🥈", "🥉"][puesto - 1] || "⭐"} {puesto}° Lugar</span>
                                  <strong>{descripcion || "Sin premio asignado"}</strong>
                                  <p>CC Coins por victorias se registran aparte.</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {calculoPremios.numJugadores < 5 ? (
                          <div className="torneo-rifa-nota">
                            <Gift size={18} />
                            <span>{calculoPremios.numJugadores === 4 ? "No aplica rifa para torneos de 4 participantes." : "La rifa está disponible desde 5 participantes."}</span>
                          </div>
                        ) : sobresRifa > 0 ? (
                          <div className="torneo-rifa-bar">
                            <div className="trb-info">
                              <Gift size={22} className="text-accent" />
                              <div>
                                <strong>Sobre reservado para la rifa ({sobresRifa})</strong>
                                <p>Elegibles: participantes que recibieron máximo 1 sobre de tienda. Se habilita desde 5 jugadores.</p>
                              </div>
                            </div>

                            <div className="trb-action-wrap">
                              {torneoDetalle.ganadorRifa ? (
                                <div className="trb-winner-pill">
                                  <Sparkles size={14} className="text-accent" />
                                  <span>
                                    Ganador: <strong>{torneoDetalle.ganadorRifa.nickname || torneoDetalle.ganadorRifa.nombre}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    className="btn-re-sortear"
                                    onClick={handleSortearRifa}
                                    disabled={sorteandoRifa || !repartoGuardado}
                                  >
                                    <RefreshCw size={12} className={sorteandoRifa ? "spin" : ""} />
                                    <span>Re-sortear</span>
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  className="btn-sortear-rifa-primary"
                                  onClick={handleSortearRifa}
                                  disabled={sorteandoRifa || !repartoGuardado}
                                >
                                  <Sparkles size={14} />
                                  <span>{sorteandoRifa ? "Sorteando..." : repartoGuardado ? "Sortear rifa" : "Guarda el reparto para sortear"}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="torneo-rifa-nota">
                            <Gift size={18} />
                            <span>No hay un sobre reservado. Reparte la premiación para calcular si el pozo alcanza.</span>
                          </div>
                        )}

                        {notifRifa && (
                          <div className="trb-notification-banner">
                            <CheckCircle2 size={16} />
                            <span>{notifRifa}</span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}

              {/* ========================================================= */}
              {/* PESTAÑA 3: PREMIOS DE TIENDA & INVENTARIO                 */}
              {/* ========================================================= */}
              {tabGestionTorneo === "productos_premios" && (
                <div className="torneo-prize-products-container">
                  {/* PANEL DE CONTROL DE SINCRONIZACIÓN DE STOCK Y PRODUCTOS DE TORNEO */}
                  {(() => {
                    const resumenStock = obtenerResumenStockTorneo(torneoDetalle);
                    const productoBase = catalogoPremios.find(
                      (producto) => producto.id === torneoDetalle.productoBasePremioId
                    );

                    return (
                      <div className="torneo-sync-inventory-panel">
                        <div className="tsip-header">
                          <div className="tsip-title-group">
                            <div className="tsip-icon-badge">
                              <Package size={22} />
                            </div>
                            <div>
                              <div className="tsip-title-row">
                                <h4 className="tsip-title">Sincronización de Premios con Inventario</h4>
                                <span className="badge-tep-guarantee">
                                  <Sparkles size={13} />
                                  <span>Descuento independiente</span>
                                </span>
                              </div>
                              <p className="tsip-sub">
                                Guarda la distribución sin tocar el inventario. Cuando confirmes la entrega, descuenta aquí las unidades asignadas.
                              </p>
                            </div>
                          </div>

                          <div className="tsip-status-badge">
                            {torneoDetalle.stockPremiosDescontado ? (
                              <span className="badge-stock-descontado-ok">
                                <Check size={13} /> Stock Descontado en Inventario
                              </span>
                            ) : (
                              <span className="badge-stock-pendiente">
                                <Clock size={13} /> Pendiente por Descontar
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="tsip-booster-select-row">
                          <div className="tsip-bs-info">
                            <strong className="tsip-bs-label">Sobre base:</strong>
                            <span className="tsip-bs-desc">
                              {productoBase
                                ? `${productoBase.nombre} • $${Number(productoBase.valorCop || 0).toLocaleString("es-CO")} COP`
                                : "Se elige dentro de Repartir premiación."}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="btn-sync-action secondary"
                            onClick={abrirModalRepartirPremios}
                            disabled={torneoDetalle.stockPremiosDescontado}
                          >
                            <Gift size={14} />
                            <span>Repartir premiación</span>
                          </button>
                        </div>

                        {/* Checklist de disponibilidad en tiempo real */}
                        {resumenStock && (
                          <div className="tsip-checklist-grid">
                            {resumenStock.requeridos.map((reqItem) => (
                              <div key={reqItem.id} className={`tsip-check-card ${reqItem.suficiente ? "status-ok" : "status-deficit"}`}>
                                <div className="tsip-card-thumb">
                                  {reqItem.imagen ? (
                                    <img src={reqItem.imagen} alt={reqItem.nombre} />
                                  ) : (
                                    <Package size={24} />
                                  )}
                                </div>
                                <div className="tsip-card-content">
                                  <div className="tsip-card-title-row">
                                    <strong className="tsip-item-name" title={reqItem.nombre}>{reqItem.nombre}</strong>
                                    <span className={`tsip-status-pill ${reqItem.suficiente ? "pill-ok" : "pill-warn"}`}>
                                      {reqItem.suficiente ? "✅ Stock Disponible" : "⚠️ Stock Insuficiente"}
                                    </span>
                                  </div>
                                  <div className="tsip-card-metric-row">
                                    <span>Necesarios: <strong>{reqItem.requerido} uds</strong></span>
                                    <span>En Inventario: <strong className={reqItem.suficiente ? "text-success" : "text-danger"}>{reqItem.stockActual} uds</strong></span>
                                  </div>
                                  <span className="tsip-card-detail">{reqItem.detalle}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="tsip-action-bar">
                          <div className="tsip-left-actions">
                            {torneoDetalle.stockPremiosDescontado ? (
                              <span className="tsip-recalc-status">
                                Inventario descontado. Revierte el descuento para cambiar la premiación.
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="btn-sync-action primary"
                                onClick={handleDescontarStockPremios}
                                disabled={descontandoStock || !torneoDetalle.productosPremios?.length || !resumenStock?.todoSuficiente}
                                title="Descuenta las unidades asignadas del inventario"
                              >
                                <CheckCircle2 size={14} />
                                <span>{descontandoStock ? "Descontando..." : "Descontar inventario"}</span>
                              </button>
                            )}
                          </div>

                          <div className="tsip-right-actions">
                            {torneoDetalle.stockPremiosDescontado && (
                              <button
                                type="button"
                                className="btn-sync-action danger"
                                onClick={handleRevertirStock}
                                title="Devuelve al inventario del catálogo los productos descontados para este torneo"
                              >
                                <RefreshCw size={14} />
                                <span>Revertir Descuento</span>
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-sync-action neutral"
                              onClick={() => setModalCatalogoAbierto(true)}
                              title="Abrir catálogo para añadir stock o nuevos productos"
                            >
                              <Package size={14} />
                              <span>Catálogo ({catalogoPremios.length})</span>
                            </button>
                            <button
                              type="button"
                              className="btn-sync-action neutral"
                              onClick={handleCargarKitsMensuales}
                              title="Reponer inventario de kits mensuales Bandai (7 Winner + 56 Tournament Packs)"
                            >
                              <Gift size={14} />
                              <span>Cargar Kits Mensuales</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="prize-products-header-row" style={{ marginTop: "24px" }}>
                    <div>
                      <div className="pp-title-with-badge">
                        <h4 className="pp-title">Productos configurados</h4>
                      </div>
                      <p className="pp-subtitle">
                        Asignación por puesto y unidades que se descontarán del inventario.
                      </p>
                    </div>

                    <div className="pp-header-actions">
                      <button
                        type="button"
                        className="btn-abrir-cat-modal"
                        onClick={() => setModalCatalogoAbierto(true)}
                        title="Abrir el catálogo general para agregar productos o ajustar stock"
                      >
                        <Package size={15} />
                        <span>Abrir Catálogo ({catalogoPremios.length})</span>
                      </button>
                    </div>
                  </div>

                  {mensajeProdPremio && (
                    <div className="pp-success-toast">
                      <CheckCircle2 size={16} />
                      <span>{mensajeProdPremio}</span>
                    </div>
                  )}

                  {/* Grilla de productos ya vinculados a este torneo */}
                  <div className="prize-products-list-wrapper">
                    <div className="pp-list-header">
                      <h5>Premios del torneo ({torneoDetalle.productosPremios?.length || 0})</h5>
                      <span className="pp-list-counter">
                        {torneoDetalle.participantes?.length || 0} jugadores inscritos
                      </span>
                    </div>

                    {(!torneoDetalle.productosPremios || torneoDetalle.productosPremios.length === 0) ? (
                      <div className="pp-empty-state">
                        <Package size={34} />
                        <p>La premiación todavía no está repartida.</p>
                        <small>Elige productos del catálogo y revisa cómo se asignan antes de guardar.</small>
                        <button type="button" className="btn-repartir-premios" onClick={abrirModalRepartirPremios}>
                          <Gift size={15} />
                          <span>Repartir premiación</span>
                        </button>
                      </div>
                    ) : (
                      <div className="prize-products-grid">
                        {torneoDetalle.productosPremios.map((prod) => {
                          const puestoLabel =
                            prod.puesto === "1" ? "🏆 1° Lugar" :
                            prod.puesto === "2" ? "🥈 2° Lugar" :
                            prod.puesto === "3" ? "🥉 3° Lugar" :
                            prod.puesto === "4" ? "⭐ 4° Lugar" :
                            prod.puesto === "top4" ? "🎖️ Top 4" :
                            prod.puesto === "top8" ? "🎖️ Top 8" :
                            prod.puesto === "todos" ? "🎁 Todos los participantes" :
                            prod.puesto === "rifa" ? "🎲 Rifa" :
                            prod.puesto === "divisible" ? "Producto divisible" :
                            `Puesto ${prod.puesto}`;

                          const catProd = catalogoPremios.find(
                            (c) => c.id === prod.catalogoId || c.nombre.toLowerCase().trim() === prod.nombre.toLowerCase().trim()
                          );

                          return (
                            <div key={prod.id} className="prize-product-card">
                              <div className="pp-card-thumb-wrap">
                                {prod.imagen ? (
                                  <img src={prod.imagen} alt={prod.nombre} className="pp-card-thumb-img" />
                                ) : (
                                  <div className="pp-card-thumb-fallback">
                                    <Package size={22} />
                                  </div>
                                )}
                                <span className="pp-card-qty-badge">{prod.cantidad}x</span>
                              </div>

                              <div className="pp-card-details">
                                <span className="pp-card-puesto-tag">{puestoLabel}</span>
                                <strong className="pp-card-name" title={prod.nombre}>{prod.nombre}</strong>
                                <div className="pp-card-meta-row">
                                  {catProd ? (
                                    <span className="pp-card-cat-stock">
                                      Stock en catálogo: <strong>{catProd.stock}</strong>
                                    </span>
                                  ) : null}
                                  {Number(prod.valorCop) > 0 && (
                                    <span className="pp-card-valor">
                                      ${Number(prod.valorCop).toLocaleString("es-CO")} COP
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {modalRepartirPremiosAbierto && torneoDetalle && (
        <div
          className="torneo-modal-backdrop reparto-modal-backdrop"
          onClick={() => setModalRepartirPremiosAbierto(false)}
        >
          <div
            className="torneo-modal-dialog modal-large reparto-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reparto-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="torneo-modal-header">
              <div className="torneo-modal-header-info">
                <div className="modal-badge-row">
                  <span className="modal-badge">Reparto personalizado</span>
                  <span className="modal-state-badge">{torneoDetalle.participantes?.length || 0} participantes</span>
                </div>
                <h2 id="reparto-modal-title" className="modal-title">Repartir premiación</h2>
                <p className="modal-subtitle">Elige productos; el resto se completa en sobres y el efectivo incompleto va a la caja.</p>
              </div>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setModalRepartirPremiosAbierto(false)}
                aria-label="Cerrar reparto"
              >
                <X size={18} />
              </button>
            </div>

            {(() => {
              const reparto = previsualizacionReparto?.reparto;
              const montoSeleccionado = productosSeleccionadosReparto.reduce(
                (total, seleccion) => total + (Number(seleccion.producto.valorCop) || 0) * seleccion.cantidad,
                0
              );
              const cantidadSeleccionada = productosSeleccionadosReparto.reduce(
                (total, seleccion) => total + seleccion.cantidad,
                0
              );
              const idsSobresManuales = new Set(
                productosSeleccionadosReparto
                  .filter(({ producto }) => String(producto.categoria || "").trim().toLowerCase() === "sobres"
                    && producto.divisible !== true)
                  .map(({ producto }) => producto.id)
              );
              const sobresManualesAsignados = (reparto?.productosConfigurados || [])
                .filter((producto) => idsSobresManuales.has(producto.catalogoId))
                .reduce((total, producto) => total + (Number(producto.cantidad) || 0), 0);
              const noAsignadosPorProducto = (reparto?.productosSinAsignar || []).reduce((resultado, producto) => {
                resultado.set(producto.id, (resultado.get(producto.id) || 0) + producto.cantidad);
                return resultado;
              }, new Map());
              const seExcedePresupuesto = reparto
                && montoSeleccionado > reparto.presupuestoPremios + 1e-7;

              return (
                <>
                  <div className="torneo-modal-body reparto-modal-body">
                    <div className="reparto-layout">
                      <div className="reparto-main">
                        <section className="reparto-base-section">
                          <div className="reparto-section-heading">
                            <div>
                              <h3>Sobre para la rifa y el remanente</h3>
                              <p>Elige un sobre individual. Las cajas divisibles se seleccionan abajo.</p>
                            </div>
                            <span className="reparto-section-count">{productoBaseReparto ? "1 sobre base" : "Sin sobre base"}</span>
                          </div>
                          <div className="reparto-base-options">
                            <button
                              type="button"
                              className={`reparto-base-option reparto-base-none ${!productoBaseRepartoId ? "selected" : ""}`}
                              aria-pressed={!productoBaseRepartoId}
                              onClick={() => seleccionarSobreBaseReparto("")}
                            >
                              <span className="reparto-base-radio" />
                              <span className="reparto-base-option-info">
                                <strong>Guardar el restante en caja</strong>
                                <small>No reservar sobres ni rifa</small>
                              </span>
                            </button>
                            {sobresDisponiblesReparto.map((producto) => {
                              const sinStock = Number(producto.stock) < 1;
                              return (
                                <button
                                  key={producto.id}
                                  type="button"
                                  className={`reparto-base-option ${productoBaseRepartoId === producto.id ? "selected" : ""}`}
                                  aria-pressed={productoBaseRepartoId === producto.id}
                                  disabled={sinStock}
                                  onClick={() => seleccionarSobreBaseReparto(producto.id)}
                                >
                                  <span className="reparto-base-radio" />
                                  <span className="reparto-base-option-info">
                                    <strong>{producto.nombre}</strong>
                                    <small>${Number(producto.valorCop).toLocaleString("es-CO")} · Stock {producto.stock}</small>
                                  </span>
                                  {producto.imagen && <img src={producto.imagen} alt="" />}
                                </button>
                              );
                            })}
                          </div>
                          <p className="reparto-base-note">
                            Desde 5 participantes se reserva uno para la rifa. El saldo combinado compra sobres adicionales antes de dejar efectivo en caja.
                          </p>
                        </section>

                        <div className="reparto-list-heading">
                          <div className="reparto-section-heading">
                            <div>
                            <h3>Productos del catálogo</h3>
                              <p>Agrega los premios; las cajas divisibles entregan sus piezas en orden a los participantes.</p>
                            </div>
                            <span className="reparto-section-count">
                              {cantidadSeleccionada} {cantidadSeleccionada === 1 ? "unidad elegida" : "unidades elegidas"}
                            </span>
                          </div>
                        </div>
                        {reparto?.puestosSinJugador.length > 0 && (
                          <div className="reparto-warning" role="status">
                            <AlertCircle size={16} />
                            <span>
                              {reparto.puestosSinJugador.length === reparto.puestosPremiados
                                ? "Ningún jugador tiene un puesto premiado, así que todo el pozo quedaría en caja. Escribe los puestos en «Jugadores & Posiciones» antes de repartir."
                                : `Nadie tiene el puesto ${reparto.puestosSinJugador.join(", ")}; su parte se reparte entre los demás puestos premiados.`}
                            </span>
                          </div>
                        )}
                        {reparto && (
                          <p className={`reparto-budget-line ${seExcedePresupuesto ? "over-budget" : ""}`}>
                            {seExcedePresupuesto
                              ? `La selección supera el pozo por $${(montoSeleccionado - reparto.presupuestoPremios).toLocaleString("es-CO")}.`
                              : `Selección $${montoSeleccionado.toLocaleString("es-CO")} · quedan $${(reparto.presupuestoPremios - montoSeleccionado).toLocaleString("es-CO")} para productos.`}
                          </p>
                        )}

                        <div className="reparto-catalog-tools">
                          <label className="reparto-search">
                            <Search size={16} aria-hidden="true" />
                            <input
                              type="search"
                              value={busquedaProductosReparto}
                              onChange={(evento) => setBusquedaProductosReparto(evento.target.value)}
                              placeholder="Buscar por nombre o categoría"
                              aria-label="Buscar productos del catálogo"
                            />
                          </label>
                          <div className="reparto-category-filters" role="group" aria-label="Filtrar productos por categoría">
                            {categoriasDisponiblesReparto.map((categoria) => (
                              <button
                                key={categoria}
                                type="button"
                                className={categoriaProductosReparto === categoria ? "active" : ""}
                                aria-pressed={categoriaProductosReparto === categoria}
                                onClick={() => setCategoriaProductosReparto(categoria)}
                              >
                                {categoria === "todos" ? "Todos" : categoria}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="reparto-product-list">
                          {productosFiltradosReparto.map((producto) => {
                            const cantidad = Number(seleccionProductosReparto[producto.id]) || 0;
                            const sinPrecio = Number(producto.valorCop) <= 0;
                            const stockAgotado = Number(producto.stock) <= 0;
                            const superaPresupuesto = reparto
                              && montoSeleccionado + Number(producto.valorCop) > reparto.presupuestoPremios + 1e-7;
                            return (
                              <div key={producto.id} className={`reparto-product-row ${cantidad > 0 ? "selected" : ""}`}>
                                <div className="reparto-product-image">
                                  {producto.imagen ? <img src={producto.imagen} alt="" /> : <Package size={18} />}
                                </div>
                                <div className="reparto-product-info">
                                  <strong>{producto.nombre}</strong>
                                  <span>{producto.categoria || "Sin categoría"} · Stock {producto.stock}{producto.divisible ? ` · ${producto.partes} piezas por caja` : ""}</span>
                                </div>
                                <div className="reparto-product-price">
                                  {sinPrecio ? <span>Sin valor</span> : (
                                    <>
                                      <span>${Number(producto.valorCop).toLocaleString("es-CO")}</span>
                                      {superaPresupuesto && reparto && (
                                        <small>
                                          Faltan ${(Number(producto.valorCop) - Math.max(0, reparto.presupuestoPremios - montoSeleccionado)).toLocaleString("es-CO")} para agregar otro.
                                        </small>
                                      )}
                                    </>
                                  )}
                                </div>
                                {cantidad > 0 ? (
                                  <div className="reparto-quantity-control" aria-label={`Cantidad de ${producto.nombre}`}>
                                    <button
                                      type="button"
                                      aria-label={`Quitar una unidad de ${producto.nombre}`}
                                      onClick={() => cambiarCantidadProductoReparto(producto, -1)}
                                    >
                                      <Minus size={14} />
                                    </button>
                                    <span aria-live="polite">{cantidad}</span>
                                    <button
                                      type="button"
                                      aria-label={`Agregar una unidad de ${producto.nombre}`}
                                      disabled={sinPrecio || stockAgotado || cantidad >= Number(producto.stock) || superaPresupuesto}
                                      title={superaPresupuesto ? "Supera el presupuesto disponible para productos." : undefined}
                                      onClick={() => cambiarCantidadProductoReparto(producto, 1)}
                                    >
                                      <Plus size={14} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    className="reparto-add-product"
                                    disabled={sinPrecio || stockAgotado || superaPresupuesto}
                                    title={superaPresupuesto ? "Supera el presupuesto disponible para productos." : undefined}
                                    onClick={() => cambiarCantidadProductoReparto(producto, 1)}
                                  >
                                    <Plus size={15} />
                                    Añadir
                                  </button>
                                )}
                              </div>
                            );
                          })}
                          {productosFiltradosReparto.length === 0 && (
                            <p className="reparto-empty">
                              {productosDisponiblesReparto.length === 0
                                ? "No hay productos disponibles en el catálogo."
                                : "No encontramos productos con esa búsqueda o categoría."}
                            </p>
                          )}
                        </div>
                        {(kitsReparto.productos.length > 0 || kitsReparto.avisos.length > 0) && (
                          <label className="reparto-kit-note reparto-kit-check">
                            <input
                              type="checkbox"
                              checked={incluirKitsReparto && kitsReparto.productos.length > 0}
                              disabled={kitsReparto.productos.length === 0}
                              onChange={(e) => setIncluirKitsReparto(e.target.checked)}
                            />
                            <span>
                              Incluir kits gratuitos de Bandai (no consumen el pozo)
                              {kitsReparto.productos.length > 0 && `: ${kitsReparto.productos
                                .map((kit) => `${kit.nombre} → ${kit.puesto === "1" ? "1° lugar" : "todos"}`).join(" · ")}`}
                              {kitsReparto.avisos.length > 0 && `. Sin stock suficiente: ${kitsReparto.avisos.join("; ")}`}
                            </span>
                          </label>
                        )}
                      </div>

                      <aside className="reparto-summary">
                        <div className="reparto-pool-total">
                          <span>Pozo después de CC Coins</span>
                          <strong>${(reparto?.poolRestanteCOP || 0).toLocaleString("es-CO")}</strong>
                          <small>Recaudo ${((reparto?.totalInscripcionCOP) || 0).toLocaleString("es-CO")} − CC Coins ${((reparto?.montoCcCoinsCOP) || 0).toLocaleString("es-CO")}</small>
                        </div>

                        {reparto ? (
                          <>
                            <dl className="reparto-totals">
                              <div><dt>Productos asignados</dt><dd>${reparto.costoProductosCOP.toLocaleString("es-CO")}</dd></div>
                              {montoSeleccionado > reparto.costoProductosCOP && (
                                <div><dt>Productos no asignados</dt><dd>${(montoSeleccionado - reparto.costoProductosCOP).toLocaleString("es-CO")}</dd></div>
                              )}
                              <div><dt>Disponible para productos</dt><dd>${reparto.presupuestoPremios.toLocaleString("es-CO")}</dd></div>
                              <div><dt>Sobre base</dt><dd>{productoBaseReparto ? `$${Number(productoBaseReparto.valorCop).toLocaleString("es-CO")}` : "No elegido"}</dd></div>
                              <div><dt>Sobres base para puestos</dt><dd>{Object.values(reparto.sobresPorPuesto).reduce((a, b) => a + b, 0)}</dd></div>
                              <div><dt>Sobres manuales asignados</dt><dd>{sobresManualesAsignados}</dd></div>
                              <div><dt>Sobre de rifa</dt><dd>{reparto.sobresRifa}</dd></div>
                              <div className="reparto-balance"><dt>Saldo efectivo en caja</dt><dd>${reparto.saldoRestanteCOP.toLocaleString("es-CO")}</dd></div>
                            </dl>
                            <p className="reparto-balance-note">
                              Los CC Coins (${reparto.montoCcCoinsCOP.toLocaleString("es-CO")}) ya se descontaron. Este es el efectivo que no completa otro producto.
                            </p>

                            <div className="reparto-selected-products">
                              <h3>Tu selección</h3>
                              {productosSeleccionadosReparto.length > 0 ? (
                                productosSeleccionadosReparto.map(({ producto, cantidad }) => (
                                  <div key={producto.id}>
                                    <span>{cantidad}× {producto.nombre}</span>
                                    <strong>${(Number(producto.valorCop) * cantidad).toLocaleString("es-CO")}</strong>
                                  </div>
                                ))
                              ) : (
                                <p>Aún no agregas productos del catálogo.</p>
                              )}
                            </div>

                            <div className="reparto-preview">
                              <h3>Entrega por participante</h3>
                              {participantesOrdenadosReparto.map((participante) => {
                                const premios = reparto.premiosPorParticipante.get(participante.id) || [];
                                if (premios.length === 0) return null;
                                return (
                                  <div key={participante.id} className="reparto-preview-row">
                                    <span>{participante.puesto || "—"}</span>
                                    <div>
                                      <strong>{participante.nombre || "Participante"}</strong>
                                      <small>
                                        {premios.map((premio) => (
                                          <span key={premio.id}>
                                            {describirPremio(premio)}
                                          </span>
                                        ))}
                                      </small>
                                    </div>
                                  </div>
                                );
                              })}
                              {!participantesOrdenadosReparto.some(
                                (participante) => (reparto.premiosPorParticipante.get(participante.id) || []).length > 0
                              ) && <p className="reparto-empty">Elige productos para ver la entrega aquí.</p>}
                            </div>
                          </>
                        ) : (
                          <p className="reparto-error">{previsualizacionReparto?.error || "No se pudo calcular la distribución."}</p>
                        )}
                      </aside>
                    </div>

                    {seExcedePresupuesto && (
                      <div className="reparto-error" role="alert">
                        La selección supera el presupuesto para productos. Reduce las unidades; no se guardará una premiación incompleta.
                      </div>
                    )}
                    {errorSeleccionReparto && (
                      <div className="reparto-error" role="alert">
                        {errorSeleccionReparto}
                      </div>
                    )}
                    {noAsignadosPorProducto.size > 0 && (
                      <div className="reparto-warning">
                        <AlertCircle size={16} />
                        <span>
                          No caben en el saldo disponible: {[...noAsignadosPorProducto.entries()].map(([id, cantidad]) => {
                            const producto = catalogoPremios.find((item) => item.id === id);
                            return `${cantidad}x ${producto?.nombre || "producto"}`;
                          }).join(", ")}. Ajusta las cantidades si quieres asignarlos; el saldo restante queda en caja.
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="reparto-modal-footer">
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => setModalRepartirPremiosAbierto(false)}
                      disabled={guardandoReparto}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn-reparto-save"
                      onClick={handleGuardarReparticion}
                      disabled={guardandoReparto || !reparto || seExcedePresupuesto || noAsignadosPorProducto.size > 0 || torneoDetalle.stockPremiosDescontado || !torneoDetalle.participantes?.length}
                    >
                      <CheckCircle2 size={16} />
                      {guardandoReparto ? "Guardando..." : "Guardar reparto"}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: CREAR O EDITAR TORNEO                            */}
      {/* ========================================================= */}
      {modalTorneoAbierto && (
        <div className="torneo-modal-backdrop" onClick={() => setModalTorneoAbierto(false)}>
          <div
            className="torneo-modal-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="torneo-modal-header">
              <div>
                <span className="modal-badge">{torneoEditando ? "Edición" : "Nuevo Evento"}</span>
                <h2 className="modal-title">{torneoEditando ? "Editar Torneo" : "Crear Nuevo Torneo"}</h2>
              </div>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setModalTorneoAbierto(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGuardarTorneo} className="torneo-modal-body form-body">
              <div className="form-cols-row">
                <label className="form-field full-width">
                  <span>Nombre del Torneo *</span>
                  <input
                    type="text"
                    placeholder="Ej: Store Championship OP-09 / Torneo Inaugural Riftbound"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    required
                  />
                </label>
              </div>

              <div className="form-cols-row">
                <label className="form-field">
                  <span>Juego / TCG *</span>
                  <select
                    value={formJuego}
                    onChange={(e) => setFormJuego(e.target.value)}
                  >
                    <option value="One Piece TCG">One Piece TCG</option>
                    <option value="Riftbound TCG">Riftbound TCG</option>
                  </select>
                </label>

                <label className="form-field">
                  <span>Formato *</span>
                  <input
                    type="text"
                    placeholder="Ej: Estándar Suizo, Sellado, Commander"
                    value={formFormato}
                    onChange={(e) => setFormFormato(e.target.value)}
                  />
                </label>

                <label className="form-field">
                  <span>Estado del Evento</span>
                  <select
                    value={formEstado}
                    onChange={(e) => setFormEstado(e.target.value)}
                  >
                    <option value="proximo">Próximo</option>
                    <option value="en_curso">En Curso</option>
                    <option value="finalizado">Finalizado</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </label>
              </div>

              <div className="form-cols-row">
                <label className="form-field">
                  <span>Fecha y Hora *</span>
                  <input
                    type="datetime-local"
                    value={formFecha}
                    onChange={(e) => setFormFecha(e.target.value)}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>Inscripción en COP *</span>
                  <input
                    type="number"
                    placeholder="30000"
                    value={formCosto}
                    onChange={(e) => setFormCosto(e.target.value)}
                    required
                  />
                </label>

                <label className="form-field">
                  <span>Cupo Máximo de Jugadores</span>
                  <input
                    type="number"
                    placeholder="16"
                    value={formCupo}
                    onChange={(e) => setFormCupo(e.target.value)}
                  />
                </label>
              </div>

              <div className="form-cols-row">
                <label className="form-field full-width">
                  <span>Lugar / Sede *</span>
                  <input
                    type="text"
                    placeholder={`Ej: ${LUGAR_DEFECTO}`}
                    value={formLugar}
                    onChange={(e) => setFormLugar(e.target.value)}
                    required
                  />
                </label>
              </div>

              <div className="torneo-form-premiacion-banner">
                <Package size={18} />
                <div>
                  <strong>Premiación en Productos de la Tienda (Catálogo)</strong>
                  <p>
                    No se entrega premiación en efectivo. Todos los premios (Displays, Sobres Oficiales, Tournament Packs y Cartas Winner) se vinculan directamente desde el <em>Catálogo de Premios</em> de la tienda y se descuentan del inventario físico en automático.
                  </p>
                </div>
              </div>

              <div className="form-cols-row">
                <label className="form-field">
                  <span>Gastos Operativos del Torneo (COP)</span>
                  <input
                    type="number"
                    placeholder="Ej: 120000 (jueces, refrigerio, etc.)"
                    value={formGastos}
                    onChange={(e) => setFormGastos(e.target.value)}
                  />
                </label>

                <label className="form-field">
                  <span>Reglas / Notas</span>
                  <input
                    type="text"
                    placeholder="Ej: Traer decklist impresa, rondas de 45 min"
                    value={formNotas}
                    onChange={(e) => setFormNotas(e.target.value)}
                  />
                </label>
              </div>

              <div className="modal-form-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setModalTorneoAbierto(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-save-torneo">
                  <Check size={16} />
                  <span>{torneoEditando ? "Guardar Cambios" : "Crear Torneo"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: IMPORTADOR AUTOMÁTICO BANDAI TCG+ / RIFTBOUND   */}
      {/* ========================================================= */}
      {modalImportarAbierto && (
        <div className="torneo-modal-backdrop" onClick={() => setModalImportarAbierto(false)}>
          <div
            className="torneo-modal-dialog modal-large modal-import-bandai"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="torneo-modal-header">
              <div>
                <span className="modal-badge badge-sparkles">
                  <Sparkles size={12} /> Auto-Importador Bandai / Riftbound
                </span>
                <h2 className="modal-title">
                  {torneoDestinoImportacion
                    ? `Importar Resultados a: ${torneoDestinoImportacion.nombre}`
                    : "Crear Torneo desde Tabla Bandai TCG+ / Riftbound"}
                </h2>
                <p className="modal-subtitle">
                  Pega el texto copiado de la tabla de Bandai TCG+. Detectaremos automáticamente los Nicknames,
                  IDs de Bandai, puestos y asignaremos los premios.
                </p>
              </div>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setModalImportarAbierto(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmarImportacion} className="torneo-modal-body form-body">
              {/* Ejemplo y tabla de resultados */}
              <div className="import-source-toolbar">
                <button
                  type="button"
                  className="btn-import-sample"
                  onClick={cargarEjemploBandai}
                  title="Cargar la tabla de ejemplo de Bandai"
                >
                  <Sparkles size={14} />
                  <span>Cargar Ejemplo</span>
                </button>
              </div>

              <div className="import-text-box">
                <label className="form-field full-width">
                  <span className="import-label-flex">
                    <span>Pega aquí la tabla de posiciones copiada de Bandai TCG+</span>
                    <small>Formato: Posición | Membership Number | Nickname | Puntos | OMW %</small>
                  </span>
                  <textarea
                    rows={6}
                    className="import-textarea"
                    placeholder={`Posición\tMembership Number\tUsuarioname\tPuntos de victoria\tOMW %\n1\t0000205267\t[BC] JackPoe\t12\t52%\n2\t0000780406\tdanieldlora\t9\t64.5%\n3\t0000014931\tNiñojackie\t9\t52%`}
                    value={importTexto}
                    onChange={(e) => setImportTexto(e.target.value)}
                  />
                </label>
              </div>

              {/* Datos Generales del Torneo */}
              {!torneoDestinoImportacion && (
                <div className="import-tournament-fields">
                  <h4 className="import-section-heading">Configuración del Evento</h4>
                  <div className="form-cols-row">
                    <label className="form-field">
                      <span>Nombre del Torneo *</span>
                      <input
                        type="text"
                        value={importNombre}
                        onChange={(e) => setImportNombre(e.target.value)}
                        required
                      />
                    </label>

                    <label className="form-field">
                      <span>Juego Oficial *</span>
                      <select
                        value={importJuego}
                        onChange={(e) => setImportJuego(e.target.value)}
                      >
                        <option value="One Piece TCG">One Piece TCG</option>
                        <option value="Riftbound TCG">Riftbound TCG</option>
                      </select>
                    </label>

                    <label className="form-field">
                      <span>Fecha del torneo *</span>
                      <input
                        type="datetime-local"
                        value={importFecha}
                        onChange={(e) => setImportFecha(e.target.value)}
                        required
                      />
                    </label>

                    <label className="form-field">
                      <span>Inscripción por Jugador (COP)</span>
                      <input
                        type="number"
                        min="0"
                        value={importCosto}
                        onChange={(e) => setImportCosto(e.target.value)}
                        required
                      />
                    </label>
                  </div>

                  <div className="import-premiacion-cat-info">
                    <div className="ipci-icon">
                      <Package size={18} />
                    </div>
                    <div className="ipci-text">
                      <strong>Productos pendientes de repartir</strong>
                      <p>
                        El torneo se crea con las CC Coins por victorias. Después eliges los premios del catálogo y revisas la asignación; el inventario no se descuenta al guardar.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Vista Previa de Participantes Detectados */}
              <div className="parsed-preview-box">
                <div className="parsed-preview-header">
                  <div className="pp-count-wrap">
                    <UserCheck size={18} className="text-cyan" />
                    <strong>{participantesParseados.length} Jugadores Detectados</strong>
                  </div>
                  {participantesParseados.length > 0 && (
                    <span className="parsed-pool-calc">
                      <Sparkles size={13} /> Productos físicos pendientes de asignar
                    </span>
                  )}
                </div>

                {participantesParseados.length === 0 ? (
                  <div className="parsed-empty-state">
                    <AlertCircle size={20} className="text-amber" />
                    <p>Aún no se han detectado jugadores. Haz clic en "Cargar Ejemplo" o pega el texto arriba.</p>
                  </div>
                ) : (
                  <div className="parsed-table-wrap">
                    {/* Resumen Económico del Torneo a Importar */}
                    {(() => {
                      const calculoPrev = estimacionImportacion;
                      return (
                        <div className="import-economic-summary-banner">
                          <div className="ies-item">
                            <span>Recaudo Total ({calculoPrev.numJugadores} jugadores)</span>
                            <strong>${calculoPrev.totalInscripcionCOP.toLocaleString("es-CO")} COP</strong>
                          </div>
                          <div className="ies-item highlight-coins">
                            <span>🪙 CC Coins Prize Wall</span>
                            <strong>${calculoPrev.montoCcCoinsCOP.toLocaleString("es-CO")} COP ({calculoPrev.totalWins} Wins)</strong>
                          </div>
                          <div className="ies-item highlight-packs">
                            <span>Pozo después de CC Coins</span>
                            <strong>${calculoPrev.poolRestanteCOP.toLocaleString("es-CO")} COP</strong>
                          </div>
                          <div className="ies-item highlight-payout">
                            <span>Rifa al repartir</span>
                            <strong className="text-green">
                              {calculoPrev.sobresRifa ? "1 sobre reservado" : participantesParseados.length === 4 ? "No aplica con 4" : participantesParseados.length < 5 ? "Disponible desde 5" : "Pozo insuficiente"}
                            </strong>
                          </div>
                        </div>
                      );
                    })()}

                    <table className="parsed-table">
                      <thead>
                        <tr>
                          <th>Puesto</th>
                          <th>Bandai ID</th>
                          <th>Nickname / Usuario</th>
                          <th>Puntos</th>
                          <th>Victorias</th>
                          <th>🪙 CC Coins</th>
                          <th>OMW %</th>
                          <th>Premios de tienda</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const calculoPrev = estimacionImportacion;
                          return participantesParseados.map((p, idx) => {
                            const numP = parseInt(String(p.puesto || "").replace(/\D/g, ""), 10);
                            const isTop = numP && numP <= calculoPrev.puestosPremiados;
                            const wins = p.wins !== undefined && p.wins !== null
                              ? Number(p.wins)
                              : Math.floor((Number(p.puntos) || 0) / 3);
                            const ccCoins = Math.max(0, wins);

                            return (
                              <tr key={idx} className={isTop ? "row-top" : ""}>
                                <td className="cell-rank">
                                  <span className={`rank-badge ${numP === 1 ? "rank-1" : numP === 2 ? "rank-2" : numP === 3 ? "rank-3" : ""}`}>
                                    #{p.puesto || idx + 1}
                                  </span>
                                </td>
                                <td className="cell-id">
                                  <code>{p.bandaiId || "N/A"}</code>
                                </td>
                                <td className="cell-user">
                                  <span className="player-tag-name">{p.nickname || p.nombre}</span>
                                </td>
                                <td className="cell-pts">{p.puntos ?? 0} pts</td>
                                <td className="cell-wins">
                                  <span className="wins-badge">
                                    <strong>{wins}</strong> {wins === 1 ? "win" : "wins"}
                                  </span>
                                </td>
                                <td className="cell-coins">
                                  <span className="coin-chip">🪙 <strong>{ccCoins}</strong></span>
                                </td>
                                <td className="cell-omw">{p.omw || "-"}</td>
                                <td className="cell-prize">
                                  <span className="prize-preview-badge">
                                    Se asignan al repartir
                                  </span>
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                    {participantesParseados.length >= 5 && (
                      <div className="import-rifa-note">
                        <Gift size={15} />
                        <span>
                          <strong>Rifa:</strong> se reserva un sobre al guardar el reparto; participan quienes reciban máximo 1 sobre de tienda.
                        </span>
                      </div>
                    )}
                    {participantesParseados.length === 4 && (
                      <div className="import-rifa-note">
                        <Gift size={15} />
                        <span>No aplica rifa para torneos de 4 participantes.</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Botones de acción modal */}
              <div className="modal-form-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setModalImportarAbierto(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-confirm-import"
                  disabled={participantesParseados.length === 0 || ocupado}
                >
                  <Sparkles size={16} />
                  <span>
                    {ocupado ? "Guardando..." : torneoDestinoImportacion
                      ? `Actualizar Torneo con ${participantesParseados.length} Jugadores`
                      : `Crear Torneo Automático (${participantesParseados.length} Jugadores)`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CATÁLOGO DE PREMIOS (INVENTARIO GENERAL)           */}
      {/* ========================================================= */}
      {modalCatalogoAbierto && (
        <div className="torneo-modal-backdrop" onClick={() => setModalCatalogoAbierto(false)}>
          <div
            className="torneo-modal-dialog modal-large modal-catalogo-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="torneo-modal-header">
              <div className="torneo-modal-header-info">
                <div className="modal-badge-row">
                  <span className="modal-badge">Inventario General</span>
                </div>
                <h2 className="modal-title">Catálogo de Premios & Inventario</h2>
                <p className="modal-subtitle">
                  Gestiona los productos disponibles para torneos. Su stock se descuenta en automático al asignar las premiaciones.
                </p>
              </div>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setModalCatalogoAbierto(false)}
                title="Cerrar Catálogo"
              >
                <X size={18} />
              </button>
            </div>

            <div className="torneo-modal-body modal-catalogo-body">
              {/* Barra de herramientas y filtros del catálogo */}
              <div className="cat-toolbar">
                <div className="cat-game-chips">
                  {[
                    { id: "todos", label: "Todos" },
                    { id: "One Piece TCG", label: "One Piece TCG" },
                    { id: "Riftbound TCG", label: "Riftbound TCG" },
                  ].map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      className={`cat-chip-btn ${filtroCatJuego === j.id ? "active" : ""}`}
                      onClick={() => setFiltroCatJuego(j.id)}
                    >
                      {j.label}
                    </button>
                  ))}
                </div>

                <div className="cat-toolbar-right">
                  <div className="cat-search-box">
                    <Search size={14} />
                    <input
                      type="text"
                      placeholder="Buscar producto..."
                      value={busquedaCat}
                      onChange={(e) => setBusquedaCat(e.target.value)}
                    />
                    {busquedaCat && (
                      <button type="button" onClick={() => setBusquedaCat("")}>
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-cargar-kits-mensuales"
                    onClick={handleCargarKitsMensuales}
                    title="Cargar o reponer los 7 Kits Mensuales de Bandai (7 Sobres Winner + 56 Tournament Packs)"
                  >
                    <Package size={14} />
                    <span>Cargar 7 Kits Bandai</span>
                  </button>

                  <button
                    type="button"
                    className="btn-toggle-nuevo-prod"
                    onClick={() => {
                      if (catEdicionId) {
                        limpiarFormularioCat();
                      } else {
                        setMostrarFormNuevoCat(!mostrarFormNuevoCat);
                      }
                    }}
                  >
                    <Plus size={15} />
                    <span>{mostrarFormNuevoCat ? "Cerrar Formulario" : "Nuevo Producto"}</span>
                  </button>
                </div>
              </div>

              {/* Formulario para registrar nuevo producto en el catálogo */}
              {mostrarFormNuevoCat && (
                <form
                  ref={catFormRef}
                  onSubmit={handleGuardarItemCatalogo}
                  className="cat-new-item-form"
                >
                  <h5 className="cat-form-title">
                    {catEdicionId ? "Editar producto del catálogo" : "Registrar Producto en el Catálogo"}
                  </h5>
                  <div className="cat-form-grid">
                    <div className="cat-photo-col">
                      <label className="cat-photo-dropzone">
                        {catImagen ? (
                          <div className="cat-photo-preview-wrap">
                            <img src={catImagen} alt="Foto producto" />
                            <button
                              type="button"
                              className="btn-remove-cat-photo"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setCatImagen("");
                              }}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <div className="cat-photo-empty">
                            <Camera size={20} />
                            <span>Subir Foto</span>
                            <small>JPG / PNG / WebP</small>
                          </div>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          onChange={handleSubirFotoCatalogo}
                        />
                      </label>
                    </div>

                    <div className="cat-inputs-col">
                      <div className="cat-row-2">
                        <label className="form-field">
                          <span>Nombre del Producto *</span>
                          <input
                            type="text"
                            placeholder="Ej: Booster Box One Piece OP-09"
                            value={catNombre}
                            onChange={(e) => setCatNombre(e.target.value)}
                            required
                          />
                        </label>

                        <label className="form-field">
                          <span>Juego *</span>
                          <select
                            value={catJuego}
                            onChange={(e) => setCatJuego(e.target.value)}
                          >
                            <option value="One Piece TCG">One Piece TCG</option>
                            <option value="Riftbound TCG">Riftbound TCG</option>
                            <option value="General">General / Accesorios</option>
                          </select>
                        </label>
                      </div>

                      <div className="cat-row-3">
                        <label className="form-field">
                          <span>Categoría</span>
                          <select
                            value={catCategoria}
                            onChange={(e) => setCatCategoria(e.target.value)}
                          >
                            <option value="Sobres">Sobres</option>
                            <option value="Cajas / Displays">Cajas / Displays</option>
                            <option value="Sobres de Torneo">Sobres de Torneo (Promo)</option>
                            <option value="Cartas Promo">Cartas Promo / Winner</option>
                            <option value="Playmats">Playmats / Tapetes</option>
                            <option value="Accesorios">Accesorios / Sleeves / Deckbox</option>
                          </select>
                        </label>

                        <label className="form-field">
                          <span>Stock Inicial *</span>
                          <input
                            type="number"
                            min="0"
                            placeholder="12"
                            value={catStock}
                            onChange={(e) => setCatStock(e.target.value)}
                            required
                          />
                        </label>

                        <label className="form-field">
                          <span>Valor estimado (COP)</span>
                          <input
                            type="number"
                            placeholder="Ej: 450000"
                            value={catValorCop}
                            onChange={(e) => setCatValorCop(e.target.value)}
                          />
                        </label>
                      </div>

                      <div className="cat-divisible-fields">
                        <label className="cat-divisible-toggle">
                          <input
                            type="checkbox"
                            checked={catDivisible}
                            onChange={(e) => setCatDivisible(e.target.checked)}
                          />
                          <span>¿Divisible entre jugadores?</span>
                        </label>
                        {catDivisible && (
                          <label className="form-field cat-parts-field">
                            <span>¿En cuántas partes?</span>
                            <input
                              type="number"
                              min="2"
                              step="1"
                              value={catPartes}
                              onChange={(e) => setCatPartes(e.target.value)}
                              required
                            />
                          </label>
                        )}
                      </div>

                      <div className="cat-row-actions">
                        <input
                          type="url"
                          placeholder="O pega aquí la URL de la imagen (https://...)"
                          value={catImagen.startsWith("http") ? catImagen : ""}
                          onChange={(e) => setCatImagen(e.target.value)}
                          className="cat-url-input"
                        />
                        <button
                          type="submit"
                          className="btn-guardar-cat-item"
                          disabled={guardandoCatItem || !catNombre.trim()}
                        >
                          {catEdicionId ? <Check size={15} /> : <Plus size={15} />}
                          <span>
                            {guardandoCatItem
                              ? "Guardando…"
                              : catEdicionId
                                ? "Guardar cambios"
                                : "Guardar en Catálogo"}
                          </span>
                        </button>
                        {catEdicionId && (
                          <button
                            type="button"
                            className="btn-cancel"
                            onClick={limpiarFormularioCat}
                            disabled={guardandoCatItem}
                          >
                            Cancelar edición
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </form>
              )}

              {/* Lista / Grilla de productos del catálogo */}
              <div className="catalogo-items-grid">
                {(() => {
                  const filtrados = catalogoPremios.filter((p) => {
                    if (filtroCatJuego !== "todos" && p.juego !== filtroCatJuego) return false;
                    if (busquedaCat.trim()) {
                      const q = busquedaCat.toLowerCase();
                      const matchNombre = (p.nombre || "").toLowerCase().includes(q);
                      const matchCat = (p.categoria || "").toLowerCase().includes(q);
                      if (!matchNombre && !matchCat) return false;
                    }
                    return true;
                  });

                  if (filtrados.length === 0) {
                    return (
                      <div className="cat-empty-view">
                        <Package size={36} />
                        <p>No se encontraron productos en el catálogo.</p>
                        <small>Haz clic en "Nuevo Producto" para registrar premios en el inventario.</small>
                      </div>
                    );
                  }

                  return filtrados.map((item) => (
                    <div key={item.id} className="cat-card-item">
                      <div className="cat-card-thumb">
                        {item.imagen ? (
                          <img src={item.imagen} alt={item.nombre} />
                        ) : (
                          <Package size={24} />
                        )}
                        <span className="cat-card-badge-juego">{item.juego.includes("Riftbound") ? "RIFT" : "OP TCG"}</span>
                      </div>

                      <div className="cat-card-body">
                        <div className="cat-card-cat-tag">{item.categoria}</div>
                        <strong className="cat-card-title" title={item.nombre}>{item.nombre}</strong>
                        {item.valorCop > 0 && (
                          <span className="cat-card-valor">
                            ${Number(item.valorCop).toLocaleString("es-CO")} COP
                          </span>
                        )}
                        {item.notas && <p className="cat-card-notas">{item.notas}</p>}
                      </div>

                      <div className="cat-card-stock-controller">
                        <span className="cat-stock-label">Stock:</span>
                        <div className="cat-stock-stepper">
                          <button
                            type="button"
                            className="btn-stepper-stock minus"
                            onClick={() => handleAjustarStock(item.id, -1)}
                            disabled={item.stock <= 0}
                            title="Restar 1 unidad"
                          >
                            <Minus size={13} />
                          </button>
                          <span className={`cat-stock-num ${item.stock === 0 ? "zero" : ""}`}>
                            {item.stock}
                          </span>
                          <button
                            type="button"
                            className="btn-stepper-stock plus"
                            onClick={() => handleAjustarStock(item.id, 1)}
                            title="Sumar 1 unidad"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <button
                          type="button"
                          className="btn-edit-cat-item"
                          onClick={() => handleEditarItemCatalogo(item)}
                          title="Editar producto"
                          aria-label={`Editar ${item.nombre}`}
                        >
                          <Edit2 size={13} />
                        </button>

                        <button
                          type="button"
                          className="btn-del-cat-item"
                          onClick={() => handleEliminarItemCatalogo(item.id)}
                          title="Eliminar del catálogo"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>

            <div className="modal-footer cat-modal-footer">
              <div className="cat-footer-summary">
                <span>Total de productos: <strong>{catalogoPremios.length}</strong></span>
                <span>•</span>
                <span>Unidades en inventario: <strong>{catalogoPremios.reduce((acc, p) => acc + (Number(p.stock) || 0), 0)}</strong></span>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setModalCatalogoAbierto(false)}
              >
                Cerrar Catálogo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: MURO DE PREMIOS (PRIZE WALL) & CC COINS            */}
      {/* ========================================================= */}
      {modalPrizeWallAbierto && (
        <div className="torneo-modal-backdrop" onClick={() => setModalPrizeWallAbierto(false)}>
          <div
            className="torneo-modal-dialog modal-large modal-prizewall-dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="torneo-modal-header">
              <div className="torneo-modal-header-info">
                <div className="modal-badge-row">
                  <span className="modal-badge pw-coin-badge">🪙 CC Coins & Prize Wall</span>
                </div>
                <h2 className="modal-title">Muro de Premios Oficial • Prize Wall</h2>
                <p className="modal-subtitle">
                  1 Victoria en torneo = 1 CC Coin ($2.000 COP) • Acumula tus CC Coins y reclama productos exclusivos que no se venden en tienda.
                </p>
              </div>
              <button
                type="button"
                className="btn-modal-close"
                onClick={() => setModalPrizeWallAbierto(false)}
                title="Cerrar Prize Wall"
              >
                <X size={18} />
              </button>
            </div>

            <div className="torneo-modal-body modal-prizewall-body">
              {/* Notificación de canje */}
              {mensajeCanje && (
                <div className="pw-toast-notification">
                  <CheckCircle2 size={16} />
                  <span>{mensajeCanje}</span>
                </div>
              )}

              {/* Sub-pestañas del Prize Wall */}
              <div className="pw-subtabs-toolbar">
                <div className="pw-tabs-group">
                  <button
                    type="button"
                    className={`pw-tab-btn ${subTabPrizeWall === "items" ? "active" : ""}`}
                    onClick={() => setSubTabPrizeWall("items")}
                  >
                    <Package size={15} />
                    <span>Artículos del Prize Wall ({itemsPrizeWall.length})</span>
                  </button>
                  <button
                    type="button"
                    className={`pw-tab-btn ${subTabPrizeWall === "jugadores" ? "active" : ""}`}
                    onClick={() => setSubTabPrizeWall("jugadores")}
                  >
                    <Users size={15} />
                    <span>Saldos de CC Coins ({saldosCcCoins.length})</span>
                  </button>
                  <button
                    type="button"
                    className={`pw-tab-btn ${subTabPrizeWall === "historial" ? "active" : ""}`}
                    onClick={() => setSubTabPrizeWall("historial")}
                  >
                    <Award size={15} />
                    <span>Historial de Canjes ({canjesPrizeWall.length})</span>
                  </button>
                </div>

                <div className="pw-toolbar-right">
                  <div className="pw-search-box">
                    <Search size={14} />
                    <input
                      type="text"
                      placeholder="Buscar en el Prize Wall..."
                      value={busquedaPW}
                      onChange={(e) => setBusquedaPW(e.target.value)}
                    />
                    {busquedaPW && (
                      <button type="button" onClick={() => setBusquedaPW("")}>
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-toggle-new-pw"
                    onClick={() => setMostrarFormNuevoPW(!mostrarFormNuevoPW)}
                  >
                    <Plus size={15} />
                    <span>{mostrarFormNuevoPW ? "✕ Cancelar" : "+ Agregar Artículo al Prize Wall"}</span>
                  </button>
                </div>
              </div>

              {/* Formulario nuevo artículo Prize Wall (Admin) */}
              {mostrarFormNuevoPW && (
                <form onSubmit={handleGuardarItemPW} className="pw-new-item-form">
                  <div className="form-cols-row">
                    <label className="form-field">
                      <span>Nombre del Artículo Exclusivo *</span>
                      <input
                        type="text"
                        placeholder="Ej: Playmat Store Championship OP-09"
                        value={pwNombre}
                        onChange={(e) => setPwNombre(e.target.value)}
                        required
                      />
                    </label>

                    <label className="form-field">
                      <span>Categoría</span>
                      <select value={pwCategoria} onChange={(e) => setPwCategoria(e.target.value)}>
                        <option value="Playmats">Playmats</option>
                        <option value="Fundas / Sleeves">Fundas / Sleeves</option>
                        <option value="Deck Boxes">Deck Boxes</option>
                        <option value="Cartas Promo">Cartas Promo</option>
                        <option value="Accesorios">Accesorios</option>
                        <option value="Sobres">Sobres</option>
                      </select>
                    </label>

                    <label className="form-field">
                      <span>Costo en 🪙 CC Coins *</span>
                      <input
                        type="number"
                        min="1"
                        placeholder="10"
                        value={pwCostoCoins}
                        onChange={(e) => setPwCostoCoins(e.target.value)}
                        required
                      />
                    </label>

                    <label className="form-field">
                      <span>Stock Disponible</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="5"
                        value={pwStock}
                        onChange={(e) => setPwStock(e.target.value)}
                        required
                      />
                    </label>
                  </div>

                  <div className="form-cols-row">
                    <label className="form-field">
                      <span>URL de Imagen del Producto</span>
                      <input
                        type="url"
                        placeholder="https://..."
                        value={pwImagen}
                        onChange={(e) => setPwImagen(e.target.value)}
                      />
                    </label>

                    <label className="form-field">
                      <span>Descripción / Exclusividad</span>
                      <input
                        type="text"
                        placeholder="Ej: Edición limitada para jugadores con victorias en torneos oficiales"
                        value={pwDescripcion}
                        onChange={(e) => setPwDescripcion(e.target.value)}
                      />
                    </label>

                    <div className="pw-form-actions-inline">
                      <button
                        type="submit"
                        className="btn-save-pw-item"
                        disabled={guardandoPWItem}
                      >
                        <Check size={14} />
                        <span>{guardandoPWItem ? "Guardando..." : "Guardar en Prize Wall"}</span>
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* MODAL SUB-TAB: ARTÍCULOS CANJEABLES */}
              {subTabPrizeWall === "items" && (
                <div className="pw-items-section">
                  {/* Modal / Card de confirmación de canje si hay un item seleccionado */}
                  {canjeItemActivo && (
                    <div className="pw-redeem-modal-box">
                      <div className="pw-rm-header">
                        <Coins size={18} className="text-accent" />
                        <div>
                          <strong>Canjear: {canjeItemActivo.nombre}</strong>
                          <span className="pw-rm-cost">
                            Costo: 🪙 <strong>{canjeItemActivo.costoCcCoins} CC Coins</strong> c/u (Equiv. ${(canjeItemActivo.costoCcCoins * 2000).toLocaleString("es-CO")} COP)
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn-close-redeem"
                          onClick={() => setCanjeItemActivo(null)}
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <form onSubmit={handleCanjearItem} className="pw-rm-form">
                        <div className="pw-rm-fields">
                          <label className="form-field">
                            <span>Selecciona el Jugador que Canjea:</span>
                            <select
                              value={canjeJugadorKey}
                              onChange={(e) => setCanjeJugadorKey(e.target.value)}
                              required
                            >
                              <option value="">-- Seleccionar jugador con saldo --</option>
                              {saldosCcCoins.map((j) => (
                                <option
                                  key={j.key}
                                  value={j.key}
                                  disabled={j.saldoActualCoins < canjeItemActivo.costoCcCoins * (Number(canjeCantidad) || 1)}
                                >
                                  {j.nombre} ({j.nickname}) — Saldo: 🪙 {j.saldoActualCoins} CC Coins (${j.saldoActualCOP.toLocaleString("es-CO")} COP)
                                  {j.saldoActualCoins < canjeItemActivo.costoCcCoins * (Number(canjeCantidad) || 1) ? " [Insuficiente]" : ""}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="form-field pw-rm-qty">
                            <span>Cantidad:</span>
                            <input
                              type="number"
                              min="1"
                              max={canjeItemActivo.stock}
                              value={canjeCantidad}
                              onChange={(e) => setCanjeCantidad(e.target.value)}
                              required
                            />
                          </label>

                          <button
                            type="submit"
                            className="btn-confirm-redeem"
                            disabled={canjeando || !canjeJugadorKey}
                          >
                            <Sparkles size={14} />
                            <span>{canjeando ? "Procesando..." : `Confirmar Canje (🪙 ${canjeItemActivo.costoCcCoins * (Number(canjeCantidad) || 1)} Coins)`}</span>
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  <div className="pw-items-grid">
                    {itemsPrizeWall
                      .filter((item) => {
                        if (!busquedaPW.trim()) return true;
                        const q = busquedaPW.toLowerCase();
                        return (
                          item.nombre.toLowerCase().includes(q) ||
                          item.categoria.toLowerCase().includes(q) ||
                          (item.descripcion || "").toLowerCase().includes(q)
                        );
                      })
                      .map((item) => (
                        <div key={item.id} className="pw-item-card">
                          <div className="pw-card-thumb-wrap">
                            {item.imagen ? (
                              <img src={item.imagen} alt={item.nombre} className="pw-card-img" />
                            ) : (
                              <div className="pw-card-fallback-thumb">
                                <Package size={26} />
                              </div>
                            )}
                            <span className="pw-category-pill">{item.categoria}</span>
                            <span className={`pw-stock-pill ${item.stock > 0 ? "in-stock" : "out-of-stock"}`}>
                              {item.stock > 0 ? `${item.stock} en stock` : "Agotado"}
                            </span>
                          </div>

                          <div className="pw-card-content">
                            <h4 className="pw-card-title">{item.nombre}</h4>
                            {item.descripcion && (
                              <p className="pw-card-desc">{item.descripcion}</p>
                            )}

                            <div className="pw-card-price-row">
                              <div className="pw-coin-cost-badge">
                                <Coins size={16} />
                                <strong>{item.costoCcCoins} CC Coins</strong>
                              </div>
                              <span className="pw-fiat-equiv">
                                ${(item.costoCcCoins * 2000).toLocaleString("es-CO")} COP
                              </span>
                            </div>

                            <div className="pw-card-actions">
                              <button
                                type="button"
                                className="btn-redeem-item-primary"
                                onClick={() => {
                                  setCanjeItemActivo(item);
                                  setCanjeCantidad("1");
                                }}
                                disabled={item.stock <= 0}
                              >
                                <Sparkles size={13} />
                                <span>{item.stock > 0 ? "Canjear / Reclamar" : "Sin Stock"}</span>
                              </button>

                              <div className="pw-admin-stepper">
                                <button
                                  type="button"
                                  className="btn-stepper-pw minus"
                                  onClick={() => handleAjustarStockPW(item.id, -1)}
                                  disabled={item.stock <= 0}
                                  title="Restar stock"
                                >
                                  <Minus size={11} />
                                </button>
                                <button
                                  type="button"
                                  className="btn-stepper-pw plus"
                                  onClick={() => handleAjustarStockPW(item.id, 1)}
                                  title="Sumar stock"
                                >
                                  <Plus size={11} />
                                </button>
                                <button
                                  type="button"
                                  className="btn-del-pw"
                                  onClick={() => handleEliminarItemPW(item.id)}
                                  title="Eliminar artículo"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* MODAL SUB-TAB: SALDOS DE CC COINS DE JUGADORES */}
              {subTabPrizeWall === "jugadores" && (
                <div className="pw-players-section">
                  <div className="pw-players-summary-bar">
                    <div>
                      <strong>Bolsa de CC Coins de la Comunidad</strong>
                      <p>
                        Total ganado por victorias: <strong>🪙 {saldosCcCoins.reduce((a, b) => a + b.totalGanadoCoins, 0)} CC Coins</strong> (${(saldosCcCoins.reduce((a, b) => a + b.totalGanadoCoins, 0) * 2000).toLocaleString("es-CO")} COP) • Saldo actual disponible: <strong>🪙 {saldosCcCoins.reduce((a, b) => a + b.saldoActualCoins, 0)} CC Coins</strong>.
                      </p>
                    </div>
                  </div>

                  <table className="torneo-table pw-players-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Jugador / Nickname</th>
                        <th>Bandai ID</th>
                        <th>Torneos</th>
                        <th>Victorias (Wins)</th>
                        <th>CC Coins Ganadas</th>
                        <th>Canjeadas</th>
                        <th>Saldo Disponible</th>
                        <th style={{ textAlign: "right" }}>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {saldosCcCoins
                        .filter((j) => {
                          if (!busquedaPW.trim()) return true;
                          const q = busquedaPW.toLowerCase();
                          return (
                            j.nombre.toLowerCase().includes(q) ||
                            j.nickname.toLowerCase().includes(q) ||
                            j.bandaiId.includes(q) ||
                            j.email.toLowerCase().includes(q)
                          );
                        })
                        .map((j, idx) => (
                          <tr key={j.key}>
                            <td>{idx + 1}</td>
                            <td>
                              <div className="player-name-cell">
                                <strong>{j.nombre}</strong>
                                {j.nickname && <span className="player-tag-name">@{j.nickname}</span>}
                                {j.email && <small className="player-note">{j.email}</small>}
                              </div>
                            </td>
                            <td>
                              <code>{j.bandaiId || "—"}</code>
                            </td>
                            <td>{j.torneosJugados}</td>
                            <td>
                              <span className="wins-badge">
                                <strong>{j.totalWins}</strong> wins
                              </span>
                            </td>
                            <td>
                              <span className="coin-chip">
                                🪙 {j.totalGanadoCoins}
                              </span>
                            </td>
                            <td>
                              <span className="redeemed-chip">
                                {j.totalCanjeadoCoins}
                              </span>
                            </td>
                            <td>
                              <div className="cc-coins-cell">
                                <span className="coin-chip highlight">
                                  🪙 <strong>{j.saldoActualCoins} CC Coins</strong>
                                </span>
                                <small className="coin-fiat-eq">${j.saldoActualCOP.toLocaleString("es-CO")} COP</small>
                              </div>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                type="button"
                                className="btn-quick-canje"
                                onClick={() => {
                                  setSubTabPrizeWall("items");
                                  setCanjeJugadorKey(j.key);
                                }}
                              >
                                Canjear Producto
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* MODAL SUB-TAB: HISTORIAL DE CANJES */}
              {subTabPrizeWall === "historial" && (
                <div className="pw-history-section">
                  {canjesPrizeWall.length === 0 ? (
                    <div className="pw-empty-state">
                      <Award size={36} />
                      <p>Aún no se han realizado canjes en el Prize Wall.</p>
                      <small>Cuando un jugador canjee sus CC Coins acumuladas por playmats, fundas o promos, el registro aparecerá aquí.</small>
                    </div>
                  ) : (
                    <table className="torneo-table pw-history-table">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Jugador</th>
                          <th>Artículo Reclamado</th>
                          <th>Cantidad</th>
                          <th>CC Coins Usadas</th>
                          <th>Equivalente COP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {canjesPrizeWall.map((c) => (
                          <tr key={c.id}>
                            <td>{new Date(c.fecha).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                            <td>
                              <strong>{c.jugadorNombre}</strong>
                            </td>
                            <td>
                              <div className="pw-history-item-cell">
                                {c.itemImagen && (
                                  <img src={c.itemImagen} alt={c.itemNombre} className="pw-history-thumb" />
                                )}
                                <span>{c.itemNombre}</span>
                              </div>
                            </td>
                            <td>{c.cantidad}x</td>
                            <td>
                              <span className="coin-chip">
                                🪙 <strong>{c.costoTotalCoins}</strong> Coins
                              </span>
                            </td>
                            <td>${Number(c.equivalenteTotalCOP || c.costoTotalCoins * 2000).toLocaleString("es-CO")} COP</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>

            <div className="modal-footer cat-modal-footer">
              <div className="cat-footer-summary">
                <span>Total de artículos en Prize Wall: <strong>{itemsPrizeWall.length}</strong></span>
                <span>•</span>
                <span>Saldos de jugadores: <strong>{saldosCcCoins.length}</strong></span>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() => setModalPrizeWallAbierto(false)}
              >
                Cerrar Prize Wall
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
