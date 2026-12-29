import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useAuth } from "../lib/AuthContext.jsx";
import Acceso from "../components/Acceso.jsx";
import Cargando from "../components/Cargando.jsx";
import Boton from "../components/ui/Boton.jsx";

export default function ConfirmarCuenta() {
  const { user, cargando } = useAuth();
  const [errorMensaje, setErrorMensaje] = useState("");
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    // 1. Revisar si Supabase envió algún error en el hash (#error=...&error_description=...) o en la query (?error=...)
    const hash = window.location.hash ? window.location.hash.substring(1) : "";
    const search = window.location.search ? window.location.search.substring(1) : "";
    const params = new URLSearchParams(hash || search);

    const error = params.get("error");
    const errorDescription = params.get("error_description");

    if (error || errorDescription) {
      setVerificando(false);
      setErrorMensaje(
        errorDescription
          ? decodeURIComponent(errorDescription.replace(/\+/g, " "))
          : "El enlace de verificación no es válido o ya ha expirado."
      );
      return;
    }

    // 2. Dar un momento a que Supabase auth procese la sesión si venía en el hash
    const timer = setTimeout(() => {
      setVerificando(false);
    }, 1200);

    return () => clearTimeout(timer);
  }, []);

  if (cargando || verificando) return <Cargando texto="Verificando tu cuenta…" />;

  if (errorMensaje) {
    return (
      <Acceso Icono={AlertCircle} tono="mal" titulo="No pudimos verificar tu correo" texto={errorMensaje}>
        <p>Si ya habías confirmado tu cuenta, entra con tu correo y contraseña.</p>
        <Boton como={Link} ancho to="/login">Ir a iniciar sesión</Boton>
        <Boton como={Link} variante="secundario" ancho to="/">Volver a la tienda</Boton>
      </Acceso>
    );
  }

  const nombre = user?.user_metadata?.nombre || user?.email?.split("@")[0];

  return (
    <Acceso
      Icono={CheckCircle2}
      tono="ok"
      titulo="Correo verificado"
      texto={`${nombre ? `Hola, ${nombre}. ` : ""}Tu cuenta está activa y ya puedes comprar en la tienda.`}
    >
      <Boton como={Link} ancho to="/">Explorar la tienda</Boton>
      <Boton como={Link} variante="secundario" ancho to="/perfil">Ver mi perfil</Boton>
    </Acceso>
  );
}
