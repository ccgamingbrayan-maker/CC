import { useState, useEffect, useMemo, useRef } from "react";
import { ArrowLeft, Check, Copy, Download, FileText, Image as ImageIcon, Layers, LayoutGrid, List, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import { useCart } from "../lib/CartContext.jsx";
import { buscarPrintsOnePiece, buscarDecksFiltered, buscarPromosFiltered } from "../lib/onepiece.js";
import { esVersionEspecial, generarCanvasFaltantes, limpiarNombreCarta, resolverCodigosOnePiece } from "../lib/mazos.js";
import Cargando from "./Cargando.jsx";
import ResultadosCartas from "./coleccion/ResultadosCartas.jsx";
import CartaMazo from "./mazos/CartaMazo.jsx";
import DetalleCartaMazo from "./mazos/DetalleCartaMazo.jsx";
import ListaMazo from "./mazos/ListaMazo.jsx";
import TarjetaMazo from "./mazos/TarjetaMazo.jsx";
import Vacio from "./perfil/Vacio.jsx";
import Boton from "./ui/Boton.jsx";
import Campo from "./ui/Campo.jsx";
import Modal from "./ui/Modal.jsx";
import Segmento from "./ui/Segmento.jsx";
import "../estilos/fila.css";
import "../estilos/coleccion.css";
import "../estilos/mazos.css";

const EJEMPLO_LISTA = "1xOP08-058\n4xST34-003\n4xOP08-062\n4xOP17-074\n2xST34-002\n4xOP17-113\n2xOP11-106\n4xOP17-104\n3xOP17-107\n4xOP17-109\n4xOP17-103\n4xOP17-114\n4xOP17-112\n3xOP15-077\n4xOP15-078";

const ARTES = [
  { id: "normal", texto: "Normal" },
  { id: "aa", texto: "Arte alternativo" },
];

const VISTAS = [
  { id: "tablero", nombre: "Cuadrícula", texto: <LayoutGrid size={20} /> },
  { id: "lista", nombre: "Lista", texto: <List size={20} /> },
];

const esLider = (c) => (c.tipo || "").toUpperCase() === "LEADER" || c.rareza === "L";
const esTipo = (tipo) => (c) => (c.tipo || "").toUpperCase() === tipo;

const FILTROS = [
  ["todas", "Todas", () => true],
  ["Leader", "Líder", esLider],
  ["Character", "Personajes", esTipo("CHARACTER")],
  ["Event", "Eventos", esTipo("EVENT")],
  ["Stage", "Escenarios", esTipo("STAGE")],
  ["faltantes", "Me faltan", (c) => c.faltan > 0],
  ["en_tienda", "Me faltan y están en la tienda", (c) => c.faltan > 0 && c.enTienda],
];

export default function CreadorDecks({ user }) {
  const { agregar, cambiarCantidad } = useCart();
  const [decks, setDecks] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [deckSeleccionado, setDeckSeleccionado] = useState(null);
  const [mostrarModalCrear, setMostrarModalCrear] = useState(false);

  // Modo de vista: "tablero" (cuadrícula visual tipo TCG) o "lista" (tabla TCGPlayer)
  const [vistaModo, setVistaModo] = useState("tablero");

  // PREFERENCIA DE RAREZA / ARTE: "normal" (menor rareza por default) o "aa" (Alternate Art)
  const [preferenciaRareza, setPreferenciaRareza] = useState("normal");
  // Permite personalizar el arte de cartas específicas { [codigo]: "normal" | "aa" }
  const [artesIndividuales, setArtesIndividuales] = useState({});

  // Inspección de carta individual
  const [cartaInspeccionada, setCartaInspeccionada] = useState(null);

  // Modal para ver y descargar imagen de faltantes
  const [modalFaltantes, setModalFaltantes] = useState(false);
  const [canvasFaltantesUrl, setCanvasFaltantesUrl] = useState(null);
  const [generandoImagen, setGenerandoImagen] = useState(false);
  const canvasRef = useRef(null);

  // Modal para editar nombre del deck
  const [modalEditarNombre, setModalEditarNombre] = useState(false);
  const [nombreEditando, setNombreEditando] = useState("");
  const [porEliminar, setPorEliminar] = useState(null);
  const [errorLista, setErrorLista] = useState("");
  // Lo último que se mandó al carrito, para avisarlo en su propio botón
  const [agregada, setAgregada] = useState(null);

  // Estados de copia
  const [copiadoDecklist, setCopiadoDecklist] = useState(false);
  const [copiadoFaltantesTxt, setCopiadoFaltantesTxt] = useState(false);
  const [copiadoFaltantesImg, setCopiadoFaltantesImg] = useState(false);

  // Datos para contrastar
  const [coleccionFisica, setColeccionFisica] = useState([]);
  const [cartasTienda, setCartasTienda] = useState([]);

  // Formulario de creación
  const [nombreDeck, setNombreDeck] = useState("");
  const [textoDecklist, setTextoDecklist] = useState("");
  const [rarezaImport, setRarezaImport] = useState("normal"); // "normal" (default) | "aa"
  const [filtroTipo, setFiltroTipo] = useState("todas"); // "todas" | "Leader" | "Character" | "Event" | "Stage" | "faltantes" | "en_tienda"
  const [busquedaDeck, setBusquedaDeck] = useState("");

  // Modal para buscar y agregar una carta individual al deck
  const [mostrarModalAgregarCarta, setMostrarModalAgregarCarta] = useState(false);
  const [queryCartaDeck, setQueryCartaDeck] = useState("");
  const [rarezaCartaDeck, setRarezaCartaDeck] = useState("normal"); // "normal" | "aa"
  const [resultadosCartaDeck, setResultadosCartaDeck] = useState([]);
  const [buscandoCartaDeck, setBuscandoCartaDeck] = useState(false);
  const [cantidadAgregar, setCantidadAgregar] = useState(1);
  const [buscadaCartaDeck, setBuscadaCartaDeck] = useState("");

  // Cargar coleccion del usuario, productos de la tienda y decks guardados
  useEffect(() => {
    async function inicializar() {
      if (!user?.id) return;
      setCargando(true);

      try {
        const { data: colData } = await supabase
          .from("coleccion_usuario")
          .select("*")
          .eq("user_id", user.id);

        const coleccion =
          colData && colData.length > 0
            ? colData
            : user?.user_metadata?.coleccion || [];
        setColeccionFisica(coleccion);

        const { data: tiendaData } = await supabase
          .from("cartas")
          .select("id, nombre, imagen, precio, stock, expansion");
        setCartasTienda(tiendaData || []);

        const { data: decksData, error: errDecks } = await supabase
          .from("decks_usuario")
          .select("*")
          .eq("user_id", user.id)
          .order("creado_en", { ascending: false });

        if (!errDecks && decksData) {
          setDecks(decksData);
        } else {
          const localDecks =
            user?.user_metadata?.decks ||
            JSON.parse(localStorage.getItem(`decks_${user.id}`) || "[]");
          setDecks(localDecks);
        }
      } catch (err) {
        console.error("Error inicializando creador de decks:", err);
      } finally {
        setCargando(false);
      }
    }

    inicializar();
  }, [user?.id]);

  // AUTO-REPARACIÓN DE DECKS: Garantiza que cualquier deck antiguo o con imágenes AA en su versión base
  // sea automáticamente corregido con la carta normal oficial de optcgapi
  useEffect(() => {
    if (!deckSeleccionado?.id || !deckSeleccionado.cartas) return;

    let necesitaReparacion = false;
    for (const c of deckSeleccionado.cartas) {
      const tieneAAEnBase =
        (c.versiones?.normal?.imagen && c.versiones.normal.imagen.includes("_p")) ||
        (!c.versiones && c.imagen && c.imagen.includes("_p")) ||
        !c.versiones?.normal?.imagen ||
        c.nombre === c.codigo;
      if (tieneAAEnBase) {
        necesitaReparacion = true;
        break;
      }
    }

    if (necesitaReparacion) {
      async function autoReparar() {
        try {
          const itemsRaw = deckSeleccionado.cartas.map((c) => ({
            codigo: c.codigo,
            cantidad: c.cantidad,
          }));
          const resueltas = await resolverCodigosOnePiece(itemsRaw, "normal");
          // Una carta que no apareció vuelve con el código como nombre: esa se deja como estaba.
          const cartasReparadas = deckSeleccionado.cartas.map((c, i) =>
            resueltas[i].nombre === resueltas[i].codigo ? c : resueltas[i]
          );
          if (cartasReparadas.every((c, i) => c === deckSeleccionado.cartas[i])) return;
          const deckReparado = {
            ...deckSeleccionado,
            cartas: cartasReparadas,
          };
          setDeckSeleccionado(deckReparado);
          setDecks((prev) =>
            prev.map((d) => (d.id === deckReparado.id ? deckReparado : d))
          );
          localStorage.setItem(
            `decks_${user.id}`,
            JSON.stringify(
              decks.map((d) => (d.id === deckReparado.id ? deckReparado : d))
            )
          );
          await supabase
            .from("decks_usuario")
            .update({ cartas: cartasReparadas })
            .eq("id", deckReparado.id);
        } catch (err) {
          console.warn("No se pudo auto-reparar el deck:", err);
        }
      }
      autoReparar();
    }
  }, [deckSeleccionado?.id]);

  // Parsear texto del decklist en items { cantidad, codigo }
  function parsearDecklist(texto) {
    const lineas = texto.split("\n");
    const resultado = [];

    for (const linea of lineas) {
      const match = linea.match(/^\s*(\d+)\s*[xX]?\s*([A-Za-z0-9]+-[A-Za-z0-9]+)/);
      if (match) {
        resultado.push({
          cantidad: parseInt(match[1]) || 1,
          codigo: match[2].trim().toUpperCase(),
        });
      }
    }
    return resultado;
  }

  // Guardar un nuevo deck (por defecto siempre en menor rareza)
  async function handleCrearDeck(e) {
    e.preventDefault();
    if (!nombreDeck.trim() || !textoDecklist.trim()) return;

    setErrorLista("");
    setProcesando(true);

    try {
      const parseados = parsearDecklist(textoDecklist);
      if (parseados.length === 0) {
        setErrorLista("No encontramos cartas en la lista. Escribe una por línea, así: 4xST34-003");
        setProcesando(false);
        return;
      }

      // Por default siempre menor rareza "normal"
      const cartasResueltas = await resolverCodigosOnePiece(parseados, rarezaImport);

      const nuevoDeck = {
        id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
        user_id: user.id,
        nombre: nombreDeck.trim(),
        cartas: cartasResueltas,
        creado_en: new Date().toISOString(),
      };

      const { data: deckGuardado, error } = await supabase
        .from("decks_usuario")
        .insert([
          {
            user_id: user.id,
            nombre: nuevoDeck.nombre,
            cartas: nuevoDeck.cartas,
          },
        ])
        .select()
        .single();

      const deckFinal = !error && deckGuardado ? deckGuardado : nuevoDeck;
      const nuevosDecks = [deckFinal, ...decks];
      setDecks(nuevosDecks);
      localStorage.setItem(`decks_${user.id}`, JSON.stringify(nuevosDecks));

      setNombreDeck("");
      setTextoDecklist("");
      setMostrarModalCrear(false);
      setDeckSeleccionado(deckFinal);
      setPreferenciaRareza(rarezaImport);
      setArtesIndividuales({});
    } catch (err) {
      console.error("Error creando deck:", err);
    } finally {
      setProcesando(false);
    }
  }

  // Guardar edición de nombre del deck
  async function handleGuardarNombreDeck(e) {
    e.preventDefault();
    if (!nombreEditando.trim() || !deckSeleccionado) return;

    const nombreLimpio = nombreEditando.trim();
    const deckActualizado = { ...deckSeleccionado, nombre: nombreLimpio };
    setDeckSeleccionado(deckActualizado);
    setDecks((prev) => prev.map((d) => (d.id === deckSeleccionado.id ? deckActualizado : d)));
    localStorage.setItem(
      `decks_${user.id}`,
      JSON.stringify(decks.map((d) => (d.id === deckSeleccionado.id ? deckActualizado : d)))
    );

    await supabase.from("decks_usuario").update({ nombre: nombreLimpio }).eq("id", deckSeleccionado.id);
    setModalEditarNombre(false);
  }

  // Eliminar deck
  async function handleEliminarDeck(id) {
    setPorEliminar(null);
    const nuevos = decks.filter((d) => d.id !== id);
    setDecks(nuevos);
    if (deckSeleccionado?.id === id) setDeckSeleccionado(null);

    await supabase.from("decks_usuario").delete().eq("id", id);
    localStorage.setItem(`decks_${user.id}`, JSON.stringify(nuevos));
  }

  // Alternar el arte de una carta específica entre Normal y AA
  function toggleArteCarta(codigo) {
    setArtesIndividuales((prev) => {
      const actual = prev[codigo] || preferenciaRareza;
      return {
        ...prev,
        [codigo]: actual === "aa" ? "normal" : "aa",
      };
    });
  }

  // Buscar cartas en la API de One Piece para agregar al deck
  async function handleBuscarCartaParaDeck(e) {
    if (e) e.preventDefault();
    const q = queryCartaDeck.trim();
    if (!q) return;
    setBuscandoCartaDeck(true);
    setResultadosCartaDeck([]);

    try {
      const [sets, decks, promos] = await Promise.all([
        buscarPrintsOnePiece(q).catch(() => []),
        buscarDecksFiltered(q).catch(() => []),
        buscarPromosFiltered(q).catch(() => []),
      ]);

      const combinados = [...sets, ...decks, ...promos];
      const unicos = [];
      const vistos = new Set();
      for (const c of combinados) {
        const key = c.id || c.imagen || `${c.numero}_${c.nombre}`;
        if (key && !vistos.has(key)) {
          vistos.add(key);
          unicos.push(c);
        }
      }

      // Ordenar con menor rareza primero
      unicos.sort((a, b) => {
        const espA = esVersionEspecial(a);
        const espB = esVersionEspecial(b);
        if (espA !== espB) return espA ? 1 : -1;
        return 0;
      });

      setResultadosCartaDeck(unicos);
    } catch (err) {
      console.error("Error buscando carta para deck:", err);
    } finally {
      setBuscandoCartaDeck(false);
      setBuscadaCartaDeck(q);
    }
  }

  // Agregar carta seleccionada de la búsqueda al deck
  async function handleAgregarCartaADeck(carta) {
    if (!deckSeleccionado) return;
    const rawCode = (carta.numero || carta.id || "")
      .toUpperCase()
      .replace(/_P\d+.*$/i, "")
      .replace(/_R\d+.*$/i, "");
    if (!rawCode) return;

    const esEsp = esVersionEspecial(carta);
    const cantidad = Math.max(1, parseInt(cantidadAgregar) || 1);

    const baseImg = (carta.imagen && !carta.imagen.includes("_p"))
      ? carta.imagen
      : `https://www.optcgapi.com/media/static/Card_Images/${rawCode}.jpg`;

    const cartasActuales = [...(deckSeleccionado.cartas || [])];
    const indexExistente = cartasActuales.findIndex((c) => c.codigo.toUpperCase() === rawCode);

    if (indexExistente >= 0) {
      cartasActuales[indexExistente] = {
        ...cartasActuales[indexExistente],
        cantidad: cartasActuales[indexExistente].cantidad + cantidad,
      };
    } else {
      const nueva = {
        codigo: rawCode,
        cantidad,
        nombre: limpiarNombreCarta(carta.nombre, rawCode),
        expansion: carta.set || "One Piece TCG",
        rareza: carta.rarity || "C",
        tipo: carta.tipo || "Character",
        color: carta.color || "",
        imagen: rarezaCartaDeck === "aa" && esEsp ? carta.imagen : baseImg,
        tieneAA: esEsp,
        versiones: {
          normal: {
            nombre: limpiarNombreCarta(carta.nombre, rawCode),
            imagen: baseImg,
            rareza: carta.rarity || "C",
          },
          aa: esEsp
            ? {
                nombre: carta.nombre || `${rawCode} (Alternate Art)`,
                imagen: carta.imagen,
                rareza: carta.rarity || "C",
              }
            : null,
        },
      };
      cartasActuales.push(nueva);
    }

    const deckActualizado = {
      ...deckSeleccionado,
      cartas: cartasActuales,
    };

    setDeckSeleccionado(deckActualizado);
    setDecks((prev) => prev.map((d) => (d.id === deckSeleccionado.id ? deckActualizado : d)));
    localStorage.setItem(
      `decks_${user.id}`,
      JSON.stringify(decks.map((d) => (d.id === deckSeleccionado.id ? deckActualizado : d)))
    );

    await supabase.from("decks_usuario").update({ cartas: cartasActuales }).eq("id", deckSeleccionado.id);

    setMostrarModalAgregarCarta(false);
    setQueryCartaDeck("");
    setResultadosCartaDeck([]);
  }

  // Copiar decklist completo
  function copiarDecklist(deck) {
    const lineas = (deck.cartas || []).map((c) => `${c.cantidad}x${c.codigo}`);
    navigator.clipboard.writeText(lineas.join("\n"));
    setCopiadoDecklist(deck.id);
    setTimeout(() => setCopiadoDecklist(false), 2000);
  }

  // Analizar el estado de cada carta en el deck seleccionado respetando el arte seleccionado
  const analisisDeck = useMemo(() => {
    if (!deckSeleccionado || !deckSeleccionado.cartas) return null;

    const totalNecesarias = deckSeleccionado.cartas.reduce((acc, c) => acc + (c.cantidad || 0), 0);
    let totalTienes = 0;
    let totalFaltantes = 0;
    let faltantesDisponiblesTienda = 0;
    let costoTotalFaltantesTienda = 0;

    let cantLider = 0;
    let cantPersonajes = 0;
    let cantEventos = 0;
    let cantEscenarios = 0;

    const clean = (s) => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

    const listaAnalizada = [];
    for (const item of deckSeleccionado.cartas) {

      const tipoUpper = (item.tipo || "").toUpperCase();
      if (tipoUpper === "LEADER" || item.rareza === "L") {
        cantLider += item.cantidad;
      } else if (tipoUpper === "EVENT") {
        cantEventos += item.cantidad;
      } else if (tipoUpper === "STAGE") {
        cantEscenarios += item.cantidad;
      } else {
        cantPersonajes += item.cantidad;
      }

      // Determinar si esta carta se está visualizando en Normal (menor rareza) o en AA
      const modoCarta = artesIndividuales[item.codigo] || preferenciaRareza;
      const tieneAAReal = Boolean(item.versiones?.aa?.imagen) || Boolean(item.tieneAA);
      const esAA = modoCarta === "aa" && tieneAAReal;

      // IMAGEN BASE 100% GARANTIZADA: NUNCA contiene _p
      let imagenNormal = item.versiones?.normal?.imagen;
      if (!imagenNormal || imagenNormal.includes("_p")) {
        imagenNormal = `https://www.optcgapi.com/media/static/Card_Images/${item.codigo}.jpg`;
      }

      const imagenAA = item.versiones?.aa?.imagen || null;
      const imagenActiva = esAA && imagenAA ? imagenAA : imagenNormal;
      const nombreActivo = esAA && item.versiones?.aa?.nombre ? item.versiones.aa.nombre : (item.versiones?.normal?.nombre || item.nombre);
      const rarezaActiva = esAA
        ? (item.versiones?.aa?.rareza || item.rareza)
        : (item.versiones?.normal?.rareza || item.rareza || "C");

      // 1. Buscar en mi colección física
      const codItemClean = clean(item.codigo);
      const nombreItemClean = (item.nombre || "").toLowerCase().trim();

      const enColeccion = coleccionFisica.filter((c) => {
        const codColClean = clean(c.codigo);
        const nombreColClean = (c.nombre || "").toLowerCase().trim();

        const matchCod = codColClean && codItemClean && codColClean === codItemClean;
        const matchNom =
          nombreItemClean.length > 3 &&
          nombreColClean.length > 3 &&
          (nombreColClean === nombreItemClean ||
            nombreColClean.includes(nombreItemClean) ||
            nombreItemClean.includes(nombreColClean));

        return matchCod || matchNom;
      });

      const cantidadEnColeccion = enColeccion.reduce(
        (acc, c) => acc + (c.cantidad || 1),
        0
      );

      const tienes = Math.min(item.cantidad, cantidadEnColeccion);
      const faltan = Math.max(0, item.cantidad - cantidadEnColeccion);

      totalTienes += tienes;
      totalFaltantes += faltan;

      // 2. Buscar en tienda con COTEJO RIGUROSO de código, tipo y rareza
      const isItemDon =
        (item.tipo || "").toUpperCase().includes("DON") ||
        item.codigo.toUpperCase().startsWith("DON");
      const cleanCode = clean(item.codigo);
      const rawCode = item.codigo.toUpperCase();
      const itemNum = rawCode.split("-")[1];

      const enTienda = cartasTienda.find((c) => {
        if (Number(c.stock || 0) <= 0) return false;

        const nomTienda = (c.nombre || "").toUpperCase();
        const imgTienda = (c.imagen || "").toUpperCase();
        const isStoreDon =
          nomTienda.includes("DON!!") ||
          nomTienda.includes("DON CARD") ||
          imgTienda.includes("DON_CARD");

        // Si uno es DON y el otro no, NUNCA coinciden
        if (isItemDon !== isStoreDon) return false;

        const isStoreAA =
          nomTienda.includes("(PARALLEL)") ||
          nomTienda.includes("(ALTERNATE ART)") ||
          nomTienda.includes("(MANGA)") ||
          nomTienda.includes("(SP)") ||
          imgTienda.includes("_P1") ||
          imgTienda.includes("_P2");

        // Coincidencia exacta por código completo
        const matchPorCodigo =
          imgTienda.includes(rawCode) ||
          (cleanCode && clean(imgTienda).includes(cleanCode)) ||
          nomTienda.includes(rawCode) ||
          (cleanCode && clean(nomTienda).includes(cleanCode));

        // Coincidencia por número de set específico (ej: Boa Hancock (051) con OP07-051)
        let matchPorNumero = false;
        if (itemNum && itemNum.length >= 3) {
          const itemNomClean = clean(item.nombre);
          const nomStoreClean = clean(nomTienda);
          if (
            itemNomClean.length > 3 &&
            nomStoreClean.includes(itemNomClean) &&
            (nomTienda.includes(`(${itemNum})`) || imgTienda.includes(itemNum))
          ) {
            matchPorNumero = true;
          }
        }

        if (matchPorCodigo || matchPorNumero) {
          if (!esAA && isStoreAA) {
            const hayNormalEnTienda = cartasTienda.some(
              (o) =>
                (clean(o.imagen || "").includes(cleanCode) || clean(o.nombre || "").includes(cleanCode)) &&
                !clean(o.nombre || "").includes("PARALLEL") &&
                !clean(o.nombre || "").includes("MANGA") &&
                !clean(o.nombre || "").includes("ALTERNATE") &&
                Number(o.stock || 0) > 0
            );
            return !hayNormalEnTienda;
          }
          return true;
        }

        return false;
      });

      const tieneStockTienda = enTienda && Number(enTienda.stock || 0) > 0;
      if (faltan > 0 && tieneStockTienda) {
        const copiasComprables = Math.min(faltan, Number(enTienda.stock));
        faltantesDisponiblesTienda += copiasComprables;
        costoTotalFaltantesTienda += copiasComprables * Number(enTienda.precio || 0);
      }

      listaAnalizada.push({
        ...item,
        tienes,
        faltan,
        completa: faltan === 0,
        enTienda: tieneStockTienda ? enTienda : null,
        imagenActiva,
        nombreActivo,
        rarezaActiva,
        tieneAA: tieneAAReal,
        esAA,
      });
    }

    const porcentaje =
      totalNecesarias > 0
        ? Math.round((totalTienes / totalNecesarias) * 100)
        : 0;

    // Identificar Líder del Deck
    const lider =
      listaAnalizada.find((c) => (c.tipo || "").toUpperCase() === "LEADER" || c.rareza === "L") ||
      listaAnalizada[0] ||
      null;

    return {
      cartas: listaAnalizada,
      lider,
      totalNecesarias,
      totalTienes,
      totalFaltantes,
      faltantesDisponiblesTienda,
      costoTotalFaltantesTienda,
      porcentaje,
      desglose: {
        cantLider,
        cantPersonajes,
        cantEventos,
        cantEscenarios,
      },
    };
  }, [deckSeleccionado, coleccionFisica, cartasTienda, preferenciaRareza, artesIndividuales]);

  // Cartas filtradas dentro del deck (por tipo / estado y por búsqueda)
  const cartasVisiblesDeck = useMemo(() => {
    if (!analisisDeck) return [];
    let list = analisisDeck.cartas;

    if (filtroTipo === "Leader") {
      list = list.filter((c) => (c.tipo || "").toUpperCase() === "LEADER" || c.rareza === "L");
    } else if (filtroTipo === "Character") {
      list = list.filter((c) => (c.tipo || "").toUpperCase() === "CHARACTER");
    } else if (filtroTipo === "Event") {
      list = list.filter((c) => (c.tipo || "").toUpperCase() === "EVENT");
    } else if (filtroTipo === "Stage") {
      list = list.filter((c) => (c.tipo || "").toUpperCase() === "STAGE");
    } else if (filtroTipo === "faltantes") {
      list = list.filter((c) => c.faltan > 0);
    } else if (filtroTipo === "en_tienda") {
      list = list.filter((c) => c.faltan > 0 && c.enTienda);
    }

    if (busquedaDeck.trim()) {
      const q = busquedaDeck.toLowerCase().trim();
      list = list.filter(
        (c) =>
          (c.codigo || "").toLowerCase().includes(q) ||
          (c.nombreActivo || c.nombre || "").toLowerCase().includes(q) ||
          (c.expansion || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [analisisDeck, filtroTipo, busquedaDeck]);

  // Lista de cartas faltantes para el generador de imagen
  const cartasFaltantes = useMemo(() => {
    if (!analisisDeck) return [];
    return analisisDeck.cartas.filter((c) => c.faltan > 0);
  }, [analisisDeck]);

  // Abrir modal y generar imagen de faltantes
  async function handleAbrirModalFaltantes() {
    if (!deckSeleccionado || cartasFaltantes.length === 0) return;

    setModalFaltantes(true);
    setGenerandoImagen(true);
    setCanvasFaltantesUrl(null);

    try {
      const canvas = await generarCanvasFaltantes(deckSeleccionado, cartasFaltantes);
      canvasRef.current = canvas;
      setCanvasFaltantesUrl(canvas.toDataURL("image/png"));
    } catch (err) {
      console.error("Error generando imagen de faltantes:", err);
    } finally {
      setGenerandoImagen(false);
    }
  }

  // Descargar imagen generada
  function handleDescargarImagen() {
    if (!canvasRef.current || !canvasFaltantesUrl) return;
    const a = document.createElement("a");
    a.download = `faltantes-${(deckSeleccionado?.nombre || "deck").toLowerCase().replace(/[^a-z0-9]/g, "-")}.png`;
    a.href = canvasFaltantesUrl;
    a.click();
  }

  // Copiar imagen al portapapeles
  async function handleCopiarImagen() {
    if (!canvasRef.current) return;
    try {
      canvasRef.current.toBlob(async (blob) => {
        if (!blob) return;
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": blob }),
        ]);
        setCopiadoFaltantesImg(true);
        setTimeout(() => setCopiadoFaltantesImg(false), 2500);
      });
    } catch (err) {
      console.warn("Navegador no soporta escribir imagen a portapapeles:", err);
      handleDescargarImagen();
    }
  }

  // Copiar lista de faltantes en formato texto
  function handleCopiarTextoFaltantes() {
    if (cartasFaltantes.length === 0) return;
    const lineas = cartasFaltantes.map(
      (c) => `${c.faltan}x ${c.codigo} - ${c.nombreActivo || c.nombre} (${c.expansion})`
    );
    const texto = `Cartas que me faltan para: ${deckSeleccionado?.nombre}\n\n${lineas.join("\n")}\n\nCapsule Corp Gaming (www.onepiececc.shop)`;
    navigator.clipboard.writeText(texto);
    setCopiadoFaltantesTxt(true);
    setTimeout(() => setCopiadoFaltantesTxt(false), 2000);
  }

  function avisarAgregada(id) {
    setAgregada(id);
    setTimeout(() => setAgregada((actual) => (actual === id ? null : actual)), 2500);
  }

  function comprarCarta(carta) {
    agregar({ tipo: "carta", id: carta.enTienda.id });
    avisarAgregada(carta.enTienda.id);
  }

  // Agregar todas las cartas faltantes disponibles al carrito de compra
  async function comprarTodasFaltantes() {
    const comprables = (analisisDeck?.cartas || []).filter((c) => c.faltan > 0 && c.enTienda);
    if (comprables.length === 0) return;
    avisarAgregada("todas");
    for (const c of comprables) {
      await cambiarCantidad("carta", c.enTienda.id, Math.min(c.faltan, Number(c.enTienda.stock)));
    }
  }

  function abrirDeck(deck) {
    setDeckSeleccionado(deck);
    setPreferenciaRareza("normal");
    setArtesIndividuales({});
    setFiltroTipo("todas");
    setBusquedaDeck("");
    window.scrollTo(0, 0);
  }

  function abrirAgregarCarta() {
    setMostrarModalAgregarCarta(true);
    setQueryCartaDeck("");
    setResultadosCartaDeck([]);
    setBuscadaCartaDeck("");
    setRarezaCartaDeck("normal");
    setCantidadAgregar(1);
  }

  // Cambia el arte de la carta abierta en la ventana de detalle
  function cambiarArteInspeccionada(arte) {
    toggleArteCarta(cartaInspeccionada.codigo);
    setCartaInspeccionada((prev) => {
      const version = prev.versiones?.[arte];
      const imagenBase = `https://www.optcgapi.com/media/static/Card_Images/${prev.codigo}.jpg`;
      return {
        ...prev,
        esAA: arte === "aa",
        imagenActiva: version?.imagen || imagenBase,
        nombreActivo: version?.nombre || prev.nombre,
        rarezaActiva: version?.rareza || prev.rareza,
      };
    });
  }

  if (cargando) return <Cargando texto="Cargando tus mazos…" />;

  const encontradas = resultadosCartaDeck.filter((c) => rarezaCartaDeck === "todas" || esVersionEspecial(c) === (rarezaCartaDeck === "aa"));
  let avisoEncontradas = "Escribe el nombre o el código de la carta y toca Buscar.";
  if (resultadosCartaDeck.length > 0) avisoEncontradas = "No hay cartas en esta versión. Toca “Todas” para ver las demás.";
  else if (buscadaCartaDeck) avisoEncontradas = `No encontramos cartas con “${buscadaCartaDeck}”.`;

  return (
    <>
      {deckSeleccionado && analisisDeck ? (
        <section className="cuenta-seccion">
          <Boton variante="texto" className="mazo-volver" onClick={() => setDeckSeleccionado(null)}>
            <ArrowLeft size={18} aria-hidden="true" />Todos los mazos
          </Boton>

          <header className="cuenta-panel mazo-resumen">
            {analisisDeck.lider && (
              <button type="button" className="mazo-lider" aria-label={`Ver ${analisisDeck.lider.nombre}`} onClick={() => setCartaInspeccionada(analisisDeck.lider)}>
                <img src={analisisDeck.lider.imagenActiva} alt="" />
              </button>
            )}
            <div>
              <div className="mazo-titulo">
                <h1>{deckSeleccionado.nombre}</h1>
                <Boton
                  variante="texto"
                  icono
                  aria-label="Cambiar el nombre"
                  title="Cambiar el nombre"
                  onClick={() => { setNombreEditando(deckSeleccionado.nombre); setModalEditarNombre(true); }}
                >
                  <Pencil size={18} />
                </Boton>
              </div>
              <p className="cuenta-nota">
                {[
                  [analisisDeck.totalNecesarias, "cartas"],
                  [analisisDeck.desglose.cantLider, "líder"],
                  [analisisDeck.desglose.cantPersonajes, "personajes"],
                  [analisisDeck.desglose.cantEventos, "eventos"],
                  [analisisDeck.desglose.cantEscenarios, "escenarios"],
                ].filter(([n]) => n > 0).map(([n, texto]) => `${n} ${texto}`).join(", ")}
              </p>

              <div className="mazo-avance">
                <p>
                  <strong>Tienes {analisisDeck.totalTienes} de {analisisDeck.totalNecesarias}</strong>
                  <span>{analisisDeck.totalFaltantes === 0 ? "Mazo completo" : `Te faltan ${analisisDeck.totalFaltantes}`}</span>
                </p>
                <progress max="100" value={analisisDeck.porcentaje} aria-label="Cartas que ya tienes" />
              </div>

              {analisisDeck.faltantesDisponiblesTienda > 0 && (
                <div className="mazo-compra">
                  <p>
                    En la tienda hay {analisisDeck.faltantesDisponiblesTienda} de las que te faltan
                    <strong>${analisisDeck.costoTotalFaltantesTienda.toLocaleString("es-CO")} COP</strong>
                  </p>
                  <Boton onClick={comprarTodasFaltantes}>{agregada === "todas" ? "Agregadas al carrito" : "Agregar al carrito"}</Boton>
                </div>
              )}

              <div className="mazo-acciones">
                <Boton variante="secundario" onClick={abrirAgregarCarta}><Plus size={18} aria-hidden="true" />Agregar carta</Boton>
                {cartasFaltantes.length > 0 && (
                  <Boton variante="secundario" onClick={handleAbrirModalFaltantes}><ImageIcon size={18} aria-hidden="true" />Imagen de las que faltan</Boton>
                )}
                <Boton variante="secundario" onClick={() => copiarDecklist(deckSeleccionado)}>
                  {copiadoDecklist ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                  {copiadoDecklist ? "Lista copiada" : "Copiar lista"}
                </Boton>
                <Boton variante="texto" onClick={() => setPorEliminar(deckSeleccionado)}><Trash2 size={18} aria-hidden="true" />Eliminar</Boton>
              </div>
            </div>
          </header>

          <div className="ui-filtros" role="group" aria-label="Filtrar cartas">
            {FILTROS.map(([id, texto, cumple]) => {
              const cuantas = analisisDeck.cartas.filter(cumple).length;
              if (cuantas === 0 && id !== filtroTipo) return null;
              return (
                <button key={id} type="button" aria-pressed={filtroTipo === id} onClick={() => setFiltroTipo(id)}>
                  {texto} ({cuantas})
                </button>
              );
            })}
          </div>
          <div className="mazo-barra">
            <input type="search" className="ui-control" aria-label="Buscar en el mazo" placeholder="Busca en el mazo" value={busquedaDeck} onChange={(e) => setBusquedaDeck(e.target.value)} />
            <Segmento
              etiqueta="Arte de las cartas"
              opciones={ARTES}
              activa={preferenciaRareza}
              onCambiar={(arte) => { setPreferenciaRareza(arte); setArtesIndividuales({}); }}
            />
            <Segmento etiqueta="Forma de ver" opciones={VISTAS} activa={vistaModo} onCambiar={setVistaModo} />
          </div>

          {cartasVisiblesDeck.length === 0 && <p className="cuenta-panel">No hay cartas que coincidan.</p>}

          {vistaModo === "tablero" ? (
            <ul className="mazo-cartas">
              {cartasVisiblesDeck.map((carta) => (
                <CartaMazo
                  key={carta.codigo}
                  carta={carta}
                  agregada={agregada}
                  onVer={() => setCartaInspeccionada(carta)}
                  onArte={() => toggleArteCarta(carta.codigo)}
                  onComprar={() => comprarCarta(carta)}
                />
              ))}
            </ul>
          ) : (
            FILTROS.slice(1, 5).map(([id, texto, cumple]) => {
              const cartas = cartasVisiblesDeck.filter(cumple);
              return cartas.length > 0 && (
                <ListaMazo
                  key={id}
                  titulo={texto}
                  cartas={cartas}
                  agregada={agregada}
                  onVer={setCartaInspeccionada}
                  onArte={(carta) => toggleArteCarta(carta.codigo)}
                  onComprar={comprarCarta}
                />
              );
            })
          )}
        </section>
      ) : decks.length === 0 ? (
        <Vacio Icono={Layers} titulo="Todavía no tienes mazos">
          <p>Pega la lista de un mazo de One Piece y mira qué cartas te faltan.</p>
          <Boton onClick={() => setMostrarModalCrear(true)}><Plus size={18} aria-hidden="true" />Nuevo mazo</Boton>
        </Vacio>
      ) : (
        <section className="cuenta-seccion">
          <header className="cuenta-cabeza coleccion-cabeza">
            <h1>Mazos ({decks.length})</h1>
            <Boton onClick={() => setMostrarModalCrear(true)}><Plus size={18} aria-hidden="true" />Nuevo mazo</Boton>
          </header>
          <ul className="mazos">
            {decks.map((deck) => (
              <TarjetaMazo
                key={deck.id}
                deck={deck}
                copiado={copiadoDecklist === deck.id}
                onAbrir={() => abrirDeck(deck)}
                onCopiar={() => copiarDecklist(deck)}
                onEliminar={() => setPorEliminar(deck)}
              />
            ))}
          </ul>
        </section>
      )}

      {cartaInspeccionada && (
        <DetalleCartaMazo
          carta={cartaInspeccionada}
          agregada={agregada}
          artes={ARTES}
          onArte={cambiarArteInspeccionada}
          onComprar={() => comprarCarta(cartaInspeccionada)}
          onCerrar={() => setCartaInspeccionada(null)}
        />
      )}

      {porEliminar && (
        <Modal
          titulo="Eliminar mazo"
          onCerrar={() => setPorEliminar(null)}
          pie={
            <>
              <Boton variante="secundario" onClick={() => setPorEliminar(null)}>Cancelar</Boton>
              <Boton variante="peligro" onClick={() => handleEliminarDeck(porEliminar.id)}>Eliminar mazo</Boton>
            </>
          }
        >
          <p>Vas a eliminar “{porEliminar.nombre}”. No se puede deshacer.</p>
        </Modal>
      )}

      {modalFaltantes && (
        <Modal
          titulo={`Cartas que te faltan (${cartasFaltantes.length})`}
          className="ui-modal-media"
          onCerrar={() => setModalFaltantes(false)}
          pie={
            <>
              <Boton variante="secundario" onClick={handleCopiarTextoFaltantes}>
                {copiadoFaltantesTxt ? <Check size={18} aria-hidden="true" /> : <FileText size={18} aria-hidden="true" />}
                {copiadoFaltantesTxt ? "Texto copiado" : "Copiar como texto"}
              </Boton>
              <Boton variante="secundario" disabled={!canvasFaltantesUrl} onClick={handleCopiarImagen}>
                {copiadoFaltantesImg ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                {copiadoFaltantesImg ? "Imagen copiada" : "Copiar imagen"}
              </Boton>
              <Boton disabled={!canvasFaltantesUrl} onClick={handleDescargarImagen}><Download size={18} aria-hidden="true" />Descargar imagen</Boton>
            </>
          }
        >
          {canvasFaltantesUrl ? (
            <img className="mazo-imagen" src={canvasFaltantesUrl} alt="Cartas que te faltan para este mazo" />
          ) : (
            <div className="hallazgos-vacio" role="status">
              {generandoImagen && <Loader2 size={28} className="spinner-icon" aria-hidden="true" />}
              <p>{generandoImagen ? "Armando la imagen…" : "No se pudo armar la imagen. Copia la lista como texto."}</p>
            </div>
          )}
        </Modal>
      )}

      {modalEditarNombre && (
        <Modal
          titulo="Cambiar el nombre"
          onCerrar={() => setModalEditarNombre(false)}
          pie={
            <>
              <Boton variante="secundario" onClick={() => setModalEditarNombre(false)}>Cancelar</Boton>
              <Boton type="submit" form="nombre-mazo">Guardar nombre</Boton>
            </>
          }
        >
          <form id="nombre-mazo" onSubmit={handleGuardarNombreDeck}>
            <Campo data-foco etiqueta="Nombre del mazo" required value={nombreEditando} onChange={(e) => setNombreEditando(e.target.value)} />
          </form>
        </Modal>
      )}

      {mostrarModalCrear && (
        <Modal
          titulo="Nuevo mazo de One Piece"
          onCerrar={() => setMostrarModalCrear(false)}
          pie={
            <>
              <Boton variante="secundario" onClick={() => setMostrarModalCrear(false)}>Cancelar</Boton>
              <Boton type="submit" form="mazo-nuevo" disabled={procesando || !nombreDeck.trim() || !textoDecklist.trim()}>
                {procesando ? "Buscando las cartas…" : "Crear mazo"}
              </Boton>
            </>
          }
        >
          <form id="mazo-nuevo" className="mazo-nuevo" onSubmit={handleCrearDeck}>
            <Campo data-foco etiqueta="Nombre del mazo" required value={nombreDeck} onChange={(e) => setNombreDeck(e.target.value)} />
            <Campo
              etiqueta="Lista de cartas"
              ayuda="Una carta por línea: cantidad, x y código."
              error={errorLista}
              como="textarea"
              rows={9}
              placeholder={"1xOP08-058\n4xST34-003\n4xOP08-062"}
              required
              value={textoDecklist}
              onChange={(e) => setTextoDecklist(e.target.value)}
            />
            <Boton variante="secundario" onClick={() => { setNombreDeck("Charlotte Pudding / Katakuri OP08"); setTextoDecklist(EJEMPLO_LISTA); }}>Usar un mazo de ejemplo</Boton>
            <div>
              <span className="ui-campo-etiqueta">Arte de las cartas</span>
              <Segmento etiqueta="Arte de las cartas" opciones={ARTES} activa={rarezaImport} onCambiar={setRarezaImport} />
            </div>
          </form>
        </Modal>
      )}

      {mostrarModalAgregarCarta && (
        <Modal titulo="Agregar carta al mazo" className="ui-modal-media" onCerrar={() => setMostrarModalAgregarCarta(false)}>
          <form onSubmit={handleBuscarCartaParaDeck} className="agregar-buscar mazo-buscar">
            <input data-foco type="search" className="ui-control" aria-label="Nombre o código de la carta" placeholder="Yamato, OP01-121" value={queryCartaDeck} onChange={(e) => setQueryCartaDeck(e.target.value)} />
            <Boton type="submit" disabled={buscandoCartaDeck || !queryCartaDeck.trim()}>Buscar</Boton>
          </form>
          <div className="mazo-barra">
            <Segmento etiqueta="Versión de la carta" opciones={[...ARTES, { id: "todas", texto: "Todas" }]} activa={rarezaCartaDeck} onCambiar={setRarezaCartaDeck} />
            <Segmento etiqueta="Copias" opciones={[1, 2, 3, 4].map((n) => ({ id: n, texto: `${n}×`, nombre: n === 1 ? "1 copia" : `${n} copias` }))} activa={cantidadAgregar} onCambiar={setCantidadAgregar} />
          </div>
          {encontradas.length > 0 && !buscandoCartaDeck && (
            <p className="cuenta-nota">Toca una carta para agregar {cantidadAgregar === 1 ? "1 copia" : `${cantidadAgregar} copias`} al mazo.</p>
          )}
          <ResultadosCartas cartas={encontradas} buscando={buscandoCartaDeck} aviso={avisoEncontradas} esAlternativa={esVersionEspecial} onElegir={handleAgregarCartaADeck} />
        </Modal>
      )}
    </>
  );
}
