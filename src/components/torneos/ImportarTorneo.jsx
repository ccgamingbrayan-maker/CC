import { useMemo, useState } from "react";
import { parsearTextoBandai } from "../../lib/bandaiParser.js";
import { COSTO_INSCRIPCION_DEFECTO } from "../../lib/torneos.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Modal from "../ui/Modal.jsx";
import Tabla from "../ui/Tabla.jsx";
import { JUEGOS_TORNEO, estimarReparto, fechaLocalAhora, pesos } from "./util.js";

const victorias = (p) => Math.max(0, p.wins !== undefined && p.wins !== null ? Number(p.wins) : Math.floor((Number(p.puntos) || 0) / 3));

const COLUMNAS = [
  { id: "puesto", titulo: "Puesto", celda: (p) => p.puesto || "–" },
  { id: "jugador", titulo: "Jugador", celda: (p) => <strong>{p.nickname || p.nombre}</strong> },
  { id: "bandai", titulo: "Bandai ID", celda: (p) => p.bandaiId || "–" },
  { id: "puntos", titulo: "Puntos", numero: true, celda: (p) => p.puntos ?? 0 },
  { id: "wins", titulo: "Victorias", numero: true, celda: victorias },
  { id: "coins", titulo: "CC Coins", numero: true, celda: victorias },
  { id: "omw", titulo: "OMW %", numero: true, celda: (p) => p.omw || "–" },
];

export default function ImportarTorneo({ destino, catalogo, ocupado, onCerrar, onImportar }) {
  const [texto, setTexto] = useState("");
  const [form, setForm] = useState(() => ({
    nombre: destino?.nombre || "",
    juego: destino?.juego || "One Piece TCG",
    fecha: fechaLocalAhora(),
    costo: String(destino?.costoInscripcion ?? COSTO_INSCRIPCION_DEFECTO),
  }));
  const campo = (id) => ({ value: form[id], onChange: (e) => setForm({ ...form, [id]: e.target.value }) });
  const detectados = useMemo(() => (texto.trim() ? parsearTextoBandai(texto) : []), [texto]);
  const costo = form.costo.trim() === "" ? COSTO_INSCRIPCION_DEFECTO : Math.max(0, Number(form.costo) || 0);
  const estimado = estimarReparto(detectados, catalogo, form.juego, costo);

  return (
    <Modal
      titulo={destino ? `Importar resultados a ${destino.nombre}` : "Importar torneo"}
      className="ui-modal-grande"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-importar" disabled={detectados.length === 0 || ocupado}>
            {ocupado ? "Guardando…" : destino ? "Actualizar torneo" : "Crear torneo"}
          </Boton>
        </>
      }
    >
      <form
        id="form-importar"
        className="tor-formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (detectados.length > 0) onImportar({ ...form, costo, detectados });
        }}
      >
        <Campo
          className="tor-ancho"
          etiqueta="Tabla de posiciones de Bandai TCG+"
          ayuda="Copia la tabla completa y pégala aquí."
          error={texto.trim() && detectados.length === 0 ? "No se encontraron jugadores en ese texto. Copia la tabla con las columnas de posición, número y nickname." : ""}
          como="textarea"
          rows={6}
          data-foco
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        {!destino && (
          <>
            <Campo etiqueta="Nombre" required {...campo("nombre")} />
            <Campo etiqueta="Juego" como="select" {...campo("juego")}>
              {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
            </Campo>
            <Campo etiqueta="Fecha y hora" type="datetime-local" required {...campo("fecha")} />
            <Campo etiqueta="Inscripción (COP)" type="number" min="0" required {...campo("costo")} />
          </>
        )}
      </form>

      {detectados.length > 0 && (
        <section className="tor-detectados">
          <h3>{detectados.length === 1 ? "1 jugador detectado" : `${detectados.length} jugadores detectados`}</h3>
          <dl className="admin-cifras">
            <div><dt>Recaudo</dt><dd>{pesos(estimado.totalInscripcionCOP)}</dd></div>
            <div><dt>CC Coins</dt><dd>{estimado.totalWins} ({pesos(estimado.montoCcCoinsCOP)})</dd></div>
            <div><dt>Pozo para premios</dt><dd>{pesos(estimado.poolRestanteCOP)}</dd></div>
          </dl>
          <Tabla descripcion="Jugadores detectados" columnas={COLUMNAS} filas={detectados.map((p, i) => ({ ...p, clave: i }))} claveFila={(p) => p.clave} />
        </section>
      )}
    </Modal>
  );
}
