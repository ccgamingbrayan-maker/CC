import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { Grid2X2, LayoutGrid, Maximize2, Search } from "lucide-react";
import { buscarCartaScryfall, buscarPrintsDesdeUri } from "../lib/scryfall.js";
import { buscarPrintsRiftbound } from "../lib/riftbound.js";
import {
  buscarPrintsOnePiece,
  buscarDecksFiltered,
  buscarDonFiltered,
  buscarPromosFiltered,
  buscarPorCodigoBandai,
} from "../lib/onepiece.js";
import { buscarPrintsPokemon } from "../lib/pokemon.js";
import { supabase } from "../lib/supabase.js";
import { guardarFotoCarta } from "../lib/fotosCartas.js";
import {
  listarJuegos,
  listarExpansiones,
  crearJuego,
  asegurarExpansion,
} from "../lib/catalogos.js";
import CarouselStore from "../components/CarouselStore.jsx";
import Cargando from "../components/Cargando.jsx";
import Elegido from "../components/inventario/Elegido.jsx";
import Rejilla from "../components/inventario/Rejilla.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";
import Pestanas from "../components/ui/Pestanas.jsx";
import Segmento from "../components/ui/Segmento.jsx";
import AgregarAccesorio from "./AgregarAccesorio.jsx";
import "../estilos/fila.css";
import "../estilos/perfil.css";
import "../estilos/coleccion.css";
import "../estilos/admin.css";
import "../estilos/inventario.css";

const FUENTES_JUEGOS = [
  { id: "onepiece", label: "One Piece", placeholder: "Luffy, Zoro, Nami, OP05-060, ST01" },
  { id: "pokemon", label: "Pokémon", placeholder: "Charizard, Pikachu, Mewtwo, 151" },
  { id: "scryfall", label: "Magic", placeholder: "Black Lotus, Sol Ring, Lightning Bolt" },
  { id: "riftbound", label: "Riftbound", placeholder: "Ahri, Yasuo, Jinx, Master Yi, Origins" },
];

export default function AgregarCarta() {
  const [searchParams] = useSearchParams();
  const pestana = searchParams.get("tab") === "accesorios" ? "accesorios" : "cartas";

  const [fuenteActiva, setFuenteActiva] = useState("onepiece");
  const [nombre, setNombre] = useState("");
  const [datosApi, setDatosApi] = useState(null);
  const [prints, setPrints] = useState([]);
  const [seleccionada, setSeleccionada] = useState(null);
  const [fuente, setFuente] = useState(null);
  const [precioReferencia, setPrecioReferencia] = useState(null);
  const [juegoId, setJuegoId] = useState(1);
  const [userSelectedJuego, setUserSelectedJuego] = useState(false);
  const [precio, setPrecio] = useState("");
  const [stock, setStock] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [mensajeTipo, setMensajeTipo] = useState("info"); // "info" | "success" | "error"
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const isCarrusel = Number(juegoId) === 6;
  const panel = useRef(null);

  // Filtros y vista para la galería de cartas
  const [filtroPrints, setFiltroPrints] = useState("");
  const [filtroRareza, setFiltroRareza] = useState("normal"); // "normal" | "aa" | "todas"
  const [ordenPrints, setOrdenPrints] = useState("default");
  const [densidad, setDensidad] = useState("compacto"); // "compacto" | "medio" | "grande"

  // Catálogos dinámicos (juegos y expansiones desde Supabase)
  const [juegosLista, setJuegosLista] = useState([]);
  const [expansiones, setExpansiones] = useState([]);
  const [expansionSel, setExpansionSel] = useState("");
  const [expansionNueva, setExpansionNueva] = useState("");
  const [expansionTouched, setExpansionTouched] = useState(false);
  const [condicion, setCondicion] = useState("Near Mint");
  const [nuevoJuegoNombre, setNuevoJuegoNombre] = useState("");
  const [nuevoJuegoImagen, setNuevoJuegoImagen] = useState("");

  useEffect(() => {
    listarJuegos().then(setJuegosLista);
  }, []);

  // Expansiones del juego elegido
  useEffect(() => {
    if (isCarrusel || String(juegoId) === "__nuevo") {
      setExpansiones([]);
      return;
    }
    listarExpansiones(juegoId).then(setExpansiones);
  }, [juegoId, isCarrusel]);

  // Si la API trae la expansión (set), preseleccionarla automáticamente
  useEffect(() => {
    if (!datosApi?.set || expansionTouched) return;
    const setApi = String(datosApi.set).trim();
    if (!setApi) return;
    const match = expansiones.find(
      (e) => e.nombre.toLowerCase() === setApi.toLowerCase()
    );
    if (match) {
      setExpansionSel(match.nombre);
      setExpansionNueva("");
    } else {
      setExpansionSel("__nueva");
      setExpansionNueva(setApi);
    }
  }, [datosApi, expansiones, expansionTouched]);

  function getCardTag(p) {
    const n = (p.nombre || "").toLowerCase();
    const s = (p.source || "").toLowerCase();
    if (n.includes("parallel")) return "Parallel";
    if (n.includes("alt art") || n.includes("alternate")) return "Alt Art";
    if (n.includes("sp card") || n.includes("(sp)")) return "SP";
    if (n.includes("manga")) return "Manga";
    if (s === "onepiece-promo" || n.includes("promo")) return "Promo";
    if (s === "onepiece-deck") return "Deck";
    if (s === "onepiece-don" || n.includes("don!!") || n.includes("don!")) return "DON!!";
    return null;
  }

  function seleccionarVersion(p) {
    const info = {
      nombre: p.nombre,
      imagen: p.imagen,
      set: p.set,
      numero: p.numero,
      precios: p.precios,
    };
    setDatosApi(info);
    setSeleccionada(p);
    if (p.source) {
      setFuente(p.source);
      setUserSelectedJuego(false);
      const mapped = p.source.startsWith("onepiece")
        ? 1
        : p.source === "riftbound"
          ? 2
          : p.source === "pokemon"
            ? 3
            : p.source === "scryfall"
              ? 4
              : juegoId;
      if (mapped) setJuegoId(mapped);
    }
    const usdRef = p.precios?.usd ?? null;
    setPrecioReferencia(usdRef);
    if (usdRef && (!precio || precio === "")) {
      const tasa = 3500;
      const sugerido = Math.round(Number(usdRef) * tasa);
      setPrecio(String(sugerido));
    }
    setMensaje("");
  }

  const [busquedaRealizada, setBusquedaRealizada] = useState("");

  // Búsqueda modular unificada según la fuente elegida
    async function ejecutarBusqueda(targetFuente = fuenteActiva, queryOverride = null) {
      const query = (queryOverride !== null ? queryOverride : nombre).trim();
      if (!query) return;
      if (queryOverride !== null) setNombre(query);

      setBuscando(true);
      setMensaje("");
      setBusquedaRealizada(query);
      setFiltroPrints("");
      setDatosApi(null);
      setSeleccionada(null);

      // Timeout de seguridad máximo de 8 segundos para evitar bloqueos infinitos de APIs externas
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("TIMEOUT_BUSQUEDA")), 8000)
      );

      try {
        await Promise.race([
          (async () => {
            if (targetFuente === "onepiece") {
            // Si el query parece un código Bandai (ej: OP05-088), buscar directamente por código también
            const esCodigo = /^(OP\d{2}|ST\d{2}|EB\d{2}|PRB\d{2}|P)-\d+/i.test(query);

              const [printsMain, decks, dons, promos, porCodigo] = await Promise.all([
                buscarPrintsOnePiece(query).catch(() => []),
                buscarDecksFiltered(query).catch(() => []),
                buscarDonFiltered(query).catch(() => []),
                buscarPromosFiltered(query).catch(() => []),
                esCodigo ? buscarPorCodigoBandai(query).catch(() => []) : Promise.resolve([]),
              ]);

              const merged = [
                ...(porCodigo || []).map((p) => ({ ...p, source: "onepiece" })),
                ...(printsMain || []).map((p) => ({ ...p, source: "onepiece" })),
                ...(decks || []).map((p) => ({ ...p, source: "onepiece-deck" })),
                ...(dons || []).map((p) => ({ ...p, source: "onepiece-don" })),
                ...(promos || []).map((p) => ({ ...p, source: "onepiece-promo" })),
              ];

              if (!merged || merged.length === 0) {
                setPrints([]);
                setMensaje(`No se encontraron cartas en One Piece para "${query}".`);
                setMensajeTipo("error");
              } else {
                const seen = new Set();
                const dedup = [];
                for (const p of merged) {
                  const key = p.id ?? p.nombre ?? p.imagen ?? JSON.stringify(p);
                  if (!seen.has(key)) {
                    seen.add(key);
                    dedup.push(p);
                  }
                }
                setPrints(dedup);
                seleccionarVersion(dedup[0]);
                setJuegoId(1);
                setFuente("onepiece");
              }
            } else if (targetFuente === "pokemon") {
              const versiones = await buscarPrintsPokemon(query);
              if (!versiones || versiones.length === 0) {
                setPrints([]);
                setMensaje(`No se encontraron cartas en Pokémon para "${query}".`);
                setMensajeTipo("error");
              } else {
                const mapped = versiones.map((v) => ({ ...v, source: "pokemon" }));
                setPrints(mapped);
                seleccionarVersion(mapped[0]);
                setJuegoId(3);
                setFuente("pokemon");
              }
            } else if (targetFuente === "scryfall") {
              const carta = await buscarCartaScryfall(query);
              if (!carta) {
                setPrints([]);
                setMensaje(`No se encontró carta en Magic (Scryfall) para "${query}".`);
                setMensajeTipo("error");
              } else {
                setJuegoId(4);
                setFuente("scryfall");
                if (carta.printsSearchUri) {
                  const versiones = await buscarPrintsDesdeUri(carta.printsSearchUri).catch(() => []);
                  const mapped = (versiones || []).map((v) => ({ ...v, source: "scryfall" }));
                  setPrints(mapped.length > 0 ? mapped : [carta]);
                  seleccionarVersion(mapped[0] || carta);
                } else {
                  setPrints([carta]);
                  seleccionarVersion(carta);
                }
              }
            } else if (targetFuente === "riftbound") {
              const versiones = await buscarPrintsRiftbound(query);
              if (!versiones || versiones.length === 0) {
                setPrints([]);
                setMensaje(`No se encontraron cartas en Riftbound para "${query}".`);
                setMensajeTipo("error");
              } else {
                const mapped = versiones.map((v) => ({ ...v, source: "riftbound" }));
                setPrints(mapped);
                seleccionarVersion(mapped[0]);
                setJuegoId(2);
                setFuente("riftbound");
              }
            }
          })(),
          timeoutPromise,
        ]);
      } catch (err) {
        console.error("Error en búsqueda:", err);
        setPrints([]);
        if (err.message === "TIMEOUT_BUSQUEDA") {
          setMensaje(`El servidor externo de ${fuenteConfig.label} no respondió a tiempo. Prueba con otro término o franquicia.`);
        } else {
          setMensaje("Ocurrió un error al consultar la API externa. Intenta con otro término o juego.");
        }
        setMensajeTipo("error");
      } finally {
        setBuscando(false);
      }
    }

    // Cambio de fuente con búsqueda instantánea si ya hay texto
    function cambiarFuente(nuevaFuente) {
      setFuenteActiva(nuevaFuente);
      if (nombre.trim().length >= 2) {
        ejecutarBusqueda(nuevaFuente);
      }
    }

    async function guardar() {
      if (!datosApi) {
        setMensaje("Selecciona una carta antes de guardar.");
        setMensajeTipo("error");
        return;
      }

      if (!isCarrusel && (!precio || !stock)) {
        setMensaje("Completa precio y stock antes de guardar.");
        setMensajeTipo("error");
        return;
      }

      setGuardando(true);
      setMensaje("");

      function mapFuenteToJuego(f) {
        if (!f) return null;
        const ff = String(f).toLowerCase();
        if (ff.startsWith("onepiece")) return 1;
        if (ff === "riftbound") return 2;
        if (ff === "pokemon") return 3;
        if (ff === "scryfall" || ff === "magic" || ff === "mtg") return 4;
        if (ff === "preventas" || ff === "preventa") return 5;
        return null;
      }

      let juegoToSave;
      if (String(juegoId) === "__nuevo") {
        if (!nuevoJuegoNombre.trim()) {
          setMensaje("Escribe el nombre del nuevo juego.");
          setMensajeTipo("error");
          setGuardando(false);
          return;
        }
        try {
          const creado = await crearJuego(nuevoJuegoNombre, nuevoJuegoImagen.trim() || null);
          juegoToSave = creado.id;
          setJuegosLista((prev) => [...prev, creado].sort((a, b) => a.id - b.id));
        } catch (e) {
          setMensaje("Error al crear el juego: " + e.message);
          setMensajeTipo("error");
          setGuardando(false);
          return;
        }
      } else {
        juegoToSave = userSelectedJuego
          ? (isCarrusel ? 6 : Number(juegoId))
          : (mapFuenteToJuego(fuente) ?? Number(juegoId));
      }

      // Expansión: la elegida de la lista o una nueva creada automáticamente
      let expansionFinal = null;
      if (!isCarrusel) {
        const nombreExp = expansionSel === "__nueva" ? expansionNueva : expansionSel;
        if (nombreExp?.trim()) {
          expansionFinal = await asegurarExpansion(juegoToSave, nombreExp);
        }
      }

      const imagen = await guardarFotoCarta(supabase, datosApi.imagen);
      const { error } = await supabase.from("cartas").insert({
        juego_id: Number(juegoToSave),
        nombre: datosApi.nombre,
        imagen,
        precio: isCarrusel ? null : precio ? Number(precio) : null,
        stock: isCarrusel ? null : stock ? Number(stock) : null,
        expansion: isCarrusel ? null : expansionFinal,
        condicion: isCarrusel ? null : condicion,
      });
      setGuardando(false);

      if (error) {
        setMensaje("Error al guardar: " + error.message);
        setMensajeTipo("error");
      } else {
        setMensaje(`“${datosApi.nombre}” ya está en la tienda.`);
        setMensajeTipo("success");

        setNombre("");
        setDatosApi(null);
        setSeleccionada(null);
        setPrecio("");
        setStock("");
        setFuente(null);
        setUserSelectedJuego(false);
        setExpansionSel("");
        setExpansionNueva("");
        setExpansionTouched(false);
        setCondicion("Near Mint");
        setNuevoJuegoNombre("");
        setNuevoJuegoImagen("");
        if (expansionFinal) listarExpansiones(juegoToSave).then(setExpansiones);
      }
    }

    function descartarSeleccion() {
      setDatosApi(null);
      setSeleccionada(null);
      setPrecio("");
      setStock("");
      setPrecioReferencia(null);
      setMensaje("");
    }

    // Helper para saber si un print es versión alternativa / alta rareza
    function esPrintAA(p) {
      const n = (p.nombre || "").toLowerCase();
      const img = (p.imagen || "").toLowerCase();
      const id = (p.id || "").toLowerCase();
      return (
        n.includes("parallel") ||
        n.includes("alternate") ||
        n.includes("alt art") ||
        n.includes("manga") ||
        n.includes("(sp)") ||
        img.includes("_p") ||
        id.includes("_p")
      );
    }

    // Filtrado y ordenamiento de las versiones disponibles
    const printsFiltrados = prints
      .filter((p) => {
        if (fuente?.startsWith("onepiece")) {
          const esAA = esPrintAA(p);
          if (filtroRareza === "normal" && esAA) return false;
          if (filtroRareza === "aa" && !esAA) return false;
        }
        if (!filtroPrints.trim()) return true;
        const q = filtroPrints.toLowerCase().trim();
        const n = (p.nombre || "").toLowerCase();
        const s = (p.set || "").toLowerCase();
        const num = (p.numero || "").toLowerCase();
        return n.includes(q) || s.includes(q) || num.includes(q);
      })
      .sort((a, b) => {
        if (ordenPrints === "default" && fuente?.startsWith("onepiece")) {
          const aaA = esPrintAA(a);
          const aaB = esPrintAA(b);
          if (aaA !== aaB) return aaA ? 1 : -1;
        }
        if (ordenPrints === "precio-asc") {
          const pa = a.precios?.usd != null ? a.precios.usd : 999999;
          const pb = b.precios?.usd != null ? b.precios.usd : 999999;
          return pa - pb;
        }
        if (ordenPrints === "precio-desc") {
          const pa = a.precios?.usd != null ? a.precios.usd : -1;
          const pb = b.precios?.usd != null ? b.precios.usd : -1;
          return pb - pa;
        }
        if (ordenPrints === "nombre") {
          return (a.nombre || "").localeCompare(b.nombre || "");
        }
        if (ordenPrints === "set") {
          return (a.set || "").localeCompare(b.set || "");
        }
        return 0;
      });

    const fuenteConfig = FUENTES_JUEGOS.find((f) => f.id === fuenteActiva) || FUENTES_JUEGOS[0];

    const sinResultados = !buscando && prints.length === 0 && Boolean(busquedaRealizada);

    function esLaElegida(p) {
      if (!seleccionada) return false;
      if (seleccionada === p) return true;
      if (seleccionada.id != null && p.id != null) return String(seleccionada.id) === String(p.id);
      return (
        seleccionada.nombre === p.nombre &&
        seleccionada.set === p.set &&
        String(seleccionada.numero || "") === String(p.numero || "")
      );
    }

    function escribirBusqueda(texto) {
      setNombre(texto);
      if (texto) return;
      setBusquedaRealizada("");
      setPrints([]);
      setMensaje("");
    }

    if (pestana === "accesorios") return <AgregarAccesorio />;

    return (
      <section className="admin">
        <h1>Agregar cartas</h1>
        <div className="inventario-buscar">
          <Pestanas
            etiqueta="Juego"
            activa={fuenteActiva}
            onCambiar={(id) => !buscando && cambiarFuente(id)}
            opciones={FUENTES_JUEGOS.map((f) => ({ id: f.id, texto: f.label }))}
          />
          <form className="agregar-buscar" onSubmit={(e) => { e.preventDefault(); if (!buscando) ejecutarBusqueda(); }}>
            <input
              type="search"
              className="ui-control"
              aria-label={`Buscar cartas de ${fuenteConfig.label}`}
              placeholder={fuenteConfig.placeholder}
              value={nombre}
              onChange={(e) => escribirBusqueda(e.target.value)}
              autoFocus
            />
            <Boton type="submit" disabled={buscando || !nombre.trim()}>{buscando ? "Buscando…" : "Buscar"}</Boton>
          </form>
        </div>

        {mensaje && !sinResultados && (
          <p className={`admin-aviso ${mensajeTipo === "success" ? "ui-mensaje-ok" : "ui-mensaje-mal"}`} role={mensajeTipo === "success" ? "status" : "alert"}>{mensaje}</p>
        )}

        {buscando ? (
          <Cargando texto={`Buscando cartas de ${fuenteConfig.label}…`} />
        ) : sinResultados ? (
          <div className="admin-vacio" role="status">
            <Search size={40} aria-hidden="true" />
            <h2>{mensaje || `No hay resultados para “${busquedaRealizada}”`}</h2>
            <p>Busca “{busquedaRealizada}” en otro juego:</p>
            <div className="inventario-otros">
              {FUENTES_JUEGOS.filter((f) => f.id !== fuenteActiva).map((f) => (
                <Boton key={f.id} variante="secundario" onClick={() => { setFuenteActiva(f.id); ejecutarBusqueda(f.id); }}>{f.label}</Boton>
              ))}
            </div>
          </div>
        ) : prints.length > 0 && (
          <div className="inventario">
            <div>
              <div className="inventario-barra">
                {fuente?.startsWith("onepiece") && (
                  <Segmento
                    etiqueta="Arte"
                    activa={filtroRareza}
                    onCambiar={setFiltroRareza}
                    opciones={[{ id: "normal", texto: "Normal" }, { id: "aa", texto: "Arte alternativo" }, { id: "todas", texto: "Todas" }]}
                  />
                )}
                <input type="search" className="ui-control" aria-label="Filtrar por set o código" placeholder="Filtra por set o código" value={filtroPrints} onChange={(e) => setFiltroPrints(e.target.value)} />
                <select className="ui-control" aria-label="Orden" value={ordenPrints} onChange={(e) => setOrdenPrints(e.target.value)}>
                  <option value="default">Orden normal</option>
                  <option value="precio-asc">Precio: menor a mayor</option>
                  <option value="precio-desc">Precio: mayor a menor</option>
                  <option value="nombre">Nombre</option>
                  <option value="set">Expansión</option>
                </select>
                <Segmento
                  etiqueta="Tamaño de las cartas"
                  activa={densidad}
                  onCambiar={setDensidad}
                  opciones={[
                    { id: "compacto", texto: <Grid2X2 size={18} />, nombre: "Pequeñas" },
                    { id: "medio", texto: <LayoutGrid size={18} />, nombre: "Medianas" },
                    { id: "grande", texto: <Maximize2 size={18} />, nombre: "Grandes" },
                  ]}
                />
              </div>
              <p className="cuenta-nota">{printsFiltrados.length} {printsFiltrados.length === 1 ? "versión" : "versiones"}</p>
              {printsFiltrados.length === 0 ? (
                <div className="hallazgos-vacio">
                  <p>Ninguna versión coincide con el filtro.</p>
                  <Boton variante="secundario" onClick={() => { setFiltroPrints(""); setFiltroRareza("todas"); }}>Ver todas</Boton>
                </div>
              ) : (
                <Rejilla
                  tamano={densidad}
                  onElegir={(i) => {
                    seleccionarVersion(printsFiltrados[i]);
                    // En celular el formulario va arriba de la lista.
                    if (window.innerWidth <= 960) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth" }));
                  }}
                  productos={printsFiltrados.map((p, i) => ({
                    clave: p.id ? `${p.id}-${i}` : i,
                    imagen: p.imagen,
                    alternativa: p.numero && fuente?.startsWith("onepiece") ? `https://www.optcgapi.com/media/static/Card_Images/${p.numero}.jpg` : null,
                    nombre: p.nombre,
                    notas: [p.set || "Sin expansión", [p.numero, getCardTag(p)].filter(Boolean).join(", ")],
                    usd: p.precios?.usd,
                    elegido: esLaElegida(p),
                  }))}
                />
              )}
            </div>

            <aside className="inventario-panel" ref={panel}>
              {!datosApi ? (
                <p className="cuenta-nota">Elige una versión para ponerle precio y publicarla.</p>
              ) : (
                <>
                  <Elegido
                    imagen={datosApi.imagen}
                    nombre={datosApi.nombre}
                    nota={[datosApi.set || "Sin expansión", datosApi.numero].filter(Boolean).join(", ")}
                    usd={precioReferencia}
                    onUsarPrecio={setPrecio}
                    onDescartar={descartarSeleccion}
                  />
                  <Campo
                    etiqueta="Se publica en"
                    como="select"
                    value={juegoId}
                    onChange={(e) => {
                      setUserSelectedJuego(true);
                      setJuegoId(e.target.value);
                      setExpansionSel("");
                      setExpansionNueva("");
                      setExpansionTouched(false);
                    }}
                  >
                    {juegosLista.map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
                    <option value={6}>Carrusel destacado</option>
                    <option value="__nuevo">Crear un juego nuevo…</option>
                  </Campo>
                  {String(juegoId) === "__nuevo" && (
                    <>
                      <Campo etiqueta="Nombre del juego" placeholder="Digimon" value={nuevoJuegoNombre} onChange={(e) => setNuevoJuegoNombre(e.target.value)} />
                      <Campo etiqueta="Enlace de la imagen (opcional)" value={nuevoJuegoImagen} onChange={(e) => setNuevoJuegoImagen(e.target.value)} />
                    </>
                  )}
                  {isCarrusel ? (
                    <CarouselStore
                      imageWidth={180}
                      onPick={(c) => {
                        setDatosApi({ nombre: c.nombre, imagen: c.imagen, set: c.set });
                        setFuente("carrusel");
                        setUserSelectedJuego(true);
                      }}
                    />
                  ) : (
                    <>
                      <Campo
                        etiqueta="Expansión"
                        como="select"
                        value={expansionSel}
                        onChange={(e) => { setExpansionSel(e.target.value); setExpansionTouched(true); }}
                      >
                        <option value="">Sin expansión</option>
                        {expansiones.map((x) => <option key={x.id} value={x.nombre}>{x.nombre}</option>)}
                        <option value="__nueva">Crear una expansión nueva…</option>
                      </Campo>
                      {expansionSel === "__nueva" && (
                        <Campo
                          etiqueta="Nombre de la expansión"
                          value={expansionNueva}
                          onChange={(e) => { setExpansionNueva(e.target.value); setExpansionTouched(true); }}
                        />
                      )}
                      <Campo etiqueta="Estado de la carta" como="select" value={condicion} onChange={(e) => setCondicion(e.target.value)}>
                        <option>Near Mint</option>
                        <option>Lightly Played</option>
                        <option>Moderately Played</option>
                        <option>Heavily Played</option>
                        <option>Damaged</option>
                      </Campo>
                      <div className="ui-dos">
                        <Campo etiqueta="Precio (COP)" type="number" value={precio} onChange={(e) => setPrecio(e.target.value)} />
                        <Campo etiqueta="Stock" type="number" value={stock} onChange={(e) => setStock(e.target.value)} />
                      </div>
                    </>
                  )}
                  <Boton ancho onClick={guardar} disabled={guardando}>{guardando ? "Publicando…" : "Publicar en la tienda"}</Boton>
                </>
              )}
            </aside>
          </div>
        )}
      </section>
    );
  }
