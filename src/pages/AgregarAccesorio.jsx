import { useState, useEffect, useRef } from "react";
import { Boxes } from "lucide-react";
import {
  CATEGORIAS_ACCESORIOS,
  listarGrupos,
  listarProductos,
} from "../lib/tcgcsv.js";
import { guardarConteo } from "../lib/inventarioNube.js";
import { supabase } from "../lib/supabase.js";
import Cargando from "../components/Cargando.jsx";
import Elegido from "../components/inventario/Elegido.jsx";
import Rejilla from "../components/inventario/Rejilla.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";
import Pestanas from "../components/ui/Pestanas.jsx";
import "../estilos/fila.css";
import "../estilos/perfil.css";
import "../estilos/coleccion.css";
import "../estilos/admin.css";
import "../estilos/inventario.css";

// Publica el accesorio y lo deja contado en el inventario, con su costo privado.
// Devuelve { error } si no se publicó, o { aviso } si solo faltó el costo.
async function publicar(fila, costo) {
  const { data, error } = await supabase.from("accesorios").insert(fila).select("id").single();
  if (error) return { error };
  try {
    await guardarConteo({ tipo: "accesorio", id: data.id, cantidadVista: fila.stock, precio: fila.precio }, { cantidad: fila.stock, precio: fila.precio, costo: costo ? Number(costo) : null });
    return {};
  } catch {
    return { aviso: true };
  }
}

const textoListo = (nombre, aviso) => (aviso
  ? `“${nombre}” ya está en la tienda, pero no se guardó su costo. Ponlo desde Inventario.`
  : `“${nombre}” ya está en la tienda.`);

const ESTADO_VACIO_MANUAL = {
  nombre: "",
  precio: "",
  color: "",
  imagen: "",
  stock: "",
  estado: "activo",
  descripcion: "",
  costo: "",
};

// Se abre desde Inventario. volver: el botón para regresar.
export default function AgregarAccesorio({ volver }) {
  const [modo, setModo] = useState("catalogo"); // "catalogo" | "manual"

  // --- Estado del flujo por catálogo (TCGCSV) ---
  const [categoriaId, setCategoriaId] = useState(31); // 31 = Sleeves por defecto
  const [grupos, setGrupos] = useState([]);
  const [grupoId, setGrupoId] = useState("");
  const [productos, setProductos] = useState([]);
  const [filtroProducto, setFiltroProducto] = useState("");
  const [seleccionado, setSeleccionado] = useState(null);
  const [precioReferencia, setPrecioReferencia] = useState(null);
  const [precio, setPrecio] = useState("");
  const [stock, setStock] = useState("");
  const [costo, setCosto] = useState("");
  const [estado, setEstado] = useState("activo");
  const [cargandoGrupos, setCargandoGrupos] = useState(false);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [guardando, setGuardando] = useState(false);

  // --- Estado del formulario manual ---
  const [manual, setManual] = useState(ESTADO_VACIO_MANUAL);
  const [guardandoManual, setGuardandoManual] = useState(false);

  const panel = useRef(null);
  const [mensaje, setMensaje] = useState("");
  const [mensajeTipo, setMensajeTipo] = useState("info");

  function setManualCampo(campo, valor) {
    setManual((prev) => ({ ...prev, [campo]: valor }));
  }

  // 1) Cargar automáticamente las marcas (grupos) cada vez que cambia la categoría
  useEffect(() => {
    let cancelado = false;
    async function fetchGrupos() {
      setCargandoGrupos(true);
      setMensaje("");
      setGrupos([]);
      setGrupoId("");
      setProductos([]);
      setSeleccionado(null);
      try {
        const lista = await listarGrupos(categoriaId);
        if (!cancelado) {
          setGrupos(lista || []);
          if ((lista || []).length === 0) {
            setMensaje("No se encontraron marcas registradas en esta categoría.");
            setMensajeTipo("info");
          }
        }
      } catch (e) {
        console.error(e);
        if (!cancelado) {
          setMensaje("Error al conectar con el catálogo de accesorios (TCGCSV).");
          setMensajeTipo("error");
        }
      } finally {
        if (!cancelado) setCargandoGrupos(false);
      }
    }
    fetchGrupos();
    return () => {
      cancelado = true;
    };
  }, [categoriaId]);

  // 2) Cargar los productos cuando el usuario escoge una marca o grupo
  async function cargarProductosDeGrupo(idGrupo) {
    setGrupoId(idGrupo);
    setProductos([]);
    setSeleccionado(null);
    setFiltroProducto("");
    if (!idGrupo) return;

    setCargandoProductos(true);
    setMensaje("");
    try {
      const lista = await listarProductos(categoriaId, idGrupo);
      setProductos(lista || []);
      if ((lista || []).length === 0) {
        setMensaje("Esta marca no reporta productos activos en el catálogo.");
        setMensajeTipo("info");
      }
    } catch (e) {
      console.error(e);
      setMensaje("Error al consultar los productos de esta marca.");
      setMensajeTipo("error");
    } finally {
      setCargandoProductos(false);
    }
  }

  // 3) Seleccionar un producto del catálogo
  function elegirProducto(p) {
    setSeleccionado(p);
    const usd = p.precios?.usd ?? null;
    setPrecioReferencia(usd);
    if (usd) {
      setPrecio(String(Math.round(Number(usd) * 3500)));
    } else {
      setPrecio("");
    }
    if (!stock) setStock("5");
  }

  // 4a) Guardar producto de catálogo en Supabase
  async function guardar() {
    if (!seleccionado) {
      setMensaje("Selecciona un accesorio de la lista antes de guardar.");
      setMensajeTipo("error");
      return;
    }
    if (!precio || Number(precio) <= 0) {
      setMensaje("Ingresa un precio válido en COP.");
      setMensajeTipo("error");
      return;
    }
    if (!stock || Number(stock) < 0) {
      setMensaje("Ingresa una cantidad de stock válida.");
      setMensajeTipo("error");
      return;
    }

    setGuardando(true);
    const { error, aviso } = await publicar({
      nombre: seleccionado.nombre,
      precio: Number(precio),
      color: seleccionado.color || null,
      imagen: seleccionado.imagen || null,
      stock: Number(stock),
      estado,
      fabricante: seleccionado.fabricante || null,
      sku: seleccionado.sku || null,
      descripcion: seleccionado.descripcion || null,
      url: seleccionado.url || null,
    }, costo);
    setGuardando(false);

    if (error) {
      setMensaje("Error al guardar en base de datos: " + error.message);
      setMensajeTipo("error");
    } else {
      setMensaje(textoListo(seleccionado.nombre, aviso));
      setMensajeTipo(aviso ? "error" : "success");
      setCosto("");
      setSeleccionado(null);
      setPrecio("");
      setStock("");
      setEstado("activo");
      setPrecioReferencia(null);
    }
  }

  // 4b) Guardar accesorio manual
  async function guardarManual() {
    if (!manual.nombre.trim()) {
      setMensaje("El nombre del accesorio es obligatorio.");
      setMensajeTipo("error");
      return;
    }
    if (!manual.precio || Number(manual.precio) <= 0) {
      setMensaje("Ingresa un precio válido en COP.");
      setMensajeTipo("error");
      return;
    }
    if (!manual.stock || Number(manual.stock) < 0) {
      setMensaje("Ingresa una cantidad de stock válida.");
      setMensajeTipo("error");
      return;
    }

    setGuardandoManual(true);
    const { error, aviso } = await publicar({
      nombre: manual.nombre.trim(),
      precio: Number(manual.precio),
      color: manual.color.trim() || null,
      imagen: manual.imagen.trim() || null,
      stock: Number(manual.stock),
      estado: manual.estado,
      descripcion: manual.descripcion.trim() || null,
    }, manual.costo);
    setGuardandoManual(false);

    if (error) {
      setMensaje("Error al guardar: " + error.message);
      setMensajeTipo("error");
    } else {
      setMensaje(textoListo(manual.nombre, aviso));
      setMensajeTipo(aviso ? "error" : "success");
      setManual(ESTADO_VACIO_MANUAL);
    }
  }

  // Filtrado reactivo de productos de la marca
  const productosFiltrados = productos.filter((p) => {
    if (!filtroProducto.trim()) return true;
    const q = filtroProducto.toLowerCase();
    return (
      (p.nombre && p.nombre.toLowerCase().includes(q)) ||
      (p.color && p.color.toLowerCase().includes(q)) ||
      (p.fabricante && p.fabricante.toLowerCase().includes(q))
    );
  });

  const deManual = (campo) => ({ value: manual[campo], onChange: (e) => setManualCampo(campo, e.target.value) });
  const estados = (
    <>
      <option value="activo">Activo, se ve en la tienda</option>
      <option value="inactivo">Inactivo, oculto</option>
      <option value="agotado">Agotado</option>
    </>
  );

  return (
    <section className="admin">
      {volver}
      <h1>Agregar accesorios</h1>
      <div className="inventario-buscar">
        <Pestanas
          etiqueta="Cómo agregarlo"
          activa={modo}
          onCambiar={(id) => { setModo(id); setMensaje(""); }}
          opciones={[{ id: "catalogo", texto: "Buscar en el catálogo" }, { id: "manual", texto: "Escribirlo a mano" }]}
        />
        {modo === "catalogo" && (
          <div className="inventario-origen">
            <Campo etiqueta="Categoría" como="select" value={categoriaId} onChange={(e) => setCategoriaId(Number(e.target.value))} disabled={cargandoGrupos}>
              {CATEGORIAS_ACCESORIOS.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </Campo>
            <Campo etiqueta="Marca" como="select" value={grupoId} onChange={(e) => cargarProductosDeGrupo(e.target.value)} disabled={cargandoGrupos || grupos.length === 0}>
              <option value="">{cargandoGrupos ? "Cargando marcas…" : grupos.length === 0 ? "Sin marcas" : "Elige una marca"}</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </Campo>
          </div>
        )}
      </div>

      {mensaje && (
        <p
          className={`admin-aviso ${{ success: "ui-mensaje-ok", error: "ui-mensaje-mal" }[mensajeTipo] ?? "ui-mensaje-info"}`}
          role={mensajeTipo === "error" ? "alert" : "status"}
        >
          {mensaje}
        </p>
      )}

      {modo === "manual" ? (
        <div className="inventario">
          <div className="inventario-panel">
            <Campo etiqueta="Nombre" placeholder="Fundas Dragon Shield Matte Lagoon" {...deManual("nombre")} />
            <div className="ui-dos">
              <Campo etiqueta="Precio (COP)" type="number" min={0} {...deManual("precio")} />
              <Campo etiqueta="Stock" type="number" min={0} {...deManual("stock")} />
            </div>
            <Campo etiqueta="Lo que te costó (opcional)" type="number" min={0} ayuda="Cada uno. Solo lo ves tú, en Inventario." {...deManual("costo")} />
            <div className="ui-dos">
              <Campo etiqueta="Color (opcional)" {...deManual("color")} />
              <Campo etiqueta="Estado" como="select" {...deManual("estado")}>{estados}</Campo>
            </div>
            <Campo etiqueta="Enlace de la imagen (opcional)" type="url" placeholder="https://" {...deManual("imagen")} />
            <Campo etiqueta="Descripción (opcional)" como="textarea" rows={4} {...deManual("descripcion")} />
            <div className="inventario-acciones">
              <Boton onClick={guardarManual} disabled={guardandoManual}>{guardandoManual ? "Publicando…" : "Publicar en la tienda"}</Boton>
              <Boton variante="texto" onClick={() => setManual(ESTADO_VACIO_MANUAL)}>Limpiar</Boton>
            </div>
          </div>
          <aside className="inventario-muestra" aria-label="Así se verá en la tienda">
            <span className="fila-foto">{manual.imagen ? <img src={manual.imagen} alt="" /> : "Sin imagen"}</span>
            <span className="fila-nombre">{manual.nombre || "Nombre del accesorio"}</span>
            <span className="cuenta-nota">{[manual.color, `${manual.stock || 0} disponibles`].filter(Boolean).join(", ")}</span>
            <strong>${Number(manual.precio || 0).toLocaleString("es-CO")}</strong>
            {manual.descripcion && <p className="cuenta-nota">{manual.descripcion}</p>}
          </aside>
        </div>
      ) : cargandoProductos ? (
        <Cargando texto="Cargando los accesorios…" />
      ) : productos.length === 0 ? (
        <div className="admin-vacio">
          <Boxes size={40} aria-hidden="true" />
          <h2>Elige una marca para ver sus accesorios</h2>
        </div>
      ) : (
        <div className="inventario">
          <div>
            <div className="inventario-barra">
              <input type="search" className="ui-control" aria-label="Filtrar accesorios" placeholder="Filtra por color o nombre" value={filtroProducto} onChange={(e) => setFiltroProducto(e.target.value)} />
            </div>
            <p className="cuenta-nota">{productosFiltrados.length} de {productos.length} accesorios</p>
            <Rejilla
              onElegir={(i) => {
                elegirProducto(productosFiltrados[i]);
                // En celular el formulario va arriba de la lista.
                if (window.innerWidth <= 960) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth" }));
              }}
              productos={productosFiltrados.map((p) => ({
                clave: p.id,
                imagen: p.imagen,
                nombre: p.nombre,
                notas: [[p.fabricante, p.color].filter(Boolean).join(", ")],
                usd: p.precios?.usd,
                elegido: seleccionado?.id === p.id,
              }))}
            />
          </div>
          <aside className="inventario-panel" ref={panel}>
            {!seleccionado ? (
              <p className="cuenta-nota">Elige un accesorio para ponerle precio y publicarlo.</p>
            ) : (
              <>
                <Elegido
                  imagen={seleccionado.imagen}
                  nombre={seleccionado.nombre}
                  nota={[seleccionado.fabricante, seleccionado.color].filter(Boolean).join(", ")}
                  usd={precioReferencia}
                  onUsarPrecio={setPrecio}
                  onDescartar={() => setSeleccionado(null)}
                />
                <div className="ui-dos">
                  <Campo etiqueta="Precio (COP)" type="number" min={0} value={precio} onChange={(e) => setPrecio(e.target.value)} />
                  <Campo etiqueta="Stock" type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />
                </div>
                <Campo etiqueta="Lo que te costó (opcional)" type="number" min={0} ayuda="Cada uno. Solo lo ves tú, en Inventario." value={costo} onChange={(e) => setCosto(e.target.value)} />
                <Campo etiqueta="Estado" como="select" value={estado} onChange={(e) => setEstado(e.target.value)}>{estados}</Campo>
                <Boton ancho onClick={guardar} disabled={guardando}>{guardando ? "Publicando…" : "Publicar en la tienda"}</Boton>
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
