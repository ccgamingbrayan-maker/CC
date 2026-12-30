import { Copy, RefreshCw, Send } from "lucide-react";
import Cargando from "../Cargando.jsx";
import Boton from "../ui/Boton.jsx";
import Etiqueta from "../ui/Etiqueta.jsx";

const CANALES = { correo: "Correo", plataforma: "Perfil" };
const GRUPOS = { todos: "Todos los clientes", torneos: "Jugadores de torneos", pedidos: "Clientes con pedidos" };

const fechaDe = (f) =>
  f ? new Date(f).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }) : "Fecha reciente";

export default function Enviados({ mensajes, cargando, onActualizar, onUsar, onEscribir }) {
  if (cargando) return <Cargando texto="Cargando los mensajes enviados…" />;

  if (mensajes.length === 0) {
    return (
      <div className="cuenta-panel cuenta-vacia enviados-vacio">
        <Send size={40} aria-hidden="true" />
        <h2>Todavía no has enviado mensajes</h2>
        <Boton onClick={onEscribir}>Escribir el primero</Boton>
      </div>
    );
  }

  return (
    <>
      <div className="enviados-barra">
        <Boton variante="secundario" onClick={onActualizar}>
          <RefreshCw size={18} aria-hidden="true" /> Actualizar
        </Boton>
      </div>
      {mensajes.map((m) => (
        <article key={m.id} className="cuenta-panel enviado">
          <header className="cuenta-cabeza">
            <div>
              <h2>{m.titulo || m.asunto}</h2>
              <p className="cuenta-nota">Para: {m.destinatario_email || GRUPOS[m.destinatario_tipo] || "Grupo de clientes"}</p>
              <p className="cuenta-nota">{fechaDe(m.creado_en)}</p>
            </div>
            <Etiqueta>{CANALES[m.canal] ?? "Perfil y correo"}</Etiqueta>
          </header>
          <p className="mensaje-texto">{m.mensaje}</p>
          <div className="mensaje-pie">
            {m.correo_enviado && <Etiqueta tono="ok">Correo enviado</Etiqueta>}
            {m.enlace && <span className="cuenta-nota">Enlace: {m.enlace}</span>}
            <Boton variante="secundario" onClick={() => onUsar(m)}>
              <Copy size={18} aria-hidden="true" /> Usar de nuevo
            </Boton>
          </div>
        </article>
      ))}
    </>
  );
}
