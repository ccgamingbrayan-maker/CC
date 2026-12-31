import { useEffect, useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { parsearTextoBandai } from "../../lib/bandaiParser.js";
import { buscarConocido, crearFila, leerPosiciones } from "../../lib/capturaTorneo.js";
import { COSTO_INSCRIPCION_DEFECTO, listarJugadoresConocidos, siguienteNombreTorneo } from "../../lib/torneos.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Etiqueta from "../ui/Etiqueta.jsx";
import Modal from "../ui/Modal.jsx";
import Tabla from "../ui/Tabla.jsx";
import { JUEGOS_TORNEO, estimarReparto, fechaLocalAhora, pesos } from "./util.js";

const conClave = (filas) => filas.map((f) => ({ ...f, clave: crypto.randomUUID() }));

export default function ImportarTorneo({ destino, torneos, catalogo, ocupado, onCerrar, onImportar }) {
  const [texto, setTexto] = useState("");
  const [filas, setFilas] = useState([]);
  const [conocidos, setConocidos] = useState([]);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(() => ({
    juego: destino?.juego || "One Piece TCG",
    fecha: fechaLocalAhora(),
    costo: String(destino?.costoInscripcion ?? COSTO_INSCRIPCION_DEFECTO),
  }));
  const campo = (id) => ({ value: form[id], onChange: (e) => setForm({ ...form, [id]: e.target.value }) });
  const costo = form.costo.trim() === "" ? COSTO_INSCRIPCION_DEFECTO : Math.max(0, Number(form.costo) || 0);
  const estimado = estimarReparto(filas, catalogo, form.juego, costo);
  const nombre = destino?.nombre || siguienteNombreTorneo(torneos, form.juego);

  // Sin la lista de registrados la captura igual se lee, solo que sin corregir nombres.
  const pedido = useRef(null);
  pedido.current ??= listarJugadoresConocidos().catch(() => []);
  useEffect(() => {
    let abierto = true;
    pedido.current.then((lista) => abierto && setConocidos(lista));
    return () => { abierto = false; };
  }, []);

  async function leer(archivos) {
    const imagenes = [...archivos].filter((a) => a.type.startsWith("image/"));
    if (imagenes.length === 0 || leyendo) return;
    setLeyendo(true);
    setError("");
    try {
      const { leerFilasDeCaptura } = await import("../../lib/leerCaptura.js");
      const leidas = [];
      for (const imagen of imagenes) leidas.push(...await leerFilasDeCaptura(imagen));
      const nuevas = leerPosiciones(leidas, await pedido.current);
      if (nuevas.length === 0) throw new Error("No se encontraron jugadores en la imagen. Usa una captura nítida donde se vean el puesto, el nombre y los puntos.");
      // Otra captura del mismo torneo suma los jugadores que faltaban.
      setFilas((antes) => [
        ...antes,
        ...conClave(nuevas.filter((n) => !antes.some((a) => a.nickname.toLowerCase() === n.nickname.toLowerCase()))),
      ].sort((a, b) => Number(a.puesto) - Number(b.puesto)));
    } catch (e) {
      setError(e?.message || "No se pudo leer la imagen.");
    }
    setLeyendo(false);
  }

  const ultimoLeer = useRef(leer);
  useEffect(() => { ultimoLeer.current = leer; });
  useEffect(() => {
    const pegar = (e) => {
      const archivos = [...(e.clipboardData?.files || [])];
      if (!archivos.some((a) => a.type.startsWith("image/"))) return;
      e.preventDefault();
      ultimoLeer.current(archivos);
    };
    document.addEventListener("paste", pegar);
    return () => document.removeEventListener("paste", pegar);
  }, []);

  const cambiar = (clave, cambio) => setFilas((antes) => antes.map((f) => (
    f.clave === clave ? { ...f, ...crearFila({ ...f, ...cambio }), dudoso: f.dudoso && !("puntos" in cambio) } : f
  )));
  const esNuevo = (f) => conocidos.length > 0 && !buscarConocido(conocidos, f);
  const dudosos = filas.filter((f) => f.dudoso).length;
  const sinNombre = filas.some((f) => !f.nickname.trim());
  const puestos = filas.map((f) => f.puesto);
  const repetidos = [...new Set(puestos.filter((p, i) => p && puestos.indexOf(p) !== i))];

  const entrada = (id, etiqueta, extra) => (f) => (
    <input
      className="ui-control tor-celda"
      aria-label={`${etiqueta} de ${f.nickname || "jugador"}`}
      value={f[id]}
      onChange={(e) => cambiar(f.clave, { [id]: e.target.value })}
      {...extra}
    />
  );
  const COLUMNAS = [
    { id: "puesto", titulo: "Puesto", celda: entrada("puesto", "Puesto", { type: "number", min: 1 }) },
    {
      id: "jugador",
      titulo: "Jugador",
      celda: (f) => (
        <span className="tor-leido">
          {entrada("nickname", "Nombre", { className: "ui-control tor-celda tor-celda-nombre" })(f)}
          {esNuevo(f) && <Etiqueta tono="aviso">Nuevo</Etiqueta>}
        </span>
      ),
    },
    { id: "bandai", titulo: "Bandai ID", celda: (f) => f.bandaiId || "–" },
    {
      id: "puntos",
      titulo: "Puntos",
      celda: (f) => (
        <span className="tor-leido">
          {entrada("puntos", "Puntos", { type: "number", min: 0 })(f)}
          {f.dudoso && <Etiqueta tono="mal">Revisa</Etiqueta>}
        </span>
      ),
    },
    { id: "wins", titulo: "Victorias", numero: true, celda: (f) => f.wins },
    {
      id: "quitar",
      titulo: "Quitar",
      celda: (f) => (
        <Boton variante="texto" icono title="Quitar" aria-label={`Quitar a ${f.nickname || "este jugador"}`} onClick={() => setFilas((antes) => antes.filter((x) => x.clave !== f.clave))}>
          <Trash2 size={18} />
        </Boton>
      ),
    },
  ];

  return (
    <Modal
      titulo={destino ? `Importar resultados a ${nombre}` : `Importar ${nombre}`}
      className="ui-modal-grande"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" form="form-importar" disabled={filas.length === 0 || sinNombre || leyendo || ocupado}>
            {ocupado ? "Guardando…" : destino ? "Actualizar torneo" : `Crear ${nombre}`}
          </Boton>
        </>
      }
    >
      <form
        id="form-importar"
        className="tor-formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (filas.length > 0 && !sinNombre) onImportar({ ...form, costo, detectados: filas.map(({ clave: _, dudoso: __, ...f }) => ({ ...f, nickname: f.nickname.trim(), nombre: f.nickname.trim() })) });
        }}
      >
        <label
          className="tor-ancho tor-captura"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            leer(e.dataTransfer.files);
          }}
        >
          <ImageUp size={28} aria-hidden="true" />
          <strong role="status">{leyendo ? "Leyendo la captura…" : filas.length > 0 ? "Agregar otra captura" : "Sube la captura de las posiciones"}</strong>
          <span>También puedes arrastrarla o pegarla con Ctrl + V. Si no cabe en una sola, sube varias.</span>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={leyendo}
            data-foco
            onChange={(e) => {
              leer(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {error && <p className="ui-mensaje-mal tor-ancho" role="alert">{error}</p>}
        <details className="tor-ancho tor-pegar">
          <summary>Pegar la tabla como texto</summary>
          <Campo
            etiqueta="Tabla de posiciones de Bandai TCG+"
            error={texto.trim() && filas.length === 0 ? "No se encontraron jugadores en ese texto. Copia la tabla con las columnas de posición, número y nickname." : ""}
            como="textarea"
            rows={5}
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setFilas(conClave(parsearTextoBandai(e.target.value)));
            }}
          />
        </details>
        {!destino && (
          <>
            <Campo etiqueta="Juego" como="select" {...campo("juego")}>
              {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
            </Campo>
            <Campo etiqueta="Fecha y hora" type="datetime-local" required {...campo("fecha")} />
            <Campo etiqueta="Inscripción (COP)" type="number" min="0" required {...campo("costo")} />
          </>
        )}
      </form>

      {filas.length > 0 && (
        <section className="tor-detectados">
          <h3>{filas.length === 1 ? "1 jugador" : `${filas.length} jugadores`}</h3>
          <p className="cuenta-nota">Compara con la captura y corrige lo que haga falta antes de guardar. “Nuevo” es alguien que no está registrado.</p>
          {dudosos > 0 && <p className="ui-mensaje-aviso" role="status">{dudosos === 1 ? "Los puntos de 1 jugador no se leyeron bien" : `Los puntos de ${dudosos} jugadores no se leyeron bien`}. Escríbelos en las filas marcadas con “Revisa”.</p>}
          {repetidos.length > 0 && <p className="ui-mensaje-aviso" role="status">Hay más de un jugador en el puesto {repetidos.join(", ")}.</p>}
          <Tabla descripcion="Jugadores leídos" columnas={COLUMNAS} filas={filas} claveFila={(f) => f.clave} />
          <dl className="admin-cifras">
            <div><dt>Recaudo</dt><dd>{pesos(estimado.totalInscripcionCOP)}</dd></div>
            <div><dt>CC Coins</dt><dd>{estimado.totalWins} ({pesos(estimado.montoCcCoinsCOP)})</dd></div>
            <div><dt>Pozo para premios</dt><dd>{pesos(estimado.poolRestanteCOP)}</dd></div>
          </dl>
        </section>
      )}
    </Modal>
  );
}
