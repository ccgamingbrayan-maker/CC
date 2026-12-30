import { useState, useEffect, useMemo, useRef } from "react";
import { ChevronDown, Layers, Plus, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import {
  buscarPrintsOnePiece,
  buscarDecksFiltered,
  buscarPromosFiltered,
  buscarDonFiltered,
} from "../lib/onepiece.js";
import { buscarPrintsPokemon } from "../lib/pokemon.js";
import { buscarCartaScryfall, buscarPrintsDesdeUri } from "../lib/scryfall.js";
import Cargando from "./Cargando.jsx";
import ResultadosCartas from "./coleccion/ResultadosCartas.jsx";
import Vacio from "./perfil/Vacio.jsx";
import Boton from "./ui/Boton.jsx";
import Campo from "./ui/Campo.jsx";
import Cantidad from "./ui/Cantidad.jsx";
import Modal from "./ui/Modal.jsx";
import Pestanas from "./ui/Pestanas.jsx";
import Segmento from "./ui/Segmento.jsx";
import "../estilos/fila.css";
import "../estilos/coleccion.css";

const CONDICIONES = [
  "Near Mint (NM)",
  "Lightly Played (LP)",
  "Moderately Played (MP)",
  "Heavily Played (HP)",
  "Damaged (DMG)",
];

const JUEGOS_TABS = [
  { id: "onepiece", texto: "One Piece" },
  { id: "pokemon", texto: "Pokémon" },
  { id: "magic", texto: "Magic" },
  { id: "manual", texto: "Escribirla a mano" },
];

const EJEMPLOS = {
  onepiece: "Luffy, OP05-060, ST01",
  pokemon: "Charizard, Pikachu",
  magic: "Lightning Bolt",
};

const VERSIONES = [
  { id: "normal", texto: "Normal" },
  { id: "aa", texto: "Arte alternativo" },
  { id: "todas", texto: "Todas" },
];

const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const siglas = (condicion) => condicion?.match(/\(([^)]+)\)/)?.[1] ?? condicion;

// Detecta si una carta de One Piece es versión especial / alta rareza (Parallel, Alternate Art, Manga, SP)
function esVersionEspecialOnePiece(c) {
  const nom = (c.nombre || c.card_name || "").toUpperCase();
  const img = (c.imagen || c.card_image || "").toUpperCase();
  const id = (c.id || c.card_image_id || "").toUpperCase();
  const rar = (c.rarity || c.rareza || "").toUpperCase();
  return (
    nom.includes("(PARALLEL)") ||
    nom.includes("(ALTERNATE ART)") ||
    nom.includes("(ALT ART)") ||
    nom.includes("(MANGA)") ||
    nom.includes("(SP)") ||
    nom.includes("(SUPER ALTERNATE ART)") ||
    nom.includes("(SUPER LEADER)") ||
    id.includes("_P1") ||
    id.includes("_P2") ||
    id.includes("_P3") ||
    id.includes("_P4") ||
    id.includes("_P5") ||
    id.includes("_P6") ||
    id.includes("_P7") ||
    id.includes("_P8") ||
    id.includes("_R1") ||
    id.includes("_R2") ||
    img.includes("_P1") ||
    img.includes("_P2") ||
    img.includes("_P3") ||
    img.includes("_P4") ||
    img.includes("_P5") ||
    img.includes("_P6") ||
    img.includes("_P7") ||
    img.includes("_P8") ||
    img.includes("_R1") ||
    img.includes("_R2") ||
    rar === "SP" ||
    rar === "MANGA"
  );
}

export default function ColeccionFisica({ user }) {
  const previewRef = useRef(null);
  const [coleccion, setColeccion] = useState([]);
  const [cargandoColeccion, setCargandoColeccion] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mostrarModal, setMostrarModal] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [expansionFiltro, setExpansionFiltro] = useState("todas");
  const [expansionesColapsadas, setExpansionesColapsadas] = useState({});

  // Pestaña activa del modal de búsqueda
  const [juegoActivo, setJuegoActivo] = useState("onepiece");
  const [queryApi, setQueryApi] = useState("");
  const [resultadosApi, setResultadosApi] = useState([]);
  const [buscandoApi, setBuscandoApi] = useState(false);
  const [ultimaBusqueda, setUltimaBusqueda] = useState("");
  const [cartaSeleccionada, setCartaSeleccionada] = useState(null);

  // Filtro de rareza / arte: "normal" (menor rareza por default) | "aa" (Alternate Art) | "todas"
  const [filtroRarezaApi, setFiltroRarezaApi] = useState("normal");

  // Campos para confirmación / adición
  const [formCantidad, setFormCantidad] = useState(1);
  const [formCondicion, setFormCondicion] = useState("Near Mint (NM)");

  // Campos específicos para el modo manual
  const [manualNombre, setManualNombre] = useState("");
  const [manualExpansion, setManualExpansion] = useState("");
  const [manualRareza, setManualRareza] = useState("Rare");
  const [manualCodigo, setManualCodigo] = useState("");
  const [manualImagen, setManualImagen] = useState("");

  // Expansiones existentes en la tienda para sugerencias
  const [expansionesDb, setExpansionesDb] = useState([]);


  // Cargar colección directamente desde la tabla SQL coleccion_usuario de Supabase
  useEffect(() => {
    async function cargarColeccion() {
      if (!user?.id) return;
      setCargandoColeccion(true);

      try {
        const { data, error } = await supabase
          .from("coleccion_usuario")
          .select("*")
          .eq("user_id", user.id)
          .order("creado_en", { ascending: false });

        if (!error && data) {
          // Si había cartas previas en user_metadata que no estén en la tabla, las migramos
          const metaCards = user?.user_metadata?.coleccion || [];
          if (data.length === 0 && metaCards.length > 0) {
            const filasMigrar = metaCards.map((c) => ({
              user_id: user.id,
              nombre: c.nombre,
              expansion: c.expansion || "Sin Expansión",
              codigo: c.codigo || "",
              rareza: c.rareza || "",
              condicion: c.condicion || "Near Mint (NM)",
              cantidad: c.cantidad || 1,
              imagen: c.imagen || "",
              juego: c.juego || "onepiece",
            }));

            const { data: migrados } = await supabase
              .from("coleccion_usuario")
              .insert(filasMigrar)
              .select();

            setColeccion(migrados || metaCards);
          } else {
            setColeccion(data);
          }
        } else if (error) {
          console.warn("Tabla coleccion_usuario no encontrada o error RLS, usando respaldo:", error.message);
          // Respaldo de contingencia
          setColeccion(user?.user_metadata?.coleccion || []);
        }
      } catch (err) {
        console.error("Error cargando colección:", err);
      } finally {
        setCargandoColeccion(false);
      }
    }

    cargarColeccion();

    // Cargar nombres de expansiones de la tienda
    supabase
      .from("expansiones")
      .select("nombre")
      .order("nombre")
      .then(({ data }) => {
        if (data) {
          const nombres = data.map((e) => e.nombre).filter(Boolean);
          setExpansionesDb([...new Set(nombres)]);
        }
      });
  }, [user?.id]);

  // Buscar en las APIs oficiales
  async function ejecutarBusquedaApi(e) {
    if (e) e.preventDefault();
    const texto = queryApi.trim();
    if (!texto) return;

    setBuscandoApi(true);
    setCartaSeleccionada(null);
    setResultadosApi([]);

    try {
      if (juegoActivo === "onepiece") {
        const [sets, decks, promos, don] = await Promise.all([
          buscarPrintsOnePiece(texto).catch(() => []),
          buscarDecksFiltered(texto).catch(() => []),
          buscarPromosFiltered(texto).catch(() => []),
          buscarDonFiltered(texto).catch(() => []),
        ]);

        const combinados = [...sets, ...decks, ...promos, ...don];
        const unicos = [];
        const idsVistos = new Set();
        for (const c of combinados) {
          // Preservar clave única por id/imagen para mantener la versión normal y la AA por separado
          const key = c.id || c.imagen || `${c.numero}_${c.nombre}`;
          if (key && !idsVistos.has(key)) {
            idsVistos.add(key);
            unicos.push(c);
          }
        }

        // Ordenar con menor rareza (normal/base) primero por defecto
        unicos.sort((a, b) => {
          const espA = esVersionEspecialOnePiece(a);
          const espB = esVersionEspecialOnePiece(b);
          if (espA !== espB) return espA ? 1 : -1;
          return 0;
        });

        setResultadosApi(unicos);
      } else if (juegoActivo === "pokemon") {
        const prints = await buscarPrintsPokemon(texto, 30);
        setResultadosApi(prints || []);
      } else if (juegoActivo === "magic") {
        const res = await buscarCartaScryfall(texto);
        if (res?.printsSearchUri) {
          const prints = await buscarPrintsDesdeUri(res.printsSearchUri);
          setResultadosApi(prints);
        } else if (res) {
          setResultadosApi([res]);
        }
      }
    } catch (error) {
      console.error("Error en búsqueda API:", error);
    } finally {
      setBuscandoApi(false);
      setUltimaBusqueda(texto);
    }
  }

  // Resultados filtrados según la preferencia de rareza: "normal" (menor rareza por default), "aa" o "todas"
  const resultadosApiFiltrados = useMemo(() => {
    return resultadosApi.filter((item) => {
      if (juegoActivo !== "onepiece") return true;
      const esEsp = esVersionEspecialOnePiece(item);
      if (filtroRarezaApi === "normal") return !esEsp;
      if (filtroRarezaApi === "aa") return esEsp;
      return true;
    });
  }, [resultadosApi, filtroRarezaApi, juegoActivo]);

  // Al seleccionar una carta de los resultados de la API
  function seleccionarCartaApi(carta) {
    setCartaSeleccionada({
      nombre: carta.nombre || "Carta sin nombre",
      expansion: carta.set || "Expansión general",
      codigo: carta.numero || carta.id || "",
      rareza: carta.rarity || carta.rareza || "Standard",
      imagen: carta.imagen || carta.image_uris?.normal || carta.image_uris?.large || "",
      juego: juegoActivo,
    });
    // Scroll automático suave al preview en móvil
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      setTimeout(() => {
        previewRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 50);
    }
  }

  // Confirmar y agregar la carta seleccionada desde la API
  async function agregarCartaDesdeApi() {
    if (!cartaSeleccionada) return;

    const nuevaCarta = {
      nombre: cartaSeleccionada.nombre,
      expansion: cartaSeleccionada.expansion,
      codigo: cartaSeleccionada.codigo,
      rareza: cartaSeleccionada.rareza,
      imagen: cartaSeleccionada.imagen,
      condicion: formCondicion,
      cantidad: Math.max(1, parseInt(formCantidad) || 1),
      juego: cartaSeleccionada.juego,
    };

    await guardarCartaEnBaseDatos(nuevaCarta);
  }

  // Agregar carta manual
  async function agregarCartaManual(e) {
    e.preventDefault();
    if (!manualNombre.trim()) return;

    const nuevaCarta = {
      nombre: manualNombre.trim(),
      expansion: manualExpansion.trim() || "Sin Expansión",
      codigo: manualCodigo.trim().toUpperCase(),
      rareza: manualRareza,
      imagen: manualImagen.trim(),
      condicion: formCondicion,
      cantidad: Math.max(1, parseInt(formCantidad) || 1),
      juego: "manual",
    };

    await guardarCartaEnBaseDatos(nuevaCarta);
    setManualNombre("");
    setManualExpansion("");
    setManualCodigo("");
    setManualImagen("");
  }

  // Inserción en la tabla SQL `coleccion_usuario` de Supabase
  async function guardarCartaEnBaseDatos(carta) {
    setGuardando(true);

    try {
      // Verificar si ya existe en la lista local para actualizar cantidad
      const indexExistente = coleccion.findIndex(
        (c) =>
          c.nombre.toLowerCase() === carta.nombre.toLowerCase() &&
          c.expansion.toLowerCase() === carta.expansion.toLowerCase() &&
          c.condicion === carta.condicion &&
          (c.codigo || "").toLowerCase() === (carta.codigo || "").toLowerCase()
      );

      if (indexExistente >= 0) {
        const itemExistente = coleccion[indexExistente];
        const nuevaCantidad = itemExistente.cantidad + carta.cantidad;

        // Actualizar en Supabase
        const { error } = await supabase
          .from("coleccion_usuario")
          .update({ cantidad: nuevaCantidad, actualizado_en: new Date().toISOString() })
          .eq("id", itemExistente.id);

        if (!error) {
          const nuevaLista = [...coleccion];
          nuevaLista[indexExistente] = { ...itemExistente, cantidad: nuevaCantidad };
          setColeccion(nuevaLista);
        }
      } else {
        // Insertar nueva fila en Supabase
        const { data, error } = await supabase
          .from("coleccion_usuario")
          .insert([
            {
              user_id: user.id,
              nombre: carta.nombre,
              expansion: carta.expansion,
              codigo: carta.codigo,
              rareza: carta.rareza,
              condicion: carta.condicion,
              cantidad: carta.cantidad,
              imagen: carta.imagen,
              juego: carta.juego,
            },
          ])
          .select()
          .single();

        if (!error && data) {
          setColeccion((prev) => [data, ...prev]);
        } else if (error) {
          console.error("Error insertando en coleccion_usuario:", error);
          // Fallback en memoria si la tabla aún no se creó
          const cartaFallback = { ...carta, id: Date.now().toString(), user_id: user.id };
          const nuevaLista = [cartaFallback, ...coleccion];
          setColeccion(nuevaLista);
          supabase.auth.updateUser({ data: { coleccion: nuevaLista } }).catch(() => { });
        }
      }
    } catch (err) {
      console.error("Error al guardar carta:", err);
    } finally {
      setGuardando(false);
      setCartaSeleccionada(null);
      setFormCantidad(1);
      setMostrarModal(false);
    }
  }

  // Modificar cantidad (+ / -) directamente en Supabase
  async function cambiarCantidad(id, delta) {
    const item = coleccion.find((c) => c.id === id);
    if (!item) return;

    const nuevaCant = item.cantidad + delta;

    if (nuevaCant <= 0) {
      // Eliminar de Supabase
      setColeccion((prev) => prev.filter((c) => c.id !== id));
      await supabase.from("coleccion_usuario").delete().eq("id", id);
    } else {
      // Actualizar cantidad en Supabase
      setColeccion((prev) =>
        prev.map((c) => (c.id === id ? { ...c, cantidad: nuevaCant } : c))
      );
      await supabase
        .from("coleccion_usuario")
        .update({ cantidad: nuevaCant, actualizado_en: new Date().toISOString() })
        .eq("id", id);
    }
  }

  // Eliminar carta directamente en Supabase
  async function eliminarCarta(id) {
    setColeccion((prev) => prev.filter((c) => c.id !== id));
    await supabase.from("coleccion_usuario").delete().eq("id", id);
  }

  // Alternar colapsar expansión
  function toggleColapso(exp) {
    setExpansionesColapsadas((prev) => ({
      ...prev,
      [exp]: !prev[exp],
    }));
  }

  // Filtrado de cartas
  const cartasFiltradas = useMemo(() => {
    return coleccion.filter((carta) => {
      const coincideTexto =
        !busqueda ||
        carta.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        carta.codigo?.toLowerCase().includes(busqueda.toLowerCase()) ||
        carta.expansion?.toLowerCase().includes(busqueda.toLowerCase());

      const coincideExpansion =
        expansionFiltro === "todas" || carta.expansion === expansionFiltro;

      return coincideTexto && coincideExpansion;
    });
  }, [coleccion, busqueda, expansionFiltro]);

  // Agrupar por expansión
  const gruposPorExpansion = useMemo(() => {
    const grupos = {};
    for (const carta of cartasFiltradas) {
      const exp = carta.expansion || "Otras / Varias";
      if (!grupos[exp]) grupos[exp] = [];
      grupos[exp].push(carta);
    }
    return Object.keys(grupos)
      .sort((a, b) => a.localeCompare(b))
      .map((exp) => ({
        expansion: exp,
        cartas: grupos[exp],
        totalCartas: grupos[exp].reduce((acc, c) => acc + (Number(c.cantidad) || 1), 0),
      }));
  }, [cartasFiltradas]);

  // Expansiones presentes en la colección
  const expansionesEnColeccion = useMemo(() => {
    return [...new Set(coleccion.map((c) => c.expansion || "Otras / Varias"))].sort();
  }, [coleccion]);

  // Total de cartas físicas sumando copias
  const totalCartasFisicas = useMemo(() => {
    return coleccion.reduce((acc, c) => acc + (Number(c.cantidad) || 1), 0);
  }, [coleccion]);

  // La misma carta en su otra versión (normal o arte alternativo), si salió en la búsqueda.
  const otraVersion = useMemo(() => {
    if (juegoActivo !== "onepiece" || !cartaSeleccionada) return null;
    const esAlterna = esVersionEspecialOnePiece(cartaSeleccionada);
    const codigo = (cartaSeleccionada.codigo || "").split("_")[0];
    return resultadosApi.find(
      (c) =>
        (c.numero === cartaSeleccionada.codigo || (c.numero && codigo && c.numero.startsWith(codigo))) &&
        esVersionEspecialOnePiece(c) !== esAlterna
    );
  }, [juegoActivo, cartaSeleccionada, resultadosApi]);

  function abrirModal() {
    setMostrarModal(true);
    setCartaSeleccionada(null);
    setResultadosApi([]);
    setQueryApi("");
    setUltimaBusqueda("");
  }

  function cambiarJuego(id) {
    setJuegoActivo(id);
    setResultadosApi([]);
    setCartaSeleccionada(null);
    setUltimaBusqueda("");
  }

  let avisoResultados = "Escribe el nombre o el código de la carta y toca Buscar.";
  if (resultadosApi.length > 0) avisoResultados = "No hay cartas en esta versión. Toca “Todas” para ver las demás.";
  else if (ultimaBusqueda) avisoResultados = `No encontramos cartas con “${ultimaBusqueda}”.`;

  const campoCondicion = (
    <Campo etiqueta="Estado de la carta" como="select" value={formCondicion} onChange={(e) => setFormCondicion(e.target.value)}>
      {CONDICIONES.map((c) => <option key={c} value={c}>{c}</option>)}
    </Campo>
  );

  if (cargandoColeccion) return <Cargando texto="Cargando tu colección…" />;

  return (
    <>
      {coleccion.length === 0 ? (
        <Vacio Icono={Layers} titulo="Tu colección está vacía">
          <p>Busca tus cartas de One Piece, Pokémon o Magic y guárdalas aquí con su foto.</p>
          <Boton onClick={abrirModal}><Plus size={18} aria-hidden="true" />Agregar carta</Boton>
        </Vacio>
      ) : (
        <section className="cuenta-seccion">
          <header className="cuenta-cabeza coleccion-cabeza">
            <div>
              <h1>Colección</h1>
              <p className="cuenta-nota">
                {contar(totalCartasFisicas, "carta", "cartas")}, {contar(coleccion.length, "distinta", "distintas")}, {contar(expansionesEnColeccion.length, "expansión", "expansiones")}
              </p>
            </div>
            <Boton onClick={abrirModal}><Plus size={18} aria-hidden="true" />Agregar carta</Boton>
          </header>

          <div className="coleccion-barra">
            <input type="search" className="ui-control" aria-label="Buscar en tu colección" placeholder="Busca por nombre, código o expansión" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            <select className="ui-control" aria-label="Expansión" value={expansionFiltro} onChange={(e) => setExpansionFiltro(e.target.value)}>
              <option value="todas">Todas las expansiones</option>
              {expansionesEnColeccion.map((exp) => <option key={exp} value={exp}>{exp}</option>)}
            </select>
          </div>

          {gruposPorExpansion.length === 0 && (
            <div className="cuenta-panel cuenta-vacia">
              <p>No tienes cartas que coincidan con esa búsqueda.</p>
              <Boton variante="secundario" onClick={() => { setBusqueda(""); setExpansionFiltro("todas"); }}>Quitar filtros</Boton>
            </div>
          )}

          {gruposPorExpansion.map(({ expansion, cartas, totalCartas }) => {
            const abierta = !expansionesColapsadas[expansion];
            return (
              <section key={expansion} className="coleccion-grupo">
                <h2>
                  <button type="button" aria-expanded={abierta} onClick={() => toggleColapso(expansion)}>
                    {expansion}
                    <span className="cuenta-nota">{contar(totalCartas, "carta", "cartas")}</span>
                    <ChevronDown size={20} aria-hidden="true" />
                  </button>
                </h2>
                {abierta && (
                  <ul className="coleccion-cartas">
                    {cartas.map((carta) => (
                      <li key={carta.id}>
                        <span className="fila-foto">
                          {carta.imagen ? <img src={carta.imagen} alt="" loading="lazy" /> : "Sin imagen"}
                        </span>
                        <h3 className="fila-nombre">{carta.nombre}</h3>
                        <p className="cuenta-nota">{[carta.codigo, carta.rareza, siglas(carta.condicion)].filter(Boolean).join(", ")}</p>
                        <div>
                          <Cantidad valor={carta.cantidad} minimo={0} etiqueta={`Copias de ${carta.nombre}`} onCambiar={(delta) => cambiarCantidad(carta.id, delta)} />
                          <Boton variante="texto" icono aria-label={`Quitar de la colección: ${carta.nombre}`} title="Quitar" onClick={() => eliminarCarta(carta.id)}>
                            <Trash2 size={18} />
                          </Boton>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </section>
      )}

      {mostrarModal && (
        <Modal titulo="Agregar carta" className="ui-modal-grande" onCerrar={() => setMostrarModal(false)}>
          <Pestanas etiqueta="Juego" opciones={JUEGOS_TABS} activa={juegoActivo} onCambiar={cambiarJuego} />

          {juegoActivo === "manual" ? (
            <form onSubmit={agregarCartaManual} className="agregar-mano">
              <Campo etiqueta="Nombre" required value={manualNombre} onChange={(e) => setManualNombre(e.target.value)} />
              <div className="ui-dos">
                <Campo etiqueta="Expansión" list="expansiones-tienda" required value={manualExpansion} onChange={(e) => setManualExpansion(e.target.value)} />
                <Campo etiqueta="Código (opcional)" placeholder="OP01-024" value={manualCodigo} onChange={(e) => setManualCodigo(e.target.value)} />
              </div>
              <datalist id="expansiones-tienda">
                {expansionesDb.map((exp) => <option key={exp} value={exp} />)}
              </datalist>
              <div className="ui-dos">
                <Campo etiqueta="Rareza" value={manualRareza} onChange={(e) => setManualRareza(e.target.value)} />
                {campoCondicion}
              </div>
              <div className="ui-dos">
                <Campo etiqueta="Copias" type="number" min="1" max="99" value={formCantidad} onChange={(e) => setFormCantidad(e.target.value)} />
                <Campo etiqueta="Enlace de la foto (opcional)" type="url" placeholder="https://" value={manualImagen} onChange={(e) => setManualImagen(e.target.value)} />
              </div>
              <Boton type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Agregar a mi colección"}</Boton>
            </form>
          ) : (
            <>
              <form onSubmit={ejecutarBusquedaApi} className="agregar-buscar">
                <input data-foco type="search" className="ui-control" aria-label="Nombre o código de la carta" placeholder={EJEMPLOS[juegoActivo]} value={queryApi} onChange={(e) => setQueryApi(e.target.value)} />
                <Boton type="submit" disabled={buscandoApi || !queryApi.trim()}>Buscar</Boton>
              </form>
              {juegoActivo === "onepiece" && <Segmento etiqueta="Versión de la carta" opciones={VERSIONES} activa={filtroRarezaApi} onCambiar={setFiltroRarezaApi} />}

              <div className={cartaSeleccionada ? "agregar-columnas" : undefined}>
                <ResultadosCartas
                  cartas={resultadosApiFiltrados}
                  buscando={buscandoApi}
                  aviso={avisoResultados}
                  esElegida={(c) => cartaSeleccionada?.codigo === (c.numero || c.id) && cartaSeleccionada?.nombre === c.nombre}
                  esAlternativa={juegoActivo === "onepiece" ? esVersionEspecialOnePiece : undefined}
                  onElegir={seleccionarCartaApi}
                />
                <div ref={previewRef}>
                  {cartaSeleccionada && (
                    <div className="agregar-elegida">
                      {cartaSeleccionada.imagen && <img src={cartaSeleccionada.imagen} alt="" />}
                      <h3>{cartaSeleccionada.nombre}</h3>
                      <p className="cuenta-nota">{[cartaSeleccionada.expansion, cartaSeleccionada.codigo, cartaSeleccionada.rareza].filter(Boolean).join(", ")}</p>
                      {otraVersion && (
                        <Boton variante="secundario" ancho onClick={() => seleccionarCartaApi(otraVersion)}>
                          {esVersionEspecialOnePiece(cartaSeleccionada) ? "Cambiar a la versión normal" : "Cambiar al arte alternativo"}
                        </Boton>
                      )}
                      {campoCondicion}
                      <div className="agregar-copias">
                        <span className="ui-campo-etiqueta">Copias</span>
                        <Cantidad valor={Number(formCantidad) || 1} etiqueta="Copias" onCambiar={(delta) => setFormCantidad((n) => Math.max(1, (Number(n) || 1) + delta))} />
                      </div>
                      <Boton ancho disabled={guardando} onClick={agregarCartaDesdeApi}>{guardando ? "Guardando…" : "Agregar a mi colección"}</Boton>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
