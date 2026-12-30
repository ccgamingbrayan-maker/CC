import { useState, useEffect } from "react";
import { Users } from "lucide-react";
import {
  listarClientesCompletos,
  actualizarEstadoPagoCliente,
  actualizarClienteAdmin,
} from "../lib/clientes.js";
import { subirFotoCliente } from "../lib/fotosClientes.js";
import Cargando from "../components/Cargando.jsx";
import FichaCliente from "../components/clientes/FichaCliente.jsx";
import Foto from "../components/clientes/Foto.jsx";
import "../estilos/perfil.css";
import "../estilos/admin.css";
import "../estilos/clientes.css";

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [seleccionadoId, setSeleccionadoId] = useState(null);
  const [tab, setTab] = useState("torneos");
  const [notas, setNotas] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({});

  useEffect(() => {
    cargar();
  }, []);

  async function cargar() {
    setCargando(true);
    const data = await listarClientesCompletos();
    setClientes(data);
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

  const activo = clientes.find((c) => c.id === seleccionadoId) || null;

  useEffect(() => {
    if (!activo) return;
    setNotas(activo.notasAdmin || "");
    setTab("torneos");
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
      <input
        type="search"
        className="ui-control clientes-buscar"
        aria-label="Buscar cliente"
        placeholder="Busca por nombre, nickname, correo, teléfono o Bandai ID"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />

      {cargando && clientes.length === 0 ? (
        <Cargando texto="Cargando clientes…" />
      ) : filtrados.length === 0 ? (
        <div className="admin-vacio">
          <Users size={40} aria-hidden="true" />
          <h2>{q ? "Ningún cliente coincide" : "Todavía no hay clientes"}</h2>
        </div>
      ) : (
        <ul className="clientes">
          {filtrados.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setSeleccionadoId(c.id)}>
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
          onCerrar={() => setSeleccionadoId(null)}
        />
      )}
    </section>
  );
}
