import { useState, useEffect } from "react";
import { UserPlus, Users } from "lucide-react";
import {
  listarClientesCompletos,
  actualizarEstadoPagoCliente,
  actualizarClienteAdmin,
  eliminarCliente,
} from "../lib/clientes.js";
import { crearJugador } from "../lib/cuentas.js";
import { subirFotoCliente } from "../lib/fotosClientes.js";
import Cargando from "../components/Cargando.jsx";
import FichaCliente from "../components/clientes/FichaCliente.jsx";
import Foto from "../components/clientes/Foto.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";
import Modal from "../components/ui/Modal.jsx";
import "../estilos/perfil.css";
import "../estilos/admin.css";
import "../estilos/clientes.css";
import "../estilos/cobros.css";

const NUEVO = { nombre: "", nickname: "", bandai_id: "", telefono: "", email: "" };

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [seleccionadoId, setSeleccionadoId] = useState(() => new URLSearchParams(window.location.search).get("cliente"));
  const [tab, setTab] = useState("cuenta");
  const [notas, setNotas] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({});
  const [eliminado, setEliminado] = useState("");
  const [nuevo, setNuevo] = useState(null);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState("");
  const [errorNuevo, setErrorNuevo] = useState("");

  useEffect(() => {
    cargar();
  }, []);

  async function cargar() {
    setCargando(true);
    try {
      setClientes(await listarClientesCompletos());
      setError("");
    } catch (e) {
      setError(e.message);
    }
    setCargando(false);
  }

  const q = busqueda.toLowerCase().trim();
  const filtrados = clientes.filter((c) => {
    if (!q) return true;
    return (
      (c.nombre || "").toLowerCase().includes(q) ||
      (c.nickname || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q) ||
      (c.bandaiId || "").toLowerCase().includes(q) ||
      (c.telefono || "").includes(q)
    );
  });

  const activo = clientes.find((c) => String(c.id) === String(seleccionadoId)) || null;

  useEffect(() => {
    if (!activo) return;
    setNotas(activo.notasAdmin || "");
    setTab("cuenta");
    setEditando(false);
  }, [activo?.id]);

  function aviso(texto, fallo = false) {
    setMensaje({ texto, fallo });
    setTimeout(() => setMensaje(null), 3500);
  }

  function copiar(texto) {
    if (!texto) return;
    navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  function empezarEdicion() {
    setForm({
      nombre: activo.nombre || "",
      email: activo.email || "",
      telefono: activo.telefono || "",
      bandaiId: activo.bandaiId || "",
      ciudad: activo.ciudad || "",
    });
    setEditando(true);
  }

  async function guardarDatos() {
    if (!activo) return;
    const nombre = (form.nombre || "").trim();
    if (!nombre) {
      aviso("El nombre no puede quedar vacío", true);
      return;
    }
    const ok = await actualizarClienteAdmin(activo.id, {
      nombre,
      email: form.email,
      telefono: form.telefono,
      bandaiId: form.bandaiId,
      ciudad: form.ciudad,
    });
    if (!ok) {
      aviso("No se pudo guardar. Revisa que el Bandai ID no esté repetido y que tengas sesión de admin.", true);
      return;
    }
    setEditando(false);
    await cargar();
    aviso("Datos del cliente guardados");
  }

  async function cambiarPago(torneo, estado) {
    const ok = await actualizarEstadoPagoCliente(torneo, estado);
    if (!ok) {
      aviso("No se pudo actualizar el pago", true);
      return;
    }
    await cargar();
    aviso("Estado de pago actualizado");
  }

  async function guardarNotas() {
    if (!activo) return;
    const ok = await actualizarClienteAdmin(activo.id, { notasAdmin: notas.trim() });
    if (!ok) {
      aviso("No se pudieron guardar las notas", true);
      return;
    }
    await cargar();
    aviso("Notas guardadas");
  }

  async function crear(e) {
    e.preventDefault();
    setErrorNuevo("");
    setCreando(true);
    try {
      const j = await crearJugador(nuevo);
      await cargar();
      setNuevo(null);
      setSeleccionadoId(j.id);
    } catch (err) {
      setErrorNuevo(err.message);
    }
    setCreando(false);
  }

  const deNuevo = (campo) => ({ value: nuevo[campo], onChange: (e) => setNuevo({ ...nuevo, [campo]: e.target.value }) });

  // Responde el motivo si no se pudo, para mostrarlo en la confirmación.
  async function eliminar() {
    try {
      await eliminarCliente(activo.id);
    } catch (e) {
      return e.message;
    }
    setSeleccionadoId(null);
    setEliminado(activo.nombre);
    await cargar();
    return null;
  }

  async function onFoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !activo) return;
    setSubiendo(true);
    try {
      await subirFotoCliente(activo, file);
      await cargar();
      aviso("Foto actualizada");
    } catch (err) {
      console.error(err);
      aviso("No se pudo subir la foto", true);
    }
    setSubiendo(false);
  }

  return (
    <section className="admin">
      <h1>Clientes{clientes.length > 0 && ` (${clientes.length})`}</h1>
      {error && <p className="ui-mensaje-mal admin-aviso" role="alert">{error}</p>}
      {eliminado && <p className="ui-mensaje-ok admin-aviso" role="status">Se eliminó a {eliminado}.</p>}
      <div className="clientes-barra">
        <input
          type="search"
          className="ui-control"
          aria-label="Buscar cliente"
          placeholder="Busca por nombre, nickname, correo, teléfono o Bandai ID"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <Boton variante="secundario" onClick={() => { setErrorNuevo(""); setNuevo(NUEVO); }}><UserPlus size={18} aria-hidden="true" /> Nuevo cliente</Boton>
      </div>

      {cargando && clientes.length === 0 ? (
        <Cargando texto="Cargando clientes…" />
      ) : filtrados.length === 0 ? (
        <div className="admin-vacio">
          <Users size={40} aria-hidden="true" />
          <h2>{error ? "No pudimos mostrar tus clientes" : q ? "Ningún cliente coincide" : "Todavía no hay clientes"}</h2>
        </div>
      ) : (
        <ul className="clientes">
          {filtrados.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => { setEliminado(""); setSeleccionadoId(c.id); }}>
                <Foto cliente={c} />
                <span>
                  <strong>{c.nombre}</strong>
                  {c.nickname && <span className="cuenta-nota">@{c.nickname}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {activo && (
        <FichaCliente
          cliente={activo}
          mensaje={mensaje}
          tab={tab}
          onTab={setTab}
          notas={notas}
          onNotas={setNotas}
          onGuardarNotas={guardarNotas}
          editando={editando}
          form={form}
          onForm={setForm}
          onEditar={empezarEdicion}
          onCancelarEdicion={() => setEditando(false)}
          onGuardar={guardarDatos}
          copiado={copiado}
          onCopiar={copiar}
          subiendo={subiendo}
          onFoto={onFoto}
          onPago={cambiarPago}
          onCuenta={cargar}
          onEliminar={eliminar}
          onCerrar={() => setSeleccionadoId(null)}
        />
      )}

      {nuevo && (
        <Modal
          titulo="Nuevo cliente"
          onCerrar={() => setNuevo(null)}
          pie={
            <>
              <Boton variante="secundario" onClick={() => setNuevo(null)}>Cancelar</Boton>
              <Boton type="submit" form="nuevo-cliente" disabled={creando}>{creando ? "Creando…" : "Crear cliente"}</Boton>
            </>
          }
        >
          <form id="nuevo-cliente" className="ui-formulario" onSubmit={crear}>
            {errorNuevo && <p className="ui-mensaje-mal" role="alert">{errorNuevo}</p>}
            <Campo etiqueta="Nombre" required data-foco {...deNuevo("nombre")} />
            <div className="ui-dos">
              <Campo etiqueta="Nickname (opcional)" {...deNuevo("nickname")} />
              <Campo etiqueta="Bandai ID (opcional)" {...deNuevo("bandai_id")} />
            </div>
            <Campo etiqueta="Teléfono (opcional)" type="tel" {...deNuevo("telefono")} />
            <Campo etiqueta="Correo (opcional)" type="email" ayuda="Sirve para enlazarlo con su cuenta de la página." {...deNuevo("email")} />
          </form>
        </Modal>
      )}
    </section>
  );
}
