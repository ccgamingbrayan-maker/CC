import { useCallback, useEffect, useState } from "react";
import { Plus, TicketPercent } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import Cargando from "../components/Cargando.jsx";
import Boton from "../components/ui/Boton.jsx";
import Cajon from "../components/ui/Cajon.jsx";
import Campo from "../components/ui/Campo.jsx";
import Casilla from "../components/ui/Casilla.jsx";
import Etiqueta from "../components/ui/Etiqueta.jsx";
import Modal from "../components/ui/Modal.jsx";
import "../estilos/admin.css";
import "../estilos/cupones.css";

const pesos = (n) => `$${Number(n).toLocaleString("es-CO")}`;
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const fecha = (f) => new Date(`${f}T12:00:00`).toLocaleDateString("es-CO", { dateStyle: "medium" });

function estadoDe(c) {
  if (!c.activo) return ["Pausado", undefined];
  if (c.vence_el && c.vence_el < hoy()) return ["Vencido", "mal"];
  if (c.usos_max && c.usos >= c.usos_max) return ["Agotado", "mal"];
  return ["Activo", "ok"];
}

const condiciones = (c) =>
  [
    c.uno_por_cliente ? "Una vez por cliente" : "Cada cliente puede repetirlo",
    c.minimo > 0 && `en compras desde ${pesos(c.minimo)}`,
    c.tope && `con descuento máximo de ${pesos(c.tope)}`,
    c.vence_el ? `hasta el ${fecha(c.vence_el)}` : "sin fecha de vencimiento",
  ].filter(Boolean).join(", ");

export default function CuponesAdmin() {
  const [cupones, setCupones] = useState(null);
  const [creando, setCreando] = useState(false);
  const [porBorrar, setPorBorrar] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null); // { texto, mal }

  const cargar = useCallback(async () => {
    const [lista, pedidos] = await Promise.all([
      supabase.from("cupones").select("*").order("creado_en", { ascending: false }),
      supabase.from("pedidos").select("cupon_id,estado,descuento").not("cupon_id", "is", null),
    ]);
    const fallo = lista.error ?? pedidos.error;
    if (fallo) setAviso({ texto: `No se pudieron cargar los cupones: ${fallo.message}`, mal: true });
    const todos = pedidos.data ?? [];
    setCupones((lista.data ?? []).map((c) => {
      const suyos = todos.filter((p) => p.cupon_id === c.id);
      const validos = suyos.filter((p) => p.estado !== "cancelado");
      return { ...c, enPedidos: suyos.length > 0, usos: validos.length, descontado: validos.reduce((s, p) => s + Number(p.descuento), 0) };
    }));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function hacer(consulta, texto) {
    setOcupado(true);
    setAviso(null);
    const { error } = await consulta;
    await cargar();
    setOcupado(false);
    setAviso(error ? { texto: `No se pudo guardar: ${error.message}`, mal: true } : { texto });
  }

  if (cupones === null) return <Cargando texto="Cargando cupones…" />;

  return (
    <section className="admin">
      <header className="admin-cabeza cupones-cabeza">
        <h1>Cupones</h1>
        <Boton onClick={() => setCreando(true)}><Plus size={18} aria-hidden="true" />Crear cupón</Boton>
      </header>

      {aviso && <p className={`${aviso.mal ? "ui-mensaje-mal" : "ui-mensaje-ok"} admin-aviso`} role={aviso.mal ? "alert" : "status"}>{aviso.texto}</p>}

      {cupones.length === 0 ? (
        <div className="admin-vacio">
          <TicketPercent size={40} aria-hidden="true" />
          <h2>Crea tu primer cupón</h2>
          <p>Tus clientes lo escriben al finalizar la compra.</p>
        </div>
      ) : (
        <ul className="cupones">
          {cupones.map((c) => {
            const [estado, tono] = estadoDe(c);
            return (
              <li key={c.id}>
                <div className="cupones-valor">
                  <strong>{c.tipo === "porcentaje" ? `${c.valor}%` : pesos(c.valor)}</strong>
                </div>
                <div>
                  <h2>{c.codigo} <Etiqueta tono={tono}>{estado}</Etiqueta></h2>
                  <p>{condiciones(c)}</p>
                </div>
                <dl>
                  <div><dt>Usos</dt><dd>{c.usos}{c.usos_max ? ` de ${c.usos_max}` : ""}</dd></div>
                  <div><dt>Descontado</dt><dd>{pesos(c.descontado)}</dd></div>
                </dl>
                <div className="cupones-acciones">
                  <Boton
                    variante="secundario"
                    disabled={ocupado}
                    aria-label={`${c.activo ? "Pausar" : "Activar"} ${c.codigo}`}
                    onClick={() => hacer(supabase.from("cupones").update({ activo: !c.activo }).eq("id", c.id), c.activo ? `${c.codigo} quedó pausado.` : `${c.codigo} está activo.`)}
                  >
                    {c.activo ? "Pausar" : "Activar"}
                  </Boton>
                  {!c.enPedidos && <Boton variante="texto" disabled={ocupado} aria-label={`Eliminar ${c.codigo}`} onClick={() => setPorBorrar(c)}>Eliminar</Boton>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {creando && (
        <NuevoCupon
          onCerrar={() => setCreando(false)}
          onCreado={async (codigo) => {
            setCreando(false);
            await cargar();
            setAviso({ texto: `Cupón ${codigo} creado. Ya se puede usar.` });
          }}
        />
      )}

      {porBorrar && (
        <Modal
          titulo={`Eliminar ${porBorrar.codigo}`}
          onCerrar={() => setPorBorrar(null)}
          pie={
            <>
              <Boton variante="secundario" onClick={() => setPorBorrar(null)}>No eliminar</Boton>
              <Boton
                variante="peligro"
                onClick={() => {
                  hacer(supabase.from("cupones").delete().eq("id", porBorrar.id), `${porBorrar.codigo} eliminado.`);
                  setPorBorrar(null);
                }}
              >
                Eliminar cupón
              </Boton>
            </>
          }
        >
          <p>Nadie lo ha usado. Se borra y tus clientes ya no podrán escribirlo.</p>
        </Modal>
      )}
    </section>
  );
}

const VACIO = { codigo: "", tipo: "porcentaje", valor: "", tope: "", minimo: "", usos_max: "", vence_el: "", uno_por_cliente: true };
const entero = (t) => (t === "" ? null : Number(t));

function NuevoCupon({ onCerrar, onCreado }) {
  const [form, setForm] = useState(VACIO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const poner = (k, valor) => setForm((f) => ({ ...f, [k]: valor }));
  const campo = (k) => ({ value: form[k], onChange: (e) => poner(k, e.target.value) });
  const porcentaje = form.tipo === "porcentaje";

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setError("");
    const { error: fallo } = await supabase.from("cupones").insert({
      codigo: form.codigo,
      tipo: form.tipo,
      valor: Number(form.valor),
      tope: porcentaje ? entero(form.tope) : null,
      minimo: entero(form.minimo) ?? 0,
      usos_max: entero(form.usos_max),
      vence_el: form.vence_el || null,
      uno_por_cliente: form.uno_por_cliente,
    });
    setGuardando(false);
    if (fallo) return setError(fallo.code === "23505" ? "Ya tienes un cupón con ese código." : `No se pudo crear: ${fallo.message}`);
    onCreado(form.codigo);
  }

  return (
    <Cajon
      titulo="Crear cupón"
      lado="derecha"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton ancho type="submit" form="nuevo-cupon" disabled={guardando}>{guardando ? "Creando…" : "Crear cupón"}</Boton>
        </>
      }
    >
      <form id="nuevo-cupon" className="ui-formulario" onSubmit={guardar}>
        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
        <Campo
          etiqueta="Código"
          ayuda="Letras y números, sin espacios"
          required
          minLength={3}
          maxLength={20}
          autoComplete="off"
          value={form.codigo}
          onChange={(e) => poner("codigo", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        />
        <div className="ui-dos">
          <Campo etiqueta="Descuento en" como="select" {...campo("tipo")}>
            <option value="porcentaje">Porcentaje</option>
            <option value="valor">Pesos</option>
          </Campo>
          <Campo etiqueta={porcentaje ? "Porcentaje (%)" : "Valor (COP)"} type="number" min="1" max={porcentaje ? 90 : 100000000} step="1" required {...campo("valor")} />
        </div>
        {porcentaje && <Campo etiqueta="Descuento máximo (COP, opcional)" ayuda="Evita un descuento muy grande en cartas costosas" type="number" min="1" step="1" {...campo("tope")} />}
        <Campo etiqueta="Compra mínima (COP, opcional)" type="number" min="0" step="1" {...campo("minimo")} />
        <div className="ui-dos">
          <Campo etiqueta="Usos en total (opcional)" type="number" min="1" step="1" {...campo("usos_max")} />
          <Campo etiqueta="Último día (opcional)" type="date" min={hoy()} {...campo("vence_el")} />
        </div>
        <Casilla checked={form.uno_por_cliente} onChange={(e) => poner("uno_por_cliente", e.target.checked)}>Una sola vez por cliente</Casilla>
      </form>
    </Cajon>
  );
}
