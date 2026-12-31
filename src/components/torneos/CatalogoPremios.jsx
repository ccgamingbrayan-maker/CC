import { useState } from "react";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Cantidad from "../ui/Cantidad.jsx";
import Modal from "../ui/Modal.jsx";
import Segmento from "../ui/Segmento.jsx";
import { JUEGOS_TORNEO, pesos } from "./util.js";

const CATEGORIAS = [
  ["Sobres", "Sobres"],
  ["Cajas / Displays", "Cajas o displays"],
  ["Kits de Torneo", "Sobre Winner, para el 1°"],
  ["Sobres de Torneo", "Tournament Pack, del 2° al 9°"],
  ["Cartas Promo", "Cartas promo"],
  ["Playmats", "Playmats"],
  ["Accesorios", "Accesorios, fundas o deck boxes"],
];
const MAX_FOTO = 2 * 1024 * 1024;

function FormularioProducto({ producto, ocupado, avisar, onCerrar, onGuardar }) {
  const [form, setForm] = useState(() => ({
    nombre: producto?.nombre || "",
    juego: producto?.juego || "One Piece TCG",
    categoria: producto?.categoria || "Sobres",
    stock: String(producto ? producto.stock ?? 0 : 12),
    valor: Number(producto?.valorCop) > 0 ? String(producto.valorCop) : "",
    imagen: producto?.imagen || "",
    divisible: producto?.divisible === true,
    partes: String(producto?.partes ?? 2),
  }));
  const [error, setError] = useState("");
  const cambiar = (cambio) => setForm((actual) => ({ ...actual, ...cambio }));
  const campo = (id) => ({ value: form[id], onChange: (e) => cambiar({ [id]: e.target.value }) });

  function subirFoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_FOTO) return avisar("La imagen pesa más de 2 MB. Sube una más liviana.");
    const lector = new FileReader();
    lector.onload = (ev) => cambiar({ imagen: ev.target.result });
    lector.readAsDataURL(file);
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    const partes = Number(form.partes);
    if (form.divisible && (!Number.isInteger(partes) || partes < 2)) return setError("Escribe 2 piezas o más.");
    const listo = await onGuardar({
      ...(producto ? { id: producto.id } : {}),
      nombre: form.nombre.trim(),
      juego: form.juego,
      categoria: form.categoria,
      stock: Math.max(0, parseInt(form.stock, 10) || 0),
      valorCop: Number(form.valor) || 0,
      imagen: form.imagen.trim(),
      notas: (producto?.notas || "").trim(),
      divisible: form.divisible,
      partes: form.divisible ? partes : null,
    });
    if (listo) onCerrar();
  }

  return (
    <Modal
      titulo={producto ? "Editar producto" : "Nuevo producto"}
      className="ui-modal-media"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-producto" disabled={ocupado || !form.nombre.trim()}>{producto ? "Guardar cambios" : "Agregar producto"}</Boton>
        </>
      }
    >
      <form id="form-producto" className="tor-formulario" onSubmit={guardar}>
        <Campo className="tor-ancho" etiqueta="Nombre" required data-foco {...campo("nombre")} />
        <Campo etiqueta="Juego" como="select" {...campo("juego")}>
          {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
          <option value="General">General</option>
        </Campo>
        <Campo etiqueta="Categoría" como="select" {...campo("categoria")}>
          {CATEGORIAS.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
        </Campo>
        <Campo etiqueta="Stock" type="number" min="0" required {...campo("stock")} />
        <Campo etiqueta="Valor (COP)" type="number" {...campo("valor")} />
        <div className="tor-ancho tor-subir">
          <span className="tor-foto">{form.imagen ? <img src={form.imagen} alt="" /> : <Package size={22} aria-hidden="true" />}</span>
          <Campo
            etiqueta="Enlace de la imagen (opcional)"
            type="url"
            value={form.imagen.startsWith("data:") ? "" : form.imagen}
            onChange={(e) => cambiar({ imagen: e.target.value })}
          />
          <label className="ui-boton ui-boton-secundario">
            Subir foto
            <input type="file" accept="image/*" onChange={subirFoto} />
          </label>
          {form.imagen && <Boton variante="texto" onClick={() => cambiar({ imagen: "" })}>Quitar</Boton>}
        </div>
        <label className="tor-casilla">
          <input type="checkbox" checked={form.divisible} onChange={(e) => cambiar({ divisible: e.target.checked })} />
          Se reparte por piezas entre los jugadores
        </label>
        {form.divisible && <Campo etiqueta="Cuántas piezas trae" type="number" min="2" step="1" required error={error} {...campo("partes")} />}
      </form>
    </Modal>
  );
}

export default function CatalogoPremios({ productos, ocupado, avisar, onCerrar, onGuardar, onEliminar, onStock, onKits }) {
  const [juego, setJuego] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState(null); // { producto } o { producto: null } para crear
  const q = busqueda.trim().toLowerCase();
  const visibles = productos.filter((p) => (
    (juego === "todos" || p.juego === juego) && (!q || `${p.nombre || ""} ${p.categoria || ""}`.toLowerCase().includes(q))
  ));

  return (
    <Modal titulo="Catálogo de premios" className="ui-modal-grande" onCerrar={onCerrar}>
      <div className="tor-filtros">
        <input type="search" className="ui-control" aria-label="Buscar producto" placeholder="Busca un producto" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <Segmento etiqueta="Juego" activa={juego} onCambiar={setJuego} opciones={[{ id: "todos", texto: "Todos" }, ...JUEGOS_TORNEO]} />
        <Boton variante="secundario" onClick={onKits}>Reponer kits de Bandai</Boton>
        <Boton onClick={() => setEditando({ producto: null })}><Plus size={18} aria-hidden="true" /> Nuevo producto</Boton>
      </div>

      {visibles.length === 0 ? (
        <div className="tor-nada">
          <Package size={36} aria-hidden="true" />
          <p>{productos.length === 0 ? "Todavía no hay premios. Agrega el primero con Nuevo producto." : "Ningún producto coincide."}</p>
        </div>
      ) : (
        <ul className="tor-productos">
          {visibles.map((p) => (
            <li key={p.id}>
              <span className="tor-foto">{p.imagen ? <img src={p.imagen} alt="" loading="lazy" /> : <Package size={22} aria-hidden="true" />}</span>
              <span className="tor-producto">
                <strong>{p.nombre}</strong>
                <span className="cuenta-nota">{[p.categoria, p.juego, p.divisible && `${p.partes} piezas`].filter(Boolean).join(", ")}</span>
                {p.notas && <span className="cuenta-nota">{p.notas}</span>}
              </span>
              <b className="tor-valor">{p.valorCop > 0 ? pesos(p.valorCop) : "Sin precio"}</b>
              <Cantidad valor={p.stock} minimo={0} etiqueta={`Stock de ${p.nombre}`} onCambiar={(delta) => onStock(p.id, delta)} />
              <span className="tor-botones">
                <Boton variante="texto" icono title="Editar" aria-label={`Editar ${p.nombre}`} onClick={() => setEditando({ producto: p })}><Pencil size={18} /></Boton>
                <Boton variante="texto" icono title="Eliminar" aria-label={`Eliminar ${p.nombre}`} onClick={() => onEliminar(p)}><Trash2 size={18} /></Boton>
              </span>
            </li>
          ))}
        </ul>
      )}

      {editando && <FormularioProducto producto={editando.producto} ocupado={ocupado} avisar={avisar} onCerrar={() => setEditando(null)} onGuardar={onGuardar} />}
    </Modal>
  );
}
