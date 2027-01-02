import { useState } from "react";
import { Package, Plus, Trash2 } from "lucide-react";
import { JUEGOS_TORNEO } from "../torneos/util.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Modal from "../ui/Modal.jsx";

const CATEGORIAS = [
  ["Sobres", "Sobres"],
  ["Cajas / Displays", "Cajas o displays"],
  ["Kits de Torneo", "Sobre Winner, para el 1°"],
  ["Sobres de Torneo", "Tournament Pack, del 2° al 9°"],
  ["Cartas Promo", "Cartas promo"],
  ["Playmats", "Playmats"],
  ["Accesorios", "Accesorios, fundas o deck boxes"],
];
const PIEZA = { nombre: "", valorCop: "", imagen: "" };
// De un enlace de TCGplayer, o del número solo, queda el número.
const numeroTcg = (texto) => Number(texto.match(/product\/(\d+)/)?.[1] ?? texto.replace(/\D/g, "")) || "";
const MAX_FOTO = 2 * 1024 * 1024;

// Producto que solo está en torneo. onGuardar(datos) responde true si quedó guardado.
export default function FormularioPremio({ producto, encabezado, error: falla, ocupado, onCerrar, onGuardar }) {
  const [form, setForm] = useState(() => ({
    nombre: producto?.nombre || "",
    juego: producto?.juego || "One Piece TCG",
    categoria: producto?.categoria || "Sobres",
    stock: String(producto ? producto.stock ?? 0 : 12),
    valor: Number(producto?.valorCop) > 0 ? String(producto.valorCop) : "",
    imagen: producto?.imagen || "",
    divisible: producto?.divisible === true,
    piezas: producto?.piezas?.length ? producto.piezas : Array.from({ length: producto?.partes || 2 }, () => PIEZA),
  }));
  const [error, setError] = useState("");
  const [errorFoto, setErrorFoto] = useState("");
  const cambiar = (cambio) => setForm((actual) => ({ ...actual, ...cambio }));
  const campo = (id) => ({ value: form[id], onChange: (e) => cambiar({ [id]: e.target.value }) });

  const cambiarPieza = (i, cambio) => cambiar({ piezas: form.piezas.map((x, n) => (n === i ? { ...x, ...cambio } : x)) });

  function subirFoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_FOTO) return setErrorFoto("La imagen pesa más de 2 MB. Sube una más liviana.");
    setErrorFoto("");
    const lector = new FileReader();
    lector.onload = (ev) => cambiar({ imagen: ev.target.result });
    lector.readAsDataURL(file);
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    const piezas = form.piezas.filter((x) => x.nombre.trim());
    if (form.divisible && piezas.length < 2) return setError("Escribe el nombre de 2 piezas o más.");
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
      piezas: form.divisible ? piezas : [],
    });
    if (listo) onCerrar();
  }

  return (
    <Modal
      titulo={producto ? "Editar producto de torneo" : "Agregar para torneo"}
      className="ui-modal-media"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-producto" disabled={ocupado || !form.nombre.trim()}>{ocupado ? "Guardando…" : "Guardar"}</Boton>
        </>
      }
    >
      <form id="form-producto" className="tor-formulario" onSubmit={guardar}>
        {encabezado && <div className="tor-ancho">{encabezado}</div>}
        {(falla || errorFoto) && <p className="ui-mensaje-mal tor-ancho" role="alert">{errorFoto || falla}</p>}
        <Campo className="tor-ancho" etiqueta="Nombre" required data-foco {...campo("nombre")} />
        <Campo etiqueta="Juego" como="select" {...campo("juego")}>
          {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
          <option value="General">General</option>
        </Campo>
        <Campo etiqueta="Categoría" como="select" {...campo("categoria")}>
          {CATEGORIAS.map(([id, texto]) => <option key={id} value={id}>{texto}</option>)}
        </Campo>
        <Campo etiqueta="Cantidad" type="number" min="0" required {...campo("stock")} />
        <Campo etiqueta="Precio en torneo" type="number" min="0" {...campo("valor")} />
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
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={subirFoto} />
          </label>
          {form.imagen && <Boton variante="texto" onClick={() => cambiar({ imagen: "" })}>Quitar</Boton>}
        </div>
        <label className="tor-casilla">
          <input type="checkbox" checked={form.divisible} onChange={(e) => cambiar({ divisible: e.target.checked })} />
          Se reparte por piezas entre los jugadores
        </label>
        {form.divisible && (
          <fieldset className="tor-ancho tor-piezas">
            <legend>Piezas</legend>
            <p className="cuenta-nota">La más cara es para el 1° y así en orden. Los sobres se suman a los sobres del top. Con el número de TCGplayer de una carta promo de One Piece, su precio se actualiza al repartir.</p>
            {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
            {form.piezas.map((x, i) => (
              <div key={i}>
                <input className="ui-control" aria-label={`Nombre de la pieza ${i + 1}`} placeholder="Nombre" maxLength={120} value={x.nombre} onChange={(e) => cambiarPieza(i, { nombre: e.target.value })} />
                <input className="ui-control" aria-label={`Precio de la pieza ${i + 1}`} placeholder="Precio" type="number" min="0" value={x.valorCop} onChange={(e) => cambiarPieza(i, { valorCop: e.target.value })} />
                <Boton variante="texto" icono title="Quitar pieza" aria-label={`Quitar la pieza ${i + 1}`} onClick={() => cambiar({ piezas: form.piezas.filter((_, n) => n !== i) })}><Trash2 size={18} /></Boton>
                <input className="ui-control" aria-label={`Enlace de la foto de la pieza ${i + 1}`} placeholder="Enlace de la foto (opcional)" value={x.imagen || ""} onChange={(e) => cambiarPieza(i, { imagen: e.target.value })} />
                <input className="ui-control" aria-label={`Número de TCGplayer de la pieza ${i + 1}`} placeholder="TCGplayer" disabled={x.sobre} value={x.tcg || ""} onChange={(e) => cambiarPieza(i, { tcg: numeroTcg(e.target.value) })} />
                <label className="tor-casilla">
                  <input type="checkbox" checked={x.sobre === true} onChange={(e) => cambiarPieza(i, { sobre: e.target.checked, tcg: "" })} />
                  Es un sobre
                </label>
              </div>
            ))}
            <Boton variante="secundario" onClick={() => cambiar({ piezas: [...form.piezas, PIEZA] })}><Plus size={18} aria-hidden="true" /> Agregar pieza</Boton>
          </fieldset>
        )}
      </form>
    </Modal>
  );
}
