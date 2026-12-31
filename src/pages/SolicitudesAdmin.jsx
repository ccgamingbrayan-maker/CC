import { useCallback, useEffect, useState } from "react";
import { Inbox, Mail } from "lucide-react";
import { fechaLimite, tipoSolicitud } from "../lib/legal.js";
import { supabase } from "../lib/supabase.js";
import Cargando from "../components/Cargando.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";
import Etiqueta from "../components/ui/Etiqueta.jsx";
import "../estilos/admin.css";

const FILTROS = [["recibida", "Por responder"], ["respondida", "Respondidas"]];
const fecha = (f) => new Date(f).toLocaleDateString("es-CO", { dateStyle: "medium" });

export default function SolicitudesAdmin() {
  const [lista, setLista] = useState(null);
  const [filtro, setFiltro] = useState("recibida");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargar = useCallback(async () => {
    const { data, error: fallo } = await supabase.from("solicitudes").select("*").order("creado_en", { ascending: true });
    if (fallo) setError("No se pudieron cargar las solicitudes: " + fallo.message);
    setLista(data ?? []);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function responder(s, respuesta) {
    setError("");
    setMensaje("");
    const { error: fallo } = await supabase
      .from("solicitudes")
      .update({ respuesta, estado: "respondida", respondido_en: new Date().toISOString() })
      .eq("id", s.id);
    if (fallo) return setError("No se pudo guardar la respuesta: " + fallo.message);
    setMensaje(`Respuesta guardada. ${s.nombre} la ve con su radicado.`);
    await cargar();
  }

  if (lista === null) return <Cargando texto="Cargando solicitudes…" />;
  const visibles = lista.filter((s) => s.estado === filtro);

  return (
    <section className="admin">
      <header className="admin-cabeza"><h1>Solicitudes</h1></header>

      <div className="ui-filtros" role="group" aria-label="Filtrar solicitudes">
        {FILTROS.map(([id, texto]) => (
          <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>
            {texto} ({lista.filter((s) => s.estado === id).length})
          </button>
        ))}
      </div>

      {mensaje && <p className="ui-mensaje-ok admin-aviso" role="status">{mensaje}</p>}
      {error && <p className="ui-mensaje-mal admin-aviso" role="alert">{error}</p>}

      {visibles.length === 0 ? (
        <div className="admin-vacio">
          <Inbox size={40} aria-hidden="true" />
          <h2>{filtro === "recibida" ? "No hay solicitudes por responder" : "Aún no has respondido solicitudes"}</h2>
        </div>
      ) : visibles.map((s) => <Solicitud key={s.id} s={s} onResponder={responder} />)}
    </section>
  );
}

function Solicitud({ s, onResponder }) {
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);
  const tipo = tipoSolicitud(s.tipo);
  const limite = fechaLimite(s.creado_en, tipo.dias);
  const vencida = s.estado === "recibida" && limite < new Date();

  async function guardar(e) {
    e.preventDefault();
    if (!texto.trim()) return;
    setGuardando(true);
    await onResponder(s, texto.trim());
    setGuardando(false);
  }

  return (
    <article className="pedido">
      <header>
        <h2>{tipo.texto}</h2>
        {s.estado === "recibida"
          ? <Etiqueta tono={vencida ? "mal" : "aviso"}>{vencida ? "Venció el" : "Responde antes del"} {fecha(limite)}</Etiqueta>
          : <Etiqueta tono="ok">Respondida el {fecha(s.respondido_en)}</Etiqueta>}
        <time dateTime={s.creado_en}>{fecha(s.creado_en)}</time>
      </header>

      <div className="solicitud-texto">
        <p>{s.detalle}</p>
        {s.respuesta && <><h3>Tu respuesta</h3><p>{s.respuesta}</p></>}
        {s.estado === "recibida" && (
          <form onSubmit={guardar}>
            <Campo etiqueta="Respuesta" como="textarea" rows={3} required maxLength={4000} value={texto} onChange={(e) => setTexto(e.target.value)} />
            <Boton type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Guardar respuesta"}</Boton>
          </form>
        )}
      </div>

      <dl className="pedido-datos">
        <div><dt>Radicado</dt><dd>{s.radicado}</dd></div>
        <div>
          <dt>Cliente</dt>
          <dd>{s.nombre}</dd>
          <dd>{s.correo}</dd>
          {s.telefono && <dd>{s.telefono}</dd>}
        </div>
        {s.pedido && <div><dt>Pedido</dt><dd>#{s.pedido.replace(/^#/, "")}</dd></div>}
        <div>
          <Boton como="a" variante="secundario" href={`mailto:${encodeURIComponent(s.correo)}?subject=${encodeURIComponent(`Solicitud ${s.radicado}`)}&body=${encodeURIComponent(s.respuesta ?? texto)}`}>
            <Mail size={18} aria-hidden="true" />Escribir al correo
          </Boton>
        </div>
      </dl>
    </article>
  );
}
