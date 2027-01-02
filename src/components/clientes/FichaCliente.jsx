import { useRef, useState } from "react";
import { Camera, Check, Copy, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { describirPremio } from "../../lib/distribucionPremios.js";
import { pesos } from "../../lib/pesos.js";
import { enlaceWhatsapp } from "../../lib/whatsapp.js";
import Boton from "../ui/Boton.jsx";
import Campo from "../ui/Campo.jsx";
import Etiqueta from "../ui/Etiqueta.jsx";
import Modal from "../ui/Modal.jsx";
import Pestanas from "../ui/Pestanas.jsx";
import Segmento from "../ui/Segmento.jsx";
import CuentaCliente from "./CuentaCliente.jsx";
import Foto from "./Foto.jsx";

const CAMPOS_EDITABLES = [
  ["nombre", "Nombre"],
  ["email", "Correo"],
  ["telefono", "Teléfono"],
  ["bandaiId", "Bandai ID"],
  ["ciudad", "Ciudad"],
];
const ESTADOS_PEDIDO = {
  pendiente: ["Pendiente de pago", "aviso"],
  pagado: ["Pagado", "info"],
  enviado: ["Enviado", "info"],
  entregado: ["Entregado", "ok"],
  cancelado: ["Cancelado", "mal"],
};
const fechaDe = (f) => (f ? new Date(f).toLocaleDateString("es-CO", { year: "numeric", month: "short", day: "numeric" }) : "");

export default function FichaCliente({
  cliente, mensaje, tab, onTab, notas, onNotas, onGuardarNotas,
  editando, form, onForm, onEditar, onCancelarEdicion, onGuardar,
  copiado, onCopiar, subiendo, onFoto, onPago, onCuenta, onEliminar, onCerrar,
}) {
  const inputFoto = useRef(null);
  const [confirmar, setConfirmar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const torneos = cliente.torneos || [];
  const compras = cliente.compras || [];

  async function eliminar() {
    setEliminando(true);
    setMotivo("");
    const fallo = await onEliminar();
    if (fallo) {
      setMotivo(fallo);
      setEliminando(false);
    }
  }

  return (
    <Modal titulo={cliente.nombre} className="ui-modal-media" onCerrar={onCerrar}>
      {mensaje && <p className={`ficha-cliente-aviso ${mensaje.fallo ? "ui-mensaje-mal" : "ui-mensaje-ok"}`} role="status">{mensaje.texto}</p>}

      <div className="ficha-cliente">
        <div className="ficha-cliente-foto">
          <Foto cliente={cliente} grande />
          <Boton variante="secundario" icono aria-label="Cambiar foto" title="Cambiar foto" disabled={subiendo} onClick={() => inputFoto.current?.click()}>
            <Camera size={18} />
          </Boton>
          <input ref={inputFoto} type="file" accept="image/*" hidden onChange={onFoto} />
        </div>

        {editando ? (
          <form className="ficha-cliente-editar" onSubmit={(e) => { e.preventDefault(); onGuardar(); }}>
            {CAMPOS_EDITABLES.map(([k, etiqueta]) => (
              <Campo key={k} etiqueta={etiqueta} type={k === "email" ? "email" : "text"} value={form[k] ?? ""} onChange={(e) => onForm({ ...form, [k]: e.target.value })} />
            ))}
            <p className="cuenta-nota">El nickname no se cambia porque enlaza al cliente con sus torneos.</p>
            <div className="ficha-cliente-acciones">
              <Boton type="submit">Guardar</Boton>
              <Boton variante="secundario" onClick={onCancelarEdicion}>Cancelar</Boton>
            </div>
          </form>
        ) : (
          <div>
            <dl className="ficha-cliente-datos">
              {cliente.nickname && <div><dt>Nickname</dt><dd>@{cliente.nickname}</dd></div>}
              {cliente.bandaiId && (
                <div>
                  <dt>Bandai ID</dt>
                  <dd>
                    <button type="button" onClick={() => onCopiar(cliente.bandaiId)} aria-label={`Copiar Bandai ID ${cliente.bandaiId}`}>
                      {cliente.bandaiId} {copiado ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                  </dd>
                </div>
              )}
              <div><dt>Ciudad</dt><dd>{cliente.ciudad || "Cali"}</dd></div>
              {cliente.telefono && <div><dt>Teléfono</dt><dd><a href={`tel:${cliente.telefono}`}>{cliente.telefono}</a></dd></div>}
              {cliente.email && <div><dt>Correo</dt><dd><a href={`mailto:${cliente.email}`}>{cliente.email}</a></dd></div>}
            </dl>
            <div className="ficha-cliente-acciones">
              <Boton variante="secundario" onClick={onEditar}><Pencil size={18} aria-hidden="true" /> Editar datos</Boton>
              {cliente.telefono && (
                <Boton
                  como="a"
                  variante="secundario"
                  target="_blank"
                  rel="noreferrer"
                  href={enlaceWhatsapp(cliente.telefono, `¡Hola ${cliente.nombre}! Te escribimos desde CCGamingStore Cali.`)}
                >
                  <MessageCircle size={18} aria-hidden="true" /> WhatsApp
                </Boton>
              )}
              <Boton variante="peligro" onClick={() => { setMotivo(""); setConfirmar(true); }}><Trash2 size={18} aria-hidden="true" /> Eliminar cliente</Boton>
            </div>
          </div>
        )}
      </div>

      <Pestanas
        etiqueta="Información del cliente"
        activa={tab}
        onCambiar={onTab}
        opciones={[
          { id: "cuenta", texto: "Cuenta" },
          { id: "torneos", texto: `Torneos (${torneos.length})` },
          { id: "compras", texto: `Compras (${compras.length})` },
          { id: "notas", texto: "Notas" },
        ]}
      />

      {tab === "cuenta" && <CuentaCliente key={cliente.id} cliente={cliente} onCambio={onCuenta} />}

      {tab === "torneos" && (torneos.length === 0 ? (
        <p className="ficha-cliente-nada">Todavía no ha jugado torneos.</p>
      ) : (
        torneos.map((t, i) => (
          <article key={i} className="ficha-cliente-fila">
            <div>
              <h3>{t.nombreTorneo}</h3>
              <p className="cuenta-nota">{[t.juego, fechaDe(t.fecha)].filter(Boolean).join(", ")}</p>
              <p className="cuenta-nota">Puesto {t.puesto}. Mazo: {t.deck}. Inscripción: {pesos(t.costoInscripcion)}</p>
              {(t.premioGanado || (t.productosPremios || []).length > 0) && (
                <p>Premio: {t.premioGanado || t.productosPremios.map(describirPremio).join(", ")}</p>
              )}
            </div>
            <Segmento
              etiqueta={`Pago de ${t.nombreTorneo}`}
              activa={t.estadoPago === "abono" ? "debe" : t.estadoPago}
              onCambiar={(estado) => onPago(t, estado)}
              opciones={[{ id: "pagado", texto: "Pagado" }, { id: "debe", texto: "Debe" }]}
            />
          </article>
        ))
      ))}

      {tab === "compras" && (compras.length === 0 ? (
        <p className="ficha-cliente-nada">Todavía no ha comprado en la tienda.</p>
      ) : (
        compras.map((p, i) => {
          const [estado, tono] = ESTADOS_PEDIDO[p.estado] ?? [p.estado];
          return (
            <article key={p.id || i} className="ficha-cliente-fila">
              <div>
                <h3>Pedido #{p.id}</h3>
                <p className="cuenta-nota">{fechaDe(p.creado_en)}</p>
                {(Array.isArray(p.items) ? p.items : []).map((it, k) => <p key={k}>{it.cantidad} × {it.nombre}</p>)}
                {p.cupon && <p>Cupón {p.cupon}: −{pesos(p.descuento)}</p>}
              </div>
              <div className="ficha-cliente-total">
                <Etiqueta tono={tono}>{estado}</Etiqueta>
                <strong>{pesos(p.total)} COP</strong>
              </div>
            </article>
          );
        })
      ))}

      {tab === "notas" && (
        <div className="ficha-cliente-notas">
          <Campo etiqueta="Notas sobre este cliente" ayuda="Solo las ve la administración." como="textarea" rows={6} value={notas} onChange={(e) => onNotas(e.target.value)} />
          <Boton onClick={onGuardarNotas}>Guardar notas</Boton>
        </div>
      )}

      {confirmar && (
        <Modal
          titulo="Eliminar cliente"
          onCerrar={() => !eliminando && setConfirmar(false)}
          pie={
            <>
              <Boton variante="secundario" disabled={eliminando} onClick={() => setConfirmar(false)}>No eliminar</Boton>
              <Boton variante="peligro" disabled={eliminando} onClick={eliminar}>{eliminando ? "Eliminando…" : "Eliminar cliente"}</Boton>
            </>
          }
        >
          <p>La ficha de “{cliente.nombre}” se borra para siempre, con sus notas y su foto. No se puede deshacer.</p>
          {cliente.userId && <p>Su cuenta de la página y sus pedidos no se borran: podrá seguir entrando.</p>}
          {motivo && <p className="ui-mensaje-mal" role="alert">{motivo}</p>}
        </Modal>
      )}
    </Modal>
  );
}
