import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/AuthContext.jsx";
import Acceso from "../components/Acceso.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";
import Casilla from "../components/ui/Casilla.jsx";
import Pestanas from "../components/ui/Pestanas.jsx";
import { VERSION_LEGAL } from "../lib/legal.js";

const TITULOS = { login: "Entra a tu cuenta", registro: "Crea tu cuenta", recuperar: "Recupera tu contraseña" };
const BOTONES = { login: "Entrar", registro: "Crear cuenta", recuperar: "Enviar enlace" };

export default function Login() {
  const {
    user,
    esAdmin,
    cargando,
    recuperacionPassword,
    login,
    registro,
    recuperarPassword,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [modo, setModo] = useState(
    location.state?.modo === "registro" ? "registro" : "login"
  );
  // A donde volver tras iniciar sesión (ej: "/checkout" si venía de pagar).
  const redirect = location.state?.redirect;
  const [nombre, setNombre] = useState("");
  const [nickname, setNickname] = useState("");
  const [telefono, setTelefono] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [edad, setEdad] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Si ya hay sesión: el admin va al panel y el usuario normal al home.
  useEffect(() => {
    if (cargando || recuperacionPassword || !user) return;
    navigate(esAdmin ? "/admin/inventario" : redirect || "/", { replace: true });
  }, [cargando, recuperacionPassword, user, esAdmin, redirect, navigate]);

  function cambiarModo(nuevo) {
    setModo(nuevo);
    setError("");
    setMensaje("");
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setMensaje("");

    if (modo === "recuperar") {
      setEnviando(true);
      try {
        const { error } = await recuperarPassword(email.trim());
        if (error) {
          setError("No se pudo enviar el enlace. " + error.message);
        } else {
          setMensaje(
            "Si existe una cuenta con ese correo, recibirás un enlace para cambiar la contraseña."
          );
        }
      } catch (err) {
        setError("No se pudo enviar el enlace. " + err.message);
      } finally {
        setEnviando(false);
      }
      return;
    }

    if (modo === "registro") {
      if (nombre.trim().length < 3) {
        setError("Escribe tu nombre completo.");
        return;
      }
      if (!nickname.trim()) {
        setError("Escribe tu nickname de Bandai TCG+, el mismo que usas en los torneos.");
        return;
      }
      if (password !== confirmar) {
        setError("Las contraseñas no coinciden.");
        return;
      }
      if (!acepta || !edad) {
        setError("Marca las dos casillas para crear tu cuenta.");
        return;
      }
      setEnviando(true);
      const { error } = await registro(email.trim(), password, {
        nombre: nombre.trim(),
        nickname: nickname.trim(),
        telefono: telefono.trim(),
        politica_version: VERSION_LEGAL,
      });
      setEnviando(false);
      if (error) {
        setError("No se pudo crear la cuenta. " + (error.message ?? ""));
      } else {
        setMensaje(
          "Cuenta creada. Si no entras automáticamente, revisa tu correo para confirmarla."
        );
      }
      return;
    }

    setEnviando(true);
    const { error } = await login(email.trim(), password);
    setEnviando(false);
    if (error) {
      setError("No se pudo iniciar sesión. Revisa tu correo y contraseña.");
    }
    // La redirección la hace el useEffect cuando se actualiza la sesión.
  }

  const esRegistro = modo === "registro";
  const esRecuperacion = modo === "recuperar";

  let texto = null;
  if (esRecuperacion) texto = "Te enviaremos un enlace para crear una contraseña nueva.";
  else if (redirect) texto = "Entra o crea tu cuenta para completar la compra. Tu carrito no se pierde.";
  else if (esRegistro) texto = "Con tu cuenta compras y ves tus torneos.";

  return (
    <Acceso titulo={TITULOS[modo]} texto={texto}>
      {!esRecuperacion && (
        <Pestanas
          etiqueta="Entrar o crear cuenta"
          opciones={[{ id: "login", texto: "Iniciar sesión" }, { id: "registro", texto: "Crear cuenta" }]}
          activa={modo}
          onCambiar={cambiarModo}
        />
      )}

      <form onSubmit={onSubmit}>
        {esRegistro && (
          <>
            <Campo etiqueta="Nombre completo" autoComplete="name" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <Campo
              etiqueta="Nickname de Bandai TCG+"
              ayuda="Escríbelo igual que en Bandai TCG+ para enlazar tus torneos."
              autoComplete="off"
              required
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
            <Campo etiqueta="Teléfono (opcional)" type="tel" autoComplete="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          </>
        )}

        <Campo etiqueta="Correo" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />

        {!esRecuperacion && (
          <Campo
            etiqueta="Contraseña"
            ayuda={esRegistro ? "Mínimo 6 caracteres" : undefined}
            type="password"
            autoComplete={esRegistro ? "new-password" : "current-password"}
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}

        {esRegistro && (
          <Campo etiqueta="Repite la contraseña" type="password" autoComplete="new-password" minLength={6} required value={confirmar} onChange={(e) => setConfirmar(e.target.value)} />
        )}

        {esRegistro && (
          <>
            <Casilla required checked={acepta} onChange={(e) => setAcepta(e.target.checked)}>
              Autorizo el uso de mis datos según la <Link to="/privacidad" target="_blank">política de datos</Link> y
              acepto los <Link to="/terminos" target="_blank">términos y condiciones</Link>.
            </Casilla>
            <Casilla required checked={edad} onChange={(e) => setEdad(e.target.checked)}>
              Soy mayor de 18 años, o mi padre, madre o representante legal leyó esto y me autoriza.
            </Casilla>
          </>
        )}

        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
        {mensaje && <p className="ui-mensaje-ok" role="status">{mensaje}</p>}

        <Boton type="submit" ancho disabled={enviando}>{enviando ? "Un momento…" : BOTONES[modo]}</Boton>
      </form>

      {modo === "login" && <Boton variante="texto" onClick={() => cambiarModo("recuperar")}>¿Olvidaste tu contraseña?</Boton>}
      {esRecuperacion && <Boton variante="texto" onClick={() => cambiarModo("login")}>Volver a iniciar sesión</Boton>}
    </Acceso>
  );
}
