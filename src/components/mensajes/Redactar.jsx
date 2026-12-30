import { Mail, Send } from "lucide-react";
import { generarMailtoUrl } from "../../lib/notificaciones.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Mensaje from "./Mensaje.jsx";

const DESTINOS = [
  ["todos", "Todos los clientes"],
  ["torneos", "Jugadores de torneos"],
  ["pedidos", "Clientes con pedidos"],
  ["especifico", "Una sola persona"],
];

export default function Redactar({ campos, clientes, enviando, exito, error, onEnviar }) {
  const v = (id) => campos[id][0];
  const de = (id) => ({ value: v(id), onChange: (e) => campos[id][1](e.target.value) });
  const unaPersona = v("destino") === "especifico";
  const para = unaPersona ? v("correo") || "Falta el correo" : DESTINOS.find(([id]) => id === v("destino"))?.[1];
  const titulo = v("titulo") || "Título del mensaje";
  const mensaje = v("mensaje") || "Aquí verás el mensaje mientras lo escribes.";

  return (
    <div className="escribir">
      <form className="cuenta-panel escribir-formulario" onSubmit={onEnviar}>
        <fieldset className="escribir-destinos">
          <legend className="ui-campo-etiqueta">Para</legend>
          {DESTINOS.map(([id, texto]) => (
            <label key={id}>
              <input type="radio" name="destinatarioTipo" checked={v("destino") === id} {...de("destino")} value={id} />
              {texto}
            </label>
          ))}
        </fieldset>
        {unaPersona && (
          <div className="ui-dos">
            <Campo etiqueta="Cliente registrado" como="select" {...de("correo")}>
              <option value="">Elige un cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.email}>{c.nombre} ({c.nickname ? `@${c.nickname}, ` : ""}{c.email})</option>
              ))}
            </Campo>
            <Campo etiqueta="O escribe el correo" type="email" placeholder="cliente@gmail.com" {...de("correo")} />
          </div>
        )}
        <div className="ui-dos">
          <Campo etiqueta="Llega por" como="select" {...de("canal")}>
            <option value="ambos">Perfil y correo</option>
            <option value="correo">Solo correo</option>
            <option value="plataforma">Solo perfil</option>
          </Campo>
          <Campo etiqueta="Tema" como="select" {...de("categoria")}>
            <option value="general">Aviso</option>
            <option value="torneo">Torneo</option>
            <option value="pedido">Pedido</option>
            <option value="preventa">Preventa</option>
            <option value="promo">Promoción</option>
          </Campo>
        </div>
        <Campo etiqueta="Título" required {...de("titulo")} />
        <Campo etiqueta="Mensaje" como="textarea" rows={6} required {...de("mensaje")} />
        <div className="ui-dos">
          <Campo etiqueta="Enlace (opcional)" placeholder="/torneos" {...de("enlace")} />
          <Campo etiqueta="Texto del enlace" {...de("enlaceTexto")} />
        </div>
        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
        {exito && <p className="ui-mensaje-ok" role="status">{exito}</p>}
        <div className="escribir-acciones">
          <Boton type="submit" disabled={enviando}>
            <Send size={18} aria-hidden="true" /> {enviando ? "Enviando…" : "Enviar mensaje"}
          </Boton>
          {unaPersona && v("correo") && (
            <Boton
              como="a"
              variante="secundario"
              href={generarMailtoUrl({ email: v("correo"), asunto: v("titulo"), mensaje: v("mensaje") })}
              target="_blank"
              rel="noreferrer"
            >
              <Mail size={18} aria-hidden="true" /> Abrir en mi correo
            </Boton>
          )}
        </div>
      </form>

      <aside className="escribir-muestra" aria-label="Así se verá">
        {v("canal") !== "correo" && (
          <>
            <h2>En el perfil</h2>
            <div className="mensajes-lista">
              <Mensaje titulo={titulo} mensaje={mensaje} categoria={v("categoria")} enlace={v("enlace")} enlaceTexto={v("enlaceTexto")} />
            </div>
          </>
        )}
        {v("canal") !== "plataforma" && (
          <>
            <h2>En el correo</h2>
            <div className="cuenta-panel">
              <dl>
                <div><dt>De</dt><dd>CapsuleCorp Gaming (ccshop2026@gmail.com)</dd></div>
                <div><dt>Para</dt><dd>{para}</dd></div>
                <div><dt>Asunto</dt><dd>{titulo}</dd></div>
              </dl>
              <p className="mensaje-texto">{mensaje}</p>
              {v("enlace") && <span className="mensaje-enlace">{v("enlaceTexto") || "Ver detalles"}</span>}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
