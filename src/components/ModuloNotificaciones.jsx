import { useState, useEffect } from "react";
import {
  obtenerNotificacionesUsuario,
  marcarNotificacionLeida,
  marcarTodasNotificacionesLeidas,
  eliminarNotificacionUsuario,
  obtenerMensajesEnviadosAdmin,
  enviarMensajeAdmin,
} from "../lib/notificaciones.js";
import { listarClientesCompletos } from "../lib/clientes.js";
import Pestanas from "./ui/Pestanas.jsx";
import Recibidos from "./mensajes/Recibidos.jsx";
import Redactar from "./mensajes/Redactar.jsx";
import Enviados from "./mensajes/Enviados.jsx";
import "../estilos/mensajes.css";

export default function ModuloNotificaciones({ user, esAdmin }) {
  // Pestañas internas: "bandeja" | "redactar" | "enviados"
  const [subTab, setSubTab] = useState("bandeja");

  // Estado de notificaciones recibidas
  const [notificaciones, setNotificaciones] = useState([]);
  const [cargandoNotifs, setCargandoNotifs] = useState(true);
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  const [busqueda, setBusqueda] = useState("");

  // Estado de mensajes enviados (Admin)
  const [enviados, setEnviados] = useState([]);
  const [cargandoEnviados, setCargandoEnviados] = useState(false);

  // Lista de clientes registrados para autocompletado en redacción
  const [clientesDisponibles, setClientesDisponibles] = useState([]);

  // Formulario de redacción de nuevo mensaje / correo
  const [formTitulo, setFormTitulo] = useState("");
  const [formMensaje, setFormMensaje] = useState("");
  const [formCanal, setFormCanal] = useState("ambos"); // "plataforma" | "correo" | "ambos"
  const [formCategoria, setFormCategoria] = useState("general"); // "general" | "torneo" | "pedido" | "preventa" | "promo"
  const [formDestinatarioTipo, setFormDestinatarioTipo] = useState("todos"); // "todos" | "torneos" | "pedidos" | "especifico"
  const [formDestinatarioEmail, setFormDestinatarioEmail] = useState("");
  const [formEnlace, setFormEnlace] = useState("");
  const [formEnlaceTexto, setFormEnlaceTexto] = useState("Ver detalles");
  const [enviando, setEnviando] = useState(false);
  const [alertaExito, setAlertaExito] = useState("");
  const [alertaError, setAlertaError] = useState("");

  // Cargar notificaciones al montar
  useEffect(() => {
    cargarNotificaciones();
    if (esAdmin) {
      cargarEnviados();
      cargarClientes();
    }
  }, [user?.id, esAdmin]);

  async function cargarNotificaciones() {
    setCargandoNotifs(true);
    const data = await obtenerNotificacionesUsuario(user);
    setNotificaciones(data);
    setCargandoNotifs(false);
  }

  async function cargarEnviados() {
    setCargandoEnviados(true);
    const data = await obtenerMensajesEnviadosAdmin();
    setEnviados(data);
    setCargandoEnviados(false);
  }

  async function cargarClientes() {
    try {
      setClientesDisponibles(await listarClientesCompletos());
    } catch (e) {
      setAlertaError(e.message);
    }
  }

  async function handleMarcarLeida(id) {
    const actualizadas = await marcarNotificacionLeida(id, user.id);
    setNotificaciones(actualizadas || []);
  }

  async function handleMarcarTodasLeidas() {
    const actualizadas = await marcarTodasNotificacionesLeidas(user.id);
    setNotificaciones(actualizadas || []);
  }

  async function handleEliminarNotif(id) {
    const actualizadas = await eliminarNotificacionUsuario(id, user.id);
    setNotificaciones(actualizadas || []);
  }

  async function handleEnviarMensaje(e) {
    e.preventDefault();
    setAlertaExito("");
    setAlertaError("");

    if (!formTitulo.trim()) {
      setAlertaError("Escribe el título del mensaje.");
      return;
    }
    if (!formMensaje.trim()) {
      setAlertaError("Escribe el mensaje.");
      return;
    }
    if (formDestinatarioTipo === "especifico" && !formDestinatarioEmail.trim()) {
      setAlertaError("Elige un cliente o escribe su correo.");
      return;
    }

    setEnviando(true);
    try {
      const res = await enviarMensajeAdmin({
        titulo: formTitulo,
        mensaje: formMensaje,
        canal: formCanal,
        categoria: formCategoria,
        destinatarioTipo: formDestinatarioTipo,
        destinatarioEmail: formDestinatarioEmail,
        enlace: formEnlace,
        enlaceTexto: formEnlaceTexto,
        adminUser: user,
      });

      setAlertaExito(
        res.mensaje || "Mensaje enviado."
      );

      // Limpiar formulario
      setFormTitulo("");
      setFormMensaje("");
      setFormEnlace("");
      setFormDestinatarioEmail("");

      // Recargar enviados y bandeja
      await cargarEnviados();
      await cargarNotificaciones();
    } catch (err) {
      console.error("Error al enviar mensaje:", err);
      setAlertaError(err.message || "No se pudo enviar el mensaje.");
    } finally {
      setEnviando(false);
    }
  }

  function usarComoPlantilla(msg) {
    setFormTitulo(msg.titulo || msg.asunto || "");
    setFormMensaje(msg.mensaje || "");
    setFormCanal(msg.canal || "ambos");
    setFormCategoria(msg.categoria || "general");
    setFormDestinatarioTipo(msg.destinatario_tipo || "todos");
    setFormDestinatarioEmail(msg.destinatario_email && msg.destinatario_email !== "Todos los clientes" ? msg.destinatario_email : "");
    setFormEnlace(msg.enlace || "");
    setFormEnlaceTexto(msg.enlace_texto || "Ver detalles");
    setSubTab("redactar");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Filtrado de la bandeja de entrada
  const notificacionesFiltradas = notificaciones.filter((n) => {
    if (filtroCategoria === "sin_leer" && n.leido) return false;
    if (filtroCategoria !== "todas" && filtroCategoria !== "sin_leer" && n.categoria !== filtroCategoria) {
      return false;
    }
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase().trim();
      const match =
        (n.titulo || "").toLowerCase().includes(q) ||
        (n.mensaje || "").toLowerCase().includes(q) ||
        (n.categoria || "").toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const totalNoLeidas = notificaciones.filter((n) => !n.leido).length;

  const campos = {
    titulo: [formTitulo, setFormTitulo],
    mensaje: [formMensaje, setFormMensaje],
    canal: [formCanal, setFormCanal],
    categoria: [formCategoria, setFormCategoria],
    destino: [formDestinatarioTipo, setFormDestinatarioTipo],
    correo: [formDestinatarioEmail, setFormDestinatarioEmail],
    enlace: [formEnlace, setFormEnlace],
    enlaceTexto: [formEnlaceTexto, setFormEnlaceTexto],
  };

  return (
    <section className="cuenta-seccion">
      <h1>Mensajes</h1>
      {esAdmin && (
        <Pestanas
          etiqueta="Mensajes"
          activa={subTab}
          onCambiar={setSubTab}
          opciones={[
            { id: "bandeja", texto: `Recibidos (${notificaciones.length})` },
            { id: "redactar", texto: "Escribir" },
            { id: "enviados", texto: `Enviados (${enviados.length})` },
          ]}
        />
      )}

      {subTab === "bandeja" && (
        <Recibidos
          mensajes={notificaciones}
          visibles={notificacionesFiltradas}
          cargando={cargandoNotifs}
          sinLeer={totalNoLeidas}
          filtro={filtroCategoria}
          onFiltro={setFiltroCategoria}
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          onLeer={handleMarcarLeida}
          onLeerTodos={handleMarcarTodasLeidas}
          onEliminar={handleEliminarNotif}
        />
      )}
      {esAdmin && subTab === "redactar" && (
        <Redactar
          campos={campos}
          clientes={clientesDisponibles}
          enviando={enviando}
          exito={alertaExito}
          error={alertaError}
          onEnviar={handleEnviarMensaje}
        />
      )}
      {esAdmin && subTab === "enviados" && (
        <Enviados
          mensajes={enviados}
          cargando={cargandoEnviados}
          onActualizar={cargarEnviados}
          onUsar={usarComoPlantilla}
          onEscribir={() => setSubTab("redactar")}
        />
      )}
    </section>
  );
}
