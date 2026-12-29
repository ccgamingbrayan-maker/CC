import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useAuth } from "../lib/AuthContext.jsx";
import Acceso from "../components/Acceso.jsx";
import Cargando from "../components/Cargando.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";

export default function RestablecerClave() {
  const { cargando, recuperacionPassword, actualizarPassword, finalizarRecuperacionPassword } = useAuth();
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [actualizada, setActualizada] = useState(false);
  const [error, setError] = useState("");

  async function cambiarPassword(e) {
    e.preventDefault();
    setError("");
    if (nueva !== confirmar) return setError("Las contraseñas no coinciden.");

    setEnviando(true);
    try {
      const { error: fallo } = await actualizarPassword(nueva);
      if (fallo) {
        setError("No se pudo actualizar la contraseña. " + fallo.message);
      } else {
        finalizarRecuperacionPassword();
        setActualizada(true);
      }
    } catch (err) {
      setError("No se pudo actualizar la contraseña. " + err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return <Cargando texto="Verificando el enlace…" />;

  if (actualizada) {
    return (
      <Acceso Icono={CheckCircle2} tono="ok" titulo="Contraseña actualizada" texto="Ya puedes usar tu nueva contraseña.">
        <Boton como={Link} ancho to="/perfil">Continuar</Boton>
      </Acceso>
    );
  }

  if (!recuperacionPassword) {
    return (
      <Acceso Icono={AlertCircle} tono="mal" titulo="Enlace no válido" texto="Este enlace venció o ya se usó. Pide uno nuevo desde el inicio de sesión.">
        <Boton como={Link} ancho to="/login">Ir a iniciar sesión</Boton>
      </Acceso>
    );
  }

  return (
    <Acceso titulo="Crea una contraseña nueva">
      <form onSubmit={cambiarPassword}>
        <Campo etiqueta="Nueva contraseña" ayuda="Mínimo 6 caracteres" type="password" autoComplete="new-password" minLength={6} required value={nueva} onChange={(e) => setNueva(e.target.value)} />
        <Campo etiqueta="Repite la contraseña" type="password" autoComplete="new-password" minLength={6} required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
        <Boton type="submit" ancho disabled={enviando}>{enviando ? "Guardando…" : "Cambiar contraseña"}</Boton>
      </form>
    </Acceso>
  );
}
