import { useState } from "react";
import { LUGAR_DEFECTO } from "../../lib/torneos.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Modal from "../ui/Modal.jsx";
import { ESTADOS_TORNEO, JUEGOS_TORNEO } from "./util.js";

export default function FormularioTorneo({ torneo, ocupado, onCerrar, onGuardar }) {
  const [form, setForm] = useState(() => ({
    nombre: torneo?.nombre || "",
    juego: torneo?.juego || "One Piece TCG",
    formato: torneo?.formato || "Estándar Suizo",
    fecha: torneo?.fecha || "",
    lugar: torneo ? torneo.lugar || "" : LUGAR_DEFECTO,
    costo: String(torneo ? torneo.costoInscripcion ?? 0 : 26000),
    cupo: String(torneo?.cupoMaximo ?? 16),
    premios: torneo?.premios || "",
    gastos: String(torneo?.gastosEvento ?? 0),
    estado: torneo?.estado || "proximo",
    notas: torneo?.notas || "",
  }));
  const campo = (id) => ({ value: form[id], onChange: (e) => setForm({ ...form, [id]: e.target.value }) });

  function guardar(e) {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    onGuardar({
      nombre: form.nombre.trim(),
      juego: form.juego,
      formato: form.formato.trim(),
      fecha: form.fecha,
      lugar: form.lugar.trim(),
      costoInscripcion: Number(form.costo) || 0,
      cupoMaximo: Number(form.cupo) || 16,
      premios: form.premios.trim(),
      gastosEvento: Number(form.gastos) || 0,
      estado: form.estado,
      notas: form.notas.trim(),
    });
  }

  return (
    <Modal
      titulo={torneo ? "Editar torneo" : "Crear torneo"}
      className="ui-modal-media"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-torneo" disabled={ocupado}>{torneo ? "Guardar cambios" : "Crear torneo"}</Boton>
        </>
      }
    >
      <form id="form-torneo" className="tor-formulario" onSubmit={guardar}>
        <Campo className="tor-ancho" etiqueta="Nombre" required data-foco {...campo("nombre")} />
        <Campo etiqueta="Juego" como="select" {...campo("juego")}>
          {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
        </Campo>
        <Campo etiqueta="Estado" como="select" {...campo("estado")}>
          {Object.entries(ESTADOS_TORNEO).map(([id, [texto]]) => <option key={id} value={id}>{texto}</option>)}
        </Campo>
        <Campo etiqueta="Fecha y hora" type="datetime-local" required {...campo("fecha")} />
        <Campo etiqueta="Formato" {...campo("formato")} />
        <Campo etiqueta="Inscripción (COP)" type="number" required {...campo("costo")} />
        <Campo etiqueta="Cupo de jugadores" type="number" {...campo("cupo")} />
        <Campo className="tor-ancho" etiqueta="Lugar" required {...campo("lugar")} />
        <Campo etiqueta="Gastos del torneo (COP)" type="number" {...campo("gastos")} />
        <Campo etiqueta="Notas (opcional)" {...campo("notas")} />
      </form>
    </Modal>
  );
}
