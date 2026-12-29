import { useMemo, useState } from "react";
import { ChevronDown, LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";
import Boton from "./ui/Boton.jsx";
import FiltrosProductos from "./FiltrosProductos.jsx";
import TarjetaProducto from "./TarjetaProducto.jsx";
import "../estilos/catalogo.css";

const SIN_FILTROS = { nombre: "", grupo: "", condicion: "", min: "", max: "", ocultarAgotados: false };
const CLAVE_VISTA = "ccg_vista";

const ORDENES = {
  recientes: { texto: "Más recientes" }, // el orden en que llegan
  menor: { texto: "Precio: menor a mayor", comparar: (a, b) => (a.precio ?? 0) - (b.precio ?? 0) },
  mayor: { texto: "Precio: mayor a menor", comparar: (a, b) => (b.precio ?? 0) - (a.precio ?? 0) },
  nombre: { texto: "Nombre: A a Z", comparar: (a, b) => a.nombre.localeCompare(b.nombre, "es") },
};

const pesos = (n) => `$${Number(n).toLocaleString("es-CO")}`;

function textoPrecio(min, max) {
  if (min !== "" && max !== "") return `${pesos(min)} a ${pesos(max)}`;
  if (min !== "") return `Desde ${pesos(min)}`;
  if (max !== "") return `Hasta ${pesos(max)}`;
  return "";
}

// Valores presentes en los productos con cuántos hay de cada uno, del más común al menos común.
function contar(productos, campo, nombres) {
  const cuenta = new Map();
  for (const p of productos) if (p[campo]) cuenta.set(p[campo], (cuenta.get(p[campo]) ?? 0) + 1);
  return [...cuenta]
    .map(([valor, cantidad]) => ({ valor, cantidad, texto: nombres?.[valor] ?? valor }))
    .sort((a, b) => b.cantidad - a.cantidad || a.texto.localeCompare(b.texto, "es"));
}

function leerVista() {
  try {
    return localStorage.getItem(CLAVE_VISTA) === "lista" ? "lista" : "cuadricula";
  } catch {
    return "cuadricula";
  }
}

function Pastilla({ texto, valor, onAbrir, onQuitar }) {
  return (
    <span className={`cat-pastilla ${valor ? "cat-pastilla-activa" : ""}`}>
      <button type="button" aria-haspopup="dialog" onClick={onAbrir}>
        <span>{valor ? `${texto}: ${valor}` : texto}</span>
        {!valor && <ChevronDown size={16} aria-hidden="true" />}
      </button>
      {valor && (
        <button type="button" aria-label={`Quitar filtro ${texto}: ${valor}`} onClick={onQuitar}><X size={16} /></button>
      )}
    </span>
  );
}

/*
  Lista de productos con filtros, orden y vista. La usan el catálogo de cartas y los accesorios.
  Cada producto: { id, tipo, nombre, imagen, precio, stock, agotado, grupo, condicion, detalles }
*/
export default function VistaProductos({ titulo, productos, textos, nombresGrupo, grupoInicial = "", error, onAgregar }) {
  const [filtros, setFiltros] = useState({ ...SIN_FILTROS, grupo: grupoInicial });
  const [orden, setOrden] = useState("recientes");
  const [vista, setVista] = useState(leerVista);
  const [panel, setPanel] = useState(null); // null cerrado; si no, { seccion }

  const cambiar = (nuevos) => setFiltros((f) => ({ ...f, ...nuevos }));
  const limpiar = () => setFiltros(SIN_FILTROS);

  const grupos = useMemo(() => contar(productos, "grupo", nombresGrupo), [productos, nombresGrupo]);
  const condiciones = useMemo(() => contar(productos, "condicion"), [productos]);

  const visibles = useMemo(() => {
    const nombre = filtros.nombre.trim().toLowerCase();
    const lista = productos.filter((p) => {
      const precio = Number(p.precio ?? 0);
      if (nombre && !p.nombre.toLowerCase().includes(nombre)) return false;
      if (filtros.grupo && p.grupo !== filtros.grupo) return false;
      if (filtros.condicion && p.condicion !== filtros.condicion) return false;
      if (filtros.min !== "" && precio < Number(filtros.min)) return false;
      if (filtros.max !== "" && precio > Number(filtros.max)) return false;
      return !(filtros.ocultarAgotados && p.agotado);
    });
    const { comparar } = ORDENES[orden];
    return comparar ? lista.sort(comparar) : lista;
  }, [productos, filtros, orden]);

  const precio = textoPrecio(filtros.min, filtros.max);
  const activos = [filtros.nombre.trim(), filtros.grupo, filtros.condicion, precio, filtros.ocultarAgotados].filter(Boolean).length;

  function cambiarVista(nueva) {
    setVista(nueva);
    try {
      localStorage.setItem(CLAVE_VISTA, nueva);
    } catch {
      // Sin almacenamiento la vista solo dura mientras la página está abierta.
    }
  }

  // En celular va junto a "Filtros"; en computador, junto al título.
  const selectorOrden = (clase) => (
    <label className={`cat-orden ${clase}`}>
      <span>Ordenar</span>
      <select className="ui-control" value={orden} onChange={(e) => setOrden(e.target.value)}>
        {Object.entries(ORDENES).map(([id, o]) => <option key={id} value={id}>{o.texto}</option>)}
      </select>
    </label>
  );

  return (
    <div className="cat">
      <div className="cat-barra">
        <div className="cat-ancho">
          <button type="button" className="cat-abrir" aria-haspopup="dialog" onClick={() => setPanel({})}>
            <SlidersHorizontal size={18} aria-hidden="true" />
            Filtros{activos > 0 && <b>{activos}</b>}
          </button>
          {selectorOrden("cat-solo-cel")}
          {grupos.length > 0 && (
            <Pastilla
              texto={textos.grupo}
              valor={nombresGrupo?.[filtros.grupo] ?? filtros.grupo}
              onAbrir={() => setPanel({ seccion: "grupo" })}
              onQuitar={() => cambiar({ grupo: "" })}
            />
          )}
          {condiciones.length > 0 && (
            <Pastilla
              texto="Condición"
              valor={filtros.condicion}
              onAbrir={() => setPanel({ seccion: "condicion" })}
              onQuitar={() => cambiar({ condicion: "" })}
            />
          )}
          <Pastilla
            texto="Precio"
            valor={precio}
            onAbrir={() => setPanel({ seccion: "precio" })}
            onQuitar={() => cambiar({ min: "", max: "" })}
          />
          {activos > 0 && <Boton variante="texto" className="cat-limpiar" onClick={limpiar}>Limpiar</Boton>}
          <input
            type="search"
            className="ui-control cat-nombre"
            placeholder={textos.buscar}
            aria-label={textos.buscar}
            value={filtros.nombre}
            onChange={(e) => cambiar({ nombre: e.target.value })}
          />
        </div>
      </div>

      <div className="cat-barra">
        <div className="cat-ancho cat-resumen">
          <h1>{titulo}</h1>
          <p role="status">{visibles.length} {visibles.length === 1 ? textos.uno : textos.varios}</p>
          {selectorOrden("cat-solo-pc")}
          <div className="cat-vistas" role="group" aria-label="Forma de ver">
            <button type="button" aria-label="Cuadrícula" title="Cuadrícula" aria-pressed={vista === "cuadricula"} onClick={() => cambiarVista("cuadricula")}>
              <LayoutGrid size={20} />
            </button>
            <button type="button" aria-label="Lista" title="Lista" aria-pressed={vista === "lista"} onClick={() => cambiarVista("lista")}>
              <List size={20} />
            </button>
          </div>
        </div>
      </div>

      <div className="cat-ancho">
        {visibles.length > 0 ? (
          <ul className={`cat-productos cat-${vista}`}>
            {visibles.map((p) => <TarjetaProducto key={p.id} producto={p} onAgregar={onAgregar} />)}
          </ul>
        ) : (
          <div className="cat-vacio">
            <p>{error || (activos > 0 ? textos.sinCoincidencias : textos.sinProductos)}</p>
            {!error && activos > 0 && <Boton variante="secundario" onClick={limpiar}>Limpiar filtros</Boton>}
          </div>
        )}
      </div>

      {panel && (
        <FiltrosProductos
          seccion={panel.seccion}
          filtros={filtros}
          cambiar={cambiar}
          grupos={grupos}
          condiciones={condiciones}
          textos={textos}
          total={visibles.length}
          hayFiltros={activos > 0}
          onLimpiar={limpiar}
          onCerrar={() => setPanel(null)}
        />
      )}
    </div>
  );
}
