import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "../lib/supabase.js";
import { useAuth } from "../lib/AuthContext.jsx";

export default function DetalleAccesorio({ onAgregar }) {
  const { accesorioId } = useParams();
  const { esAdmin } = useAuth();
  const [accesorio, setAccesorio] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    async function cargar() {
      setCargando(true);
      const { data } = await supabase.from("accesorios").select("*").eq("id", Number(accesorioId)).single();
      setAccesorio(data);
      setCargando(false);
    }
    cargar();
  }, [accesorioId]);

  function abrirEdicion() {
    setForm({
      nombre: accesorio.nombre ?? "",
      imagen: accesorio.imagen ?? "",
      precio: accesorio.precio ?? "",
      stock: accesorio.stock ?? "",
      estado: accesorio.estado ?? "activo",
      color: accesorio.color ?? "",
      descripcion: accesorio.descripcion ?? "",
    });
    setMensaje("");
    setEditando(true);
  }

  async function guardarDetalles() {
    if (!form.nombre.trim()) return setMensaje("El nombre es obligatorio.");
    setGuardando(true);
    const cambios = {
      nombre: form.nombre.trim(),
      imagen: form.imagen.trim() || null,
      precio: form.precio === "" ? null : Number(form.precio),
      stock: form.stock === "" ? null : Number(form.stock),
      estado: form.estado,
      color: form.color || null,
      descripcion: form.descripcion || null,
    };
    const { data, error } = await supabase.from("accesorios").update(cambios).eq("id", accesorio.id).select().single();
    setGuardando(false);
    if (error) setMensaje("Error al guardar: " + error.message);
    else {
      setAccesorio(data);
      setEditando(false);
    }
  }

  if (cargando) {
    return (
      <section className="juegos pro-detalle">
        <div className="contenedor"><div className="pro-skel" /></div>
      </section>
    );
  }
  if (!accesorio) return <p className="contenedor">Accesorio no encontrado.</p>;

  const stock = Number(accesorio.stock ?? 0);
  const agotado = accesorio.estado === "agotado" || stock <= 0;
  const nivel = agotado ? "bad" : stock <= 3 ? "warn" : "ok";
  const textoStock = agotado ? "Agotado" : stock <= 3 ? `Últimas ${stock} unidades` : "Disponible";
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <section className="juegos pro-detalle">
      <div className="contenedor">
        <nav className="pro-crumbs">
          <Link to="/">Inicio</Link> <span>/</span>
          <Link to="/accesorios">Accesorios</Link> <span>/</span>
          <span>{accesorio.nombre}</span>
        </nav>

        <article className="pro-hero">
          <div className="pro-media">
            {accesorio.imagen
              ? <img src={accesorio.imagen} alt={accesorio.nombre} />
              : <div className="preview-placeholder" style={{ width: 320, maxWidth: "100%" }}>Sin imagen</div>}
          </div>

          <div className="pro-info">
            {esAdmin && (
              <div className="pro-admin-bar">
                <span>Modo administrador</span>
                <button type="button" className="pro-btn accent" onClick={abrirEdicion}>Editar accesorio</button>
              </div>
            )}

            <div className="pro-badges">
              <span className={`pro-badge ${nivel}`}>{textoStock}</span>
              {accesorio.fabricante && <span className="pro-badge">{accesorio.fabricante}</span>}
              {accesorio.color && <span className="pro-badge">{accesorio.color}</span>}
            </div>

            <h1>{accesorio.nombre}</h1>

            <div className="pro-price">
              <strong>${Number(accesorio.precio ?? 0).toLocaleString("es-CO")}</strong>
              <span>COP</span>
            </div>

            <ul className="pro-specs">
              <li><span>Stock</span><strong>{stock}</strong></li>
              {accesorio.sku && <li><span>SKU</span><strong>{accesorio.sku}</strong></li>}
              {accesorio.fabricante && <li><span>Fabricante</span><strong>{accesorio.fabricante}</strong></li>}
              {accesorio.color && <li><span>Color</span><strong>{accesorio.color}</strong></li>}
            </ul>

            {accesorio.descripcion && <p className="pro-note" style={{ fontSize: 15, lineHeight: 1.6 }}>{accesorio.descripcion}</p>}

            <div className="pro-actions">
              <button type="button" className="pro-btn" disabled={agotado} onClick={() => onAgregar({ tipo: "accesorio", id: accesorio.id })}>
                {agotado ? "Agotado" : "Agregar al carrito"}
              </button>
              {accesorio.url && (
                <a href={accesorio.url} target="_blank" rel="noreferrer" className="pro-btn ghost" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
                  Ver en TCGplayer ↗
                </a>
              )}
            </div>
          </div>
        </article>
      </div>

      {editando && esAdmin && form && (
        <>
          <div className="pro-overlay" onClick={() => setEditando(false)} />
          <aside className="pro-drawer" role="dialog" aria-label="Editar accesorio">
            <header>
              <h3>Editar accesorio</h3>
              <button type="button" onClick={() => setEditando(false)} aria-label="Cerrar">×</button>
            </header>
            <div className="pro-body">
              <label className="pro-field">Nombre<input value={form.nombre} onChange={set("nombre")} /></label>
              <label className="pro-field">URL de imagen<input value={form.imagen} onChange={set("imagen")} /></label>
              <div className="pro-row">
                <label className="pro-field">Precio (COP)<input type="number" min="0" value={form.precio} onChange={set("precio")} /></label>
                <label className="pro-field">Stock<input type="number" min="0" value={form.stock} onChange={set("stock")} /></label>
              </div>
              <div className="pro-row">
                <label className="pro-field">Color<input value={form.color} onChange={set("color")} /></label>
                <label className="pro-field">Estado
                  <select value={form.estado} onChange={set("estado")}>
                    <option value="activo">Activo</option>
                    <option value="inactivo">Inactivo</option>
                    <option value="agotado">Agotado</option>
                  </select>
                </label>
              </div>
              <label className="pro-field">Descripción<textarea rows={4} value={form.descripcion} onChange={set("descripcion")} /></label>
              {mensaje && <div className="pro-msg">{mensaje}</div>}
            </div>
            <footer>
              <button type="button" className="pro-btn ghost" onClick={() => setEditando(false)} style={{ marginLeft: "auto" }}>Cancelar</button>
              <button type="button" className="pro-btn accent" onClick={guardarDetalles} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
            </footer>
          </aside>
        </>
      )}
    </section>
  );
}
