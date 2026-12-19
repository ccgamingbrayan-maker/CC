import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Users, Search, Trophy, Package, Layers, Phone, Mail, Copy, Check, Calendar,
  MessageCircle, Tag, X, Camera, MapPin, Award, Sparkles, Pencil,
} from "lucide-react";
import {
  listarClientesCompletos,
  actualizarEstadoPagoCliente,
  actualizarClienteAdmin,
} from "../lib/clientes.js";
import {
  cargarFotosJugadores,
  fotoDeCliente,
  subirFotoCliente,
  guardarDatosJugador,
} from "../lib/fotosClientes.js";
import "./Clientes.css";

function iniciales(c) {
  return (c.nombre || c.nickname || "CL")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const CAMPOS_EDITABLES = [
  ["nombre", "Nombre"],
  ["email", "Correo"],
  ["telefono", "Teléfono"],
  ["bandaiId", "Bandai ID"],
  ["ciudad", "Ciudad"],
];

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [fotos, setFotos] = useState({});
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [seleccionadoId, setSeleccionadoId] = useState(null);
  const [tab, setTab] = useState("torneos");
  const [notas, setNotas] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({});
  const inputFoto = useRef(null);

  useEffect(() => {
    cargar();
  }, []);

  async function cargar() {
    setCargando(true);
    const [data, mapaFotos] = await Promise.all([listarClientesCompletos(), cargarFotosJugadores()]);
    setClientes(data);
    setFotos(mapaFotos);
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
    if (!activo) return undefined;
    setNotas(activo.notasAdmin || "");
    setTab("torneos");
    setEditando(false);
    const onKey = (e) => e.key === "Escape" && setSeleccionadoId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activo?.id]);

  function aviso(texto) {
    setMensaje(texto);
    setTimeout(() => setMensaje(""), 3500);
  }

  function copiar(texto) {
    if (!texto) return;
    navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  function datosBase(extra) {
    return {
      id: activo.id,
      nombre: activo.nombre,
      nickname: activo.nickname,
      bandaiId: activo.bandaiId,
      email: activo.email,
      telefono: activo.telefono,
      rol: activo.rol,
      ciudad: activo.ciudad,
      notasAdmin: activo.notasAdmin,
      fechaRegistro: activo.fechaRegistro,
      ...extra,
    };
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
    const limpio = {
      nombre: (form.nombre || "").trim(),
      email: (form.email || "").trim(),
      telefono: (form.telefono || "").trim(),
      bandaiId: (form.bandaiId || "").trim(),
      ciudad: (form.ciudad || "").trim(),
    };
    if (!limpio.nombre) {
      aviso("El nombre no puede quedar vacío");
      return;
    }
    await actualizarClienteAdmin(activo.id, datosBase(limpio));
    await guardarDatosJugador(activo, limpio);
    setEditando(false);
    await cargar();
    aviso("Datos del cliente guardados");
  }

  async function cambiarPago(torneoId, participanteId, estado) {
    await actualizarEstadoPagoCliente(torneoId, participanteId, estado);
    await cargar();
    aviso("Estado de pago actualizado");
  }

  async function guardarNotas() {
    if (!activo) return;
    await actualizarClienteAdmin(activo.id, datosBase({ notasAdmin: notas.trim() }));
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
      aviso("No se pudo subir la foto");
    }
    setSubiendo(false);
  }

  return (
    <div className="crm-page-view">
      <div className="crm-header-banner">
        <div className="crm-header-left">
          <h1 className="crm-main-title">Clientes</h1>
        </div>
        <div className="admin-segmented-nav">
          <Link to="/admin/agregar" className="admin-nav-tab"><Layers size={15} /><span>Cartas TCG</span></Link>
          <Link to="/admin/agregar?tab=accesorios" className="admin-nav-tab"><Package size={15} /><span>Accesorios</span></Link>
          <Link to="/admin/torneos" className="admin-nav-tab"><Trophy size={15} /><span>Torneos</span></Link>
          <button type="button" className="admin-nav-tab active"><Users size={15} /><span>Clientes</span></button>
        </div>
      </div>

      <div className="cg-search">
        <Search size={15} />
        <input
          type="text"
          placeholder="Buscar cliente..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        {busqueda && (
          <button type="button" onClick={() => setBusqueda("")} aria-label="Limpiar"><X size={14} /></button>
        )}
      </div>

      {mensaje && <div className="cg-toast">{mensaje}</div>}

      {cargando && clientes.length === 0 ? (
        <p className="cg-vacio">Cargando clientes...</p>
      ) : filtrados.length === 0 ? (
        <p className="cg-vacio">No se encontraron clientes.</p>
      ) : (
        <div className="cg-grid">
          {filtrados.map((c) => {
            const foto = fotoDeCliente(fotos, c);
            return (
              <button type="button" key={c.id} className="cg-card" onClick={() => setSeleccionadoId(c.id)}>
                <span className="cg-avatar">
                  {foto ? <img src={foto} alt={c.nombre} /> : <span>{iniciales(c)}</span>}
                </span>
                <strong className="cg-name">{c.nombre}</strong>
                {c.nickname && <span className="cg-nick">@{c.nickname}</span>}
              </button>
            );
          })}
        </div>
      )}

      {activo && (
        <div className="cg-overlay" onClick={() => setSeleccionadoId(null)}>
          <div className="cg-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <button type="button" className="cg-close" onClick={() => setSeleccionadoId(null)} aria-label="Cerrar">
              <X size={18} />
            </button>

            <div className="cg-profile-head">
              <div className="cg-avatar big">
                {fotoDeCliente(fotos, activo) ? (
                  <img src={fotoDeCliente(fotos, activo)} alt={activo.nombre} />
                ) : (
                  <span>{iniciales(activo)}</span>
                )}
                <button
                  type="button"
                  className="cg-photo-btn"
                  disabled={subiendo}
                  onClick={() => inputFoto.current?.click()}
                  title="Cambiar foto"
                >
                  <Camera size={14} />
                </button>
                <input ref={inputFoto} type="file" accept="image/*" hidden onChange={onFoto} />
              </div>

              <div className="cg-identity">
                {editando ? (
                  <div className="cg-edit">
                    {CAMPOS_EDITABLES.map(([k, etiqueta]) => (
                      <label key={k}>
                        {etiqueta}
                        <input
                          type={k === "email" ? "email" : "text"}
                          value={form[k] ?? ""}
                          onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                        />
                      </label>
                    ))}
                    <p className="cg-muted">
                      El nickname no se edita porque enlaza al cliente con sus torneos.
                    </p>
                    <div className="cg-edit-actions">
                      <button type="button" onClick={guardarDatos}>Guardar</button>
                      <button type="button" className="sec" onClick={() => setEditando(false)}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h2>{activo.nombre}</h2>
                    <div className="cg-chips">
                      {activo.nickname && <span className="cg-chip"><Sparkles size={12} />@{activo.nickname}</span>}
                      {activo.bandaiId && (
                        <button type="button" className="cg-chip" onClick={() => copiar(activo.bandaiId)}>
                          <Tag size={12} />Bandai ID: {activo.bandaiId}
                          {copiado ? <Check size={12} /> : <Copy size={12} />}
                        </button>
                      )}
                      <span className="cg-chip"><MapPin size={12} />{activo.ciudad || "Cali, Colombia"}</span>
                    </div>
                    <div className="cg-chips">
                      {activo.email && <a className="cg-chip" href={`mailto:${activo.email}`}><Mail size={12} />{activo.email}</a>}
                      {activo.telefono && (
                        <>
                          <a className="cg-chip" href={`tel:${activo.telefono}`}><Phone size={12} />{activo.telefono}</a>
                          <a
                            className="cg-chip wa"
                            target="_blank"
                            rel="noreferrer"
                            href={`https://wa.me/57${activo.telefono.replace(/\D/g, "")}?text=${encodeURIComponent(
                              `¡Hola ${activo.nombre}! Te escribimos desde Capsule Corp Gaming Cali.`
                            )}`}
                          >
                            <MessageCircle size={12} />WhatsApp
                          </a>
                        </>
                      )}
                    </div>
                    <button type="button" className="cg-edit-btn" onClick={empezarEdicion}>
                      <Pencil size={12} />Editar datos
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="cg-tabs">
              {[
                ["torneos", `Torneos (${(activo.torneos || []).length})`],
                ["compras", `Compras (${(activo.compras || []).length})`],
                ["notas", "Notas"],
              ].map(([id, label]) => (
                <button key={id} type="button" className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </div>

            <div className="cg-tab-body">
              {tab === "torneos" &&
                ((activo.torneos || []).length === 0 ? (
                  <p className="cg-vacio">Sin torneos registrados.</p>
                ) : (
                  activo.torneos.map((t, i) => (
                    <div key={i} className="cg-row">
                      <div className="cg-row-top">
                        <div>
                          <span className="cg-tag">{t.juego}</span>
                          <h4>{t.nombreTorneo}</h4>
                          <span className="cg-muted">
                            <Calendar size={12} />{" "}
                            {t.fecha
                              ? new Date(t.fecha).toLocaleDateString("es-CO", { year: "numeric", month: "short", day: "numeric" })
                              : ""}
                          </span>
                        </div>
                        <span className="cg-puesto"><Award size={14} />Puesto {t.puesto}</span>
                      </div>
                      <div className="cg-row-meta">
                        <span>Mazo: <strong>{t.deck}</strong></span>
                        <span>Inscripción: <strong>${Number(t.costoInscripcion || 0).toLocaleString("es-CO")}</strong></span>
                      </div>
                      <div className="cg-pay">
                        <button
                          type="button"
                          className={t.estadoPago === "pagado" ? "on-pagado" : ""}
                          onClick={() => cambiarPago(t.torneoId, t.participanteId, "pagado")}
                        >
                          Pagado
                        </button>
                        <button
                          type="button"
                          className={t.estadoPago !== "pagado" ? "on-debe" : ""}
                          onClick={() => cambiarPago(t.torneoId, t.participanteId, "debe")}
                        >
                          Debe
                        </button>
                      </div>
                      {(t.premioGanado || (t.productosPremios || []).length > 0) && (
                        <p className="cg-premio">
                          <Sparkles size={13} /> {t.premioGanado}
                          {(t.productosPremios || []).map((p, k) => (
                            <span key={k}> · {p.nombre || p.titulo || "Producto"}</span>
                          ))}
                        </p>
                      )}
                    </div>
                  ))
                ))}

              {tab === "compras" &&
                ((activo.compras || []).length === 0 ? (
                  <p className="cg-vacio">Sin compras registradas.</p>
                ) : (
                  activo.compras.map((p, i) => (
                    <div key={p.id || i} className="cg-row">
                      <div className="cg-row-top">
                        <div>
                          <h4>Pedido {p.id}</h4>
                          <span className="cg-muted">
                            {p.creado_en ? new Date(p.creado_en).toLocaleDateString("es-CO") : ""} · {p.estado}
                          </span>
                        </div>
                        <strong>${Number(p.total || 0).toLocaleString("es-CO")} COP</strong>
                      </div>
                      {(p.items || []).map((it, k) => (
                        <p key={k} className="cg-item">{it.cantidad}× {it.nombre}</p>
                      ))}
                    </div>
                  ))
                ))}

              {tab === "notas" && (
                <div className="cg-notas">
                  <textarea
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Notas sobre este cliente..."
                    rows={6}
                  />
                  <button type="button" onClick={guardarNotas}>Guardar notas</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
