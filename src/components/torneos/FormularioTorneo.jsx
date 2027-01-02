import { useState } from "react";
import { COSTO_INSCRIPCION_DEFECTO, LUGAR_DEFECTO, siguienteNombreTorneo } from "../../lib/torneos.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Modal from "../ui/Modal.jsx";
import { ESTADOS_TORNEO, JUEGOS_TORNEO, pesos } from "./util.js";

export default function FormularioTorneo({ torneo, torneos, catalogo, ocupado, onCerrar, onGuardar }) {
  const [form, setForm] = useState(() => ({
    juego: torneo?.juego || "One Piece TCG",
    formato: torneo?.formato || "Estándar Suizo",
    fecha: torneo?.fecha || "",
    lugar: torneo ? torneo.lugar || "" : LUGAR_DEFECTO,
    costo: String(torneo ? torneo.costoInscripcion ?? 0 : COSTO_INSCRIPCION_DEFECTO),
    cupo: String(torneo?.cupoMaximo ?? 16),
    premios: torneo?.premios || "",
    gastos: String(torneo?.gastosEvento ?? 0),
    estado: torneo?.estado || "proximo",
    notas: torneo?.notas || "",
    adicional: torneo?.premioAdicionalId || "",
  }));
  const campo = (id) => ({ value: form[id], onChange: (e) => setForm({ ...form, [id]: e.target.value }) });

  const nombre = torneo && form.juego === torneo.juego ? torneo.nombre : siguienteNombreTorneo(torneos, form.juego);

  const divisibles = catalogo.filter((p) => p.divisible && p.juego === form.juego && (p.stock > 0 || p.id === form.adicional));
  const adicional = divisibles.some((p) => p.id === form.adicional) ? form.adicional : "";

  function guardar(e) {
    e.preventDefault();
    onGuardar({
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
      premioAdicionalId: adicional || null,
    });
  }

  return (
    <Modal
      titulo={torneo ? `Editar ${nombre}` : `Crear ${nombre}`}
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
        <Campo etiqueta="Juego" como="select" data-foco {...campo("juego")}>
          {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
        </Campo>
        <Campo etiqueta="Estado" como="select" {...campo("estado")}>
          {Object.entries(ESTADOS_TORNEO).map(([id, [texto]]) => <option key={id} value={id}>{texto}</option>)}
        </Campo>
        <Campo etiqueta="Fecha y hora" type="datetime-local" required {...campo("fecha")} />
        <Campo etiqueta="Formato" {...campo("formato")} />
        <Campo etiqueta="Inscripción (COP)" type="number" required {...campo("costo")} />
        <Campo etiqueta="Cupo de jugadores" type="number" {...campo("cupo")} />
        {divisibles.length > 0 && (
          <Campo
            className="tor-ancho"
            etiqueta="Premio adicional para dividir (opcional)"
            como="select"
            ayuda="Sale del pozo, así que sube la inscripción. Se reparte por piezas: la más cara al 1° y así en orden."
            {...campo("adicional")}
            value={adicional}
          >
            <option value="">Ninguno</option>
            {divisibles.map((p) => <option key={p.id} value={p.id}>{p.nombre}, {pesos(p.valorCop)}, {p.partes} piezas</option>)}
          </Campo>
        )}
        <Campo className="tor-ancho" etiqueta="Lugar" required {...campo("lugar")} />
        <Campo etiqueta="Gastos del torneo (COP)" type="number" {...campo("gastos")} />
        <Campo etiqueta="Notas (opcional)" {...campo("notas")} />
      </form>
    </Modal>
  );
}
