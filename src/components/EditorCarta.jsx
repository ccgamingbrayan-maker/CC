import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase.js";

const CONDICIONES = ["Near Mint", "Near Mint (NM)", "Lightly Played", "Moderately Played", "Heavily Played", "Damaged"];

export default function EditorCarta({ carta, onClose, onSaved, onDeleted }) {
  const [form, setForm] = useState({
    nombre: carta.nombre ?? "",
    imagen: carta.imagen ?? "",
    precio: carta.precio ?? "",
    stock: carta.stock ?? "",
    estado: carta.estado ?? "",
    expansion: carta.expansion ?? "",
    condicion: carta.condicion ?? "",
  });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const opcionesCondicion = form.condicion && !CONDICIONES.includes(form.condicion)
    ? [form.condicion, ...CONDICIONES]
    : CONDICIONES;

  async function guardar() {
    if (!form.nombre.trim()) return setMensaje({ ok: false, texto: "El nombre es obligatorio." });
    if (form.precio !== "" && Number(form.precio) < 0) return setMensaje({ ok: false, texto: "El precio no puede ser negativo." });
    if (form.stock !== "" && Number(form.stock) < 0) return setMensaje({ ok: false, texto: "El stock no puede ser negativo." });
    setGuardando(true);
    setMensaje(null);
    const cambios = {
      nombre: form.nombre.trim(),
      imagen: form.imagen.trim() || null,
      precio: form.precio === "" ? null : Math.round(Number(form.precio)),
      stock: form.stock === "" ? null : Math.round(Number(form.stock)),
      estado: form.estado.trim() || null,
      expansion: form.expansion.trim() || null,
      condicion: form.condicion || null,
    };
    const { data, error } = await supabase.from("cartas").update(cambios).eq("id", carta.id).select().single();
    setGuardando(false);
    if (error) {
      setMensaje({ ok: false, texto: "No se pudo guardar: " + error.message + " (¿iniciaste sesión como admin?)" });
      return;
    }
    onSaved(data);
  }

  async function eliminar() {
    if (!window.confirm(`¿Eliminar "${carta.nombre}" de la tienda? Esta acción no se puede deshacer.`)) return;
    setGuardando(true);
    await supabase.from("wishlist").delete().eq("carta_id", carta.id);
    const { error } = await supabase.from("cartas").delete().eq("id", carta.id);
    setGuardando(false);
    if (error) return setMensaje({ ok: false, texto: "No se pudo eliminar: " + error.message });
    onDeleted();
  }

  return (
    <>
      <div className="pro-overlay" onClick={onClose} />
      <aside className="pro-drawer" role="dialog" aria-label="Editar carta">
        <header>
          <h3>Editar carta</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar">×</button>
        </header>
        <div className="pro-body">
          <div className="pro-thumb">
            {form.imagen && <img src={form.imagen} alt="" />}
            <span className="pro-note">ID #{carta.id}</span>
          </div>
          <label className="pro-field">Nombre<input value={form.nombre} onChange={set("nombre")} /></label>
          <label className="pro-field">URL de imagen<input value={form.imagen} onChange={set("imagen")} /></label>
          <div className="pro-row">
            <label className="pro-field">Precio (COP)<input type="number" min="0" step="100" value={form.precio} onChange={set("precio")} /></label>
            <label className="pro-field">Stock<input type="number" min="0" value={form.stock} onChange={set("stock")} /></label>
          </div>
          <label className="pro-field">Expansión<input value={form.expansion} onChange={set("expansion")} /></label>
          <div className="pro-row">
            <label className="pro-field">Condición
              <select value={form.condicion} onChange={set("condicion")}>
                <option value="">Sin definir</option>
                {opcionesCondicion.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="pro-field">Estado<input value={form.estado} onChange={set("estado")} placeholder="activo" /></label>
          </div>
          {mensaje && <div className={`pro-msg ${mensaje.ok ? "ok" : ""}`}>{mensaje.texto}</div>}
        </div>
        <footer>
          <button type="button" className="pro-btn danger" onClick={eliminar} disabled={guardando}>Eliminar</button>
          <button type="button" className="pro-btn ghost" onClick={onClose} style={{ marginLeft: "auto" }}>Cancelar</button>
          <button type="button" className="pro-btn accent" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
        </footer>
      </aside>
    </>
  );
}
