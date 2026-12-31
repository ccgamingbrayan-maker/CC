import { useState } from "react";
import { supabase } from "../lib/supabase.js";
import Boton from "./ui/Boton.jsx";
import Cajon from "./ui/Cajon.jsx";
import Campo from "./ui/Campo.jsx";

export default function EditorAccesorio({ accesorio, onCerrar, onGuardado }) {
  const [form, setForm] = useState({
    nombre: accesorio.nombre ?? "",
    imagen: accesorio.imagen ?? "",
    precio: accesorio.precio ?? "",
    stock: accesorio.stock ?? "",
    estado: accesorio.estado ?? "activo",
    color: accesorio.color ?? "",
    descripcion: accesorio.descripcion ?? "",
    kilos: accesorio.kilos ?? "",
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const campo = (k) => ({ value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  async function guardar() {
    if (!form.nombre.trim()) return setError("El nombre es obligatorio.");
    setGuardando(true);
    setError("");
    const cambios = {
      nombre: form.nombre.trim(),
      imagen: form.imagen.trim() || null,
      precio: form.precio === "" ? null : Number(form.precio),
      stock: form.stock === "" ? null : Number(form.stock),
      estado: form.estado,
      color: form.color || null,
      descripcion: form.descripcion || null,
      ...(Number(form.kilos) > 0 && { kilos: Number(form.kilos) }),
    };
    const { data, error: fallo } = await supabase.from("accesorios").update(cambios).eq("id", accesorio.id).select().single();
    setGuardando(false);
    if (fallo) return setError(`No se pudo guardar: ${fallo.message}`);
    onGuardado(data);
  }

  return (
    <Cajon
      titulo="Editar accesorio"
      lado="derecha"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton ancho onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Boton>
        </>
      }
    >
      <div className="ui-formulario">
        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
        <Campo etiqueta="Nombre" {...campo("nombre")} />
        <Campo etiqueta="Enlace de la imagen" {...campo("imagen")} />
        <div className="ui-dos">
          <Campo etiqueta="Precio (COP)" type="number" min="0" {...campo("precio")} />
          <Campo etiqueta="Stock" type="number" min="0" {...campo("stock")} />
        </div>
        <div className="ui-dos">
          <Campo etiqueta="Color" {...campo("color")} />
          <Campo etiqueta="Estado" como="select" {...campo("estado")}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
            <option value="agotado">Agotado</option>
          </Campo>
        </div>
        <Campo etiqueta="Peso para el envío (kg)" type="number" min="0.01" max="50" step="0.01" ayuda="Ya empacado" {...campo("kilos")} />
        <Campo etiqueta="Descripción" como="textarea" rows={4} {...campo("descripcion")} />
      </div>
    </Cajon>
  );
}
