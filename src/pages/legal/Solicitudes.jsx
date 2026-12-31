import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../lib/AuthContext.jsx";
import { TIPOS_SOLICITUD, fechaLimite, tipoSolicitud } from "../../lib/legal.js";
import { supabase } from "../../lib/supabase.js";
import Boton from "../../components/ui/Boton.jsx";
import Campo from "../../components/ui/Campo.jsx";
import Casilla from "../../components/ui/Casilla.jsx";
import Etiqueta from "../../components/ui/Etiqueta.jsx";
import { Marco, Sic } from "./Marco.jsx";

const fecha = (f) => new Date(f).toLocaleDateString("es-CO", { dateStyle: "long" });

export default function Solicitudes() {
  const { user } = useAuth();
  return (
    <Marco>
      <Nueva key={user?.id ?? "visitante"} user={user} />
      <Seguimiento />
    </Marco>
  );
}

function Nueva({ user }) {
  const [form, setForm] = useState({
    tipo: "peticion", nombre: user?.user_metadata?.nombre ?? "", correo: user?.email ?? "",
    telefono: user?.user_metadata?.telefono ?? "", pedido: "", detalle: "",
  });
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [enviada, setEnviada] = useState(null);
  const de = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  async function enviar(e) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    const { data, error: fallo } = await supabase.rpc("crear_solicitud", {
      p_tipo: form.tipo, p_nombre: form.nombre, p_correo: form.correo,
      p_telefono: form.telefono, p_pedido: form.pedido, p_detalle: form.detalle,
    });
    setEnviando(false);
    if (fallo || !data) return setError(fallo?.message || "No se pudo enviar. Intenta de nuevo o escríbenos por WhatsApp.");
    setEnviada({ radicado: data, correo: form.correo.trim(), limite: fechaLimite(new Date(), tipoSolicitud(form.tipo).dias) });
  }

  if (enviada) {
    return (
      <section className="legal-panel" role="status">
        <h1>Recibimos tu solicitud</h1>
        <p className="legal-radicado">{enviada.radicado}</p>
        <p>
          Este es tu número de radicado. Guárdalo: con él y tu correo ({enviada.correo}) ves la respuesta aquí abajo.
          Te respondemos a más tardar el {fecha(enviada.limite)}, sin contar festivos.
        </p>
      </section>
    );
  }

  return (
    <section className="legal-panel">
      <h1>Solicitudes</h1>
      <p className="legal-fecha">Preguntas, quejas, devoluciones, garantías y datos personales.</p>
      <form onSubmit={enviar}>
        <Campo etiqueta="Qué necesitas" como="select" {...de("tipo")}>
          {TIPOS_SOLICITUD.map((t) => <option key={t.id} value={t.id}>{t.texto}</option>)}
        </Campo>
        <div className="ui-dos">
          <Campo etiqueta="Nombre completo" required minLength={3} maxLength={120} autoComplete="name" {...de("nombre")} />
          <Campo etiqueta="Correo" type="email" required maxLength={160} autoComplete="email" {...de("correo")} />
          <Campo etiqueta="Teléfono (opcional)" type="tel" maxLength={20} autoComplete="tel" {...de("telefono")} />
          <Campo etiqueta="Número de pedido (opcional)" inputMode="numeric" maxLength={20} {...de("pedido")} />
        </div>
        <Campo etiqueta="Cuéntanos qué pasó" como="textarea" rows={5} required minLength={10} maxLength={2000} {...de("detalle")} />
        <Casilla required checked={acepta} onChange={(e) => setAcepta(e.target.checked)}>
          Autorizo el uso de mis datos para responder esta solicitud, según la <Link to="/privacidad" target="_blank">política de datos</Link>.
        </Casilla>
        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
        <Boton type="submit" disabled={enviando}>{enviando ? "Enviando…" : "Enviar solicitud"}</Boton>
      </form>
    </section>
  );
}

function Seguimiento() {
  const [radicado, setRadicado] = useState("");
  const [correo, setCorreo] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState("");
  const [encontrada, setEncontrada] = useState(null);

  async function buscar(e) {
    e.preventDefault();
    setError("");
    setEncontrada(null);
    setBuscando(true);
    const { data, error: fallo } = await supabase.rpc("consultar_solicitud", { p_radicado: radicado, p_correo: correo });
    setBuscando(false);
    if (fallo) return setError("No se pudo consultar. Intenta de nuevo.");
    if (!data?.length) return setError("No encontramos esa solicitud. Revisa el radicado y el correo.");
    setEncontrada(data[0]);
  }

  return (
    <section className="legal-panel">
      <h2>Consultar una solicitud</h2>
      <form onSubmit={buscar}>
        <div className="ui-dos">
          <Campo etiqueta="Número de radicado" required autoComplete="off" value={radicado} onChange={(e) => setRadicado(e.target.value)} />
          <Campo etiqueta="Correo que usaste" type="email" required autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </div>
        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
        <Boton type="submit" variante="secundario" disabled={buscando}>{buscando ? "Buscando…" : "Consultar"}</Boton>
      </form>
      {encontrada && (
        <div className="legal-respuesta" role="status">
          <Etiqueta tono={encontrada.estado === "respondida" ? "ok" : "aviso"}>
            {encontrada.estado === "respondida" ? "Respondida" : "En trámite"}
          </Etiqueta>
          <p>{tipoSolicitud(encontrada.tipo).texto}, recibida el {fecha(encontrada.creado_en)}.</p>
          {encontrada.respuesta && <p>{encontrada.respuesta}</p>}
        </div>
      )}
      <p className="legal-fecha">Si no quedas conforme con la respuesta, puedes acudir a la <Sic />.</p>
    </section>
  );
}
