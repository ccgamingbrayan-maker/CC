import { useState } from "react";
import { supabase } from "../lib/supabase.js";
import { PREVENTAS } from "../lib/cartas.js";
import { guardarFotoCarta } from "../lib/fotosCartas.js";
import Boton from "./ui/Boton.jsx";
import Cajon from "./ui/Cajon.jsx";
import Campo from "./ui/Campo.jsx";
import Modal from "./ui/Modal.jsx";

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
    kilos: carta.kilos ?? "",
  });
  const [guardando, setGuardando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState("");
  const campo = (k) => ({ value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  const opcionesCondicion = form.condicion && !CONDICIONES.includes(form.condicion)
    ? [form.condicion, ...CONDICIONES]
    : CONDICIONES;

  async function guardar() {
    if (!form.nombre.trim()) return setError("El nombre es obligatorio.");
    if (form.precio !== "" && Number(form.precio) < 0) return setError("El precio no puede ser negativo.");
    if (form.stock !== "" && Number(form.stock) < 0) return setError("El stock no puede ser negativo.");
    setGuardando(true);
    setError("");
    const cambios = {
      nombre: form.nombre.trim(),
      imagen: (await guardarFotoCarta(supabase, form.imagen.trim())) || null,
      precio: form.precio === "" ? null : Math.round(Number(form.precio)),
      stock: form.stock === "" ? null : Math.round(Number(form.stock)),
      estado: form.estado.trim() || null,
      expansion: form.expansion.trim() || null,
      condicion: form.condicion || null,
      ...(Number(form.kilos) > 0 && { kilos: Number(form.kilos) }),
    };
    const { data, error: fallo } = await supabase.from("cartas").update(cambios).eq("id", carta.id).select().single();
    setGuardando(false);
    if (fallo) return setError(`No se pudo guardar: ${fallo.message} (¿iniciaste sesión como admin?)`);
    onSaved(data);
  }

  async function eliminar() {
    setConfirmar(false);
    setGuardando(true);
    await supabase.from("wishlist").delete().eq("carta_id", carta.id);
    const { error: fallo } = await supabase.from("cartas").delete().eq("id", carta.id);
    setGuardando(false);
    if (fallo) return setError(`No se pudo eliminar: ${fallo.message}`);
    onDeleted();
  }

  return (
    <>
      <Cajon
        titulo="Editar carta"
        lado="derecha"
        onCerrar={onClose}
        pie={
          <>
            <Boton variante="peligro" onClick={() => setConfirmar(true)} disabled={guardando}>Eliminar</Boton>
            <Boton ancho onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Boton>
          </>
        }
      >
        <div className="ui-formulario">
          <div className="ficha-miniatura">
            {form.imagen && <img src={form.imagen} alt="" />}
            <p>Carta número {carta.id}</p>
          </div>
          {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
          <Campo etiqueta="Nombre" {...campo("nombre")} />
          <Campo etiqueta="Enlace de la imagen" {...campo("imagen")} />
          <div className="ui-dos">
            <Campo etiqueta="Precio (COP)" type="number" min="0" step="100" ayuda="Vacío: no se vende" {...campo("precio")} />
            <Campo etiqueta="Stock" type="number" min="0" {...campo("stock")} />
          </div>
          <Campo etiqueta={Number(carta.juego_id) === PREVENTAS ? "Juego" : "Set"} {...campo("expansion")} />
          <div className="ui-dos">
            {Number(carta.juego_id) === PREVENTAS ? (
              <Campo etiqueta="Entrega" placeholder="Entrega el 15 de enero" {...campo("condicion")} />
            ) : (
              <Campo etiqueta="Condición" como="select" {...campo("condicion")}>
                <option value="">Sin definir</option>
                {opcionesCondicion.map((c) => <option key={c} value={c}>{c}</option>)}
              </Campo>
            )}
            <Campo etiqueta="Estado" placeholder="activo" {...campo("estado")} />
          </div>
          <Campo etiqueta="Peso para el envío (kg)" type="number" min="0.01" max="50" step="0.01" ayuda="Una carta suelta: 0,01. Una caja sellada: 0,6" {...campo("kilos")} />
        </div>
      </Cajon>

      {confirmar && (
        <Modal
          titulo="Eliminar carta"
          onCerrar={() => setConfirmar(false)}
          pie={
            <>
              <Boton variante="texto" onClick={() => setConfirmar(false)}>Cancelar</Boton>
              <Boton variante="peligro" onClick={eliminar}>Eliminar carta</Boton>
            </>
          }
        >
          <p>Se quitará “{carta.nombre}” de la tienda. Esta acción no se puede deshacer.</p>
        </Modal>
      )}
    </>
  );
}
