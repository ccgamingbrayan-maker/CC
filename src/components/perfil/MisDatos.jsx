import { useState } from "react";
import { supabase } from "../../lib/supabase.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";

export default function MisDatos({ user }) {
  return (
    <section className="cuenta-seccion">
      <h1>Mis datos</h1>
      <DatosUsuario user={user} />
      <CambiarPassword />
    </section>
  );
}

function Avisos({ error, mensaje }) {
  if (error) return <p className="ui-mensaje-mal" role="alert">{error}</p>;
  return mensaje ? <p className="ui-mensaje-ok" role="status">{mensaje}</p> : null;
}

function DatosUsuario({ user }) {
  const [nombre, setNombre] = useState(user.user_metadata?.nombre ?? "");
  const [nickname, setNickname] = useState(user.user_metadata?.nickname ?? "");
  const [telefono, setTelefono] = useState(user.user_metadata?.telefono ?? "");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  async function guardar(e) {
    e.preventDefault();
    setMensaje("");
    setError("");
    if (nombre.trim().length < 3) return setError("El nombre debe tener al menos 3 caracteres.");
    if (!nickname.trim()) return setError("Escribe tu nickname de Bandai TCG+ para enlazar tus torneos.");

    setGuardando(true);
    const { error: fallo } = await supabase.auth.updateUser({
      data: { nombre: nombre.trim(), nickname: nickname.trim(), telefono: telefono.trim() },
    });
    setGuardando(false);
    if (fallo) setError("No se pudieron guardar los datos. " + fallo.message);
    else setMensaje("Datos guardados.");
  }

  return (
    <div className="cuenta-panel">
      <h2>Datos personales</h2>
      <form onSubmit={guardar}>
        <Campo etiqueta="Correo" ayuda="El correo no se puede cambiar." type="email" value={user.email} disabled />
        <div className="ui-dos">
          <Campo etiqueta="Nombre completo" autoComplete="name" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <Campo etiqueta="Teléfono" type="tel" autoComplete="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        </div>
        <Campo
          etiqueta="Nickname de Bandai TCG+"
          ayuda="Escríbelo igual que en Bandai TCG+ para enlazar tus torneos."
          autoComplete="off"
          required
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
        />
        <Avisos error={error} mensaje={mensaje} />
        <Boton type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Guardar cambios"}</Boton>
      </form>
    </div>
  );
}

function CambiarPassword() {
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  async function cambiar(e) {
    e.preventDefault();
    setMensaje("");
    setError("");
    if (nueva !== confirmar) return setError("Las contraseñas no coinciden.");

    setEnviando(true);
    const { error: fallo } = await supabase.auth.updateUser({ password: nueva });
    setEnviando(false);
    if (fallo) return setError("No se pudo cambiar la contraseña. " + fallo.message);
    setMensaje("Contraseña cambiada.");
    setNueva("");
    setConfirmar("");
  }

  return (
    <div className="cuenta-panel">
      <h2>Contraseña</h2>
      <form onSubmit={cambiar}>
        <div className="ui-dos">
          <Campo etiqueta="Nueva contraseña" ayuda="Mínimo 6 caracteres" type="password" autoComplete="new-password" minLength={6} required value={nueva} onChange={(e) => setNueva(e.target.value)} />
          <Campo etiqueta="Repite la contraseña" type="password" autoComplete="new-password" minLength={6} required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
        </div>
        <Avisos error={error} mensaje={mensaje} />
        <Boton type="submit" variante="secundario" disabled={enviando}>{enviando ? "Cambiando…" : "Cambiar contraseña"}</Boton>
      </form>
    </div>
  );
}
