import { useState } from "react";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Modal from "../ui/Modal.jsx";
import { pesos } from "./util.js";

const VACIO = { nombre: "", bandaiId: "", telefono: "", email: "", deck: "", puesto: "", wins: "0", premio: "", pago: "", abono: "", notas: "" };

export default function InscribirJugador({ costo, ocupado, onCerrar, onInscribir }) {
  const [form, setForm] = useState(VACIO);
  const [error, setError] = useState("");
  const campo = (id) => ({ value: form[id], onChange: (e) => { setForm({ ...form, [id]: e.target.value }); setError(""); } });

  async function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    let montoPagado = { pagado: costo, debe: 0 }[form.pago]; // sin marcar queda undefined
    if (form.pago === "abono") {
      montoPagado = Number(form.abono);
      if (!Number.isInteger(montoPagado) || montoPagado <= 0 || montoPagado >= costo) {
        setError(`Escribe un valor mayor que $0 y menor que ${pesos(costo)}.`);
        return;
      }
    }
    const listo = await onInscribir({
      nombre: form.nombre.trim(),
      nickname: form.nombre.trim(),
      bandaiId: form.bandaiId.trim(),
      email: form.email.trim(),
      telefono: form.telefono.trim(),
      deck: form.deck.trim(),
      puesto: form.puesto.trim(),
      wins: Math.max(0, parseInt(form.wins, 10) || 0),
      premioGanado: form.premio.trim(),
      montoPagado,
      notas: form.notas.trim(),
    });
    if (listo) onCerrar();
  }

  return (
    <Modal
      titulo="Inscribir jugador"
      className="ui-modal-media"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-inscribir" disabled={ocupado}>Inscribir</Boton>
        </>
      }
    >
      <form id="form-inscribir" className="tor-formulario" onSubmit={guardar}>
        <Campo etiqueta="Nombre o nickname de Bandai" required data-foco {...campo("nombre")} />
        <Campo etiqueta="Bandai ID (opcional)" {...campo("bandaiId")} />
        <Campo etiqueta="Teléfono (opcional)" type="tel" {...campo("telefono")} />
        <Campo etiqueta="Correo (opcional)" type="email" {...campo("email")} />
        <Campo etiqueta="Pago" como="select" {...campo("pago")}>
          <option value="">Marcarlo después</option>
          <option value="pagado">Pagó completo ({pesos(costo)})</option>
          <option value="abono">Abonó una parte</option>
          <option value="debe">Debe</option>
        </Campo>
        {form.pago === "abono" && <Campo etiqueta="Cuánto abonó (COP)" type="number" min="0" required error={error} {...campo("abono")} />}
        <Campo etiqueta="Mazo (opcional)" {...campo("deck")} />
        <Campo etiqueta="Puesto final (si ya terminó)" type="number" min="1" {...campo("puesto")} />
        <Campo etiqueta="Victorias" ayuda="Cada victoria da 1 CC Coin." type="number" min="0" {...campo("wins")} />
        <Campo etiqueta="Premio (opcional)" {...campo("premio")} />
        <Campo etiqueta="Notas (opcional)" {...campo("notas")} />
      </form>
    </Modal>
  );
}
