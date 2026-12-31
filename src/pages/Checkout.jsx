import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ShoppingCart, Store, Truck } from "lucide-react";
import { useCart } from "../lib/CartContext.jsx";
import { useAuth } from "../lib/AuthContext.jsx";
import { imagenLiviana } from "../lib/portada.js";
import { VERSION_LEGAL } from "../lib/legal.js";
import { supabase } from "../lib/supabase.js";
import { SEDE } from "../lib/tienda.js";
import CampoCupon from "../components/CampoCupon.jsx";
import Cargando from "../components/Cargando.jsx";
import PedidoCreado from "../components/PedidoCreado.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";
import Casilla from "../components/ui/Casilla.jsx";
import "../estilos/compra.css";

const pesos = (n) => `$${Number(n || 0).toLocaleString("es-CO")}`;

const ENTREGAS = [
  { id: "tienda", Icono: Store, titulo: "Recoger en tienda", detalle: "Gratis, en Cali" },
  { id: "envio", Icono: Truck, titulo: "Envío nacional", detalle: "Desde $11.900, según la ciudad" },
];

export default function Checkout() {
  const { items, total, subtotal, recargar, vaciar, cargando: cargandoCarrito } = useCart();
  const { user, cargando: cargandoAuth } = useAuth();
  const navigate = useNavigate();

  const [metodoEntrega, setMetodoEntrega] = useState("tienda");
  const [nombre, setNombre] = useState(() => user?.user_metadata?.nombre || "");
  const [telefono, setTelefono] = useState(() => user?.user_metadata?.telefono || "");
  const [destinos, setDestinos] = useState([]);
  const [departamento, setDepartamento] = useState("Valle del Cauca");
  const [destinoId, setDestinoId] = useState("");
  const [municipio, setMunicipio] = useState(""); // con "Otro municipio" el envío se confirma por WhatsApp
  const [cotizacion, setCotizacion] = useState(null); // { destino, costo, kilos } o { destino, error }
  const [direccion, setDireccion] = useState("");
  const [notas, setNotas] = useState("");
  const [cupon, setCupon] = useState(null); // { codigo, descuento }
  const [acepta, setAcepta] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [pedido, setPedido] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cargandoAuth && !user) {
      navigate("/login", { state: { modo: "login", redirect: "/checkout" }, replace: true });
    }
  }, [cargandoAuth, user, navigate]);

  useEffect(() => {
    if (pedido) window.scrollTo(0, 0);
  }, [pedido]);

  const esEnvio = metodoEntrega === "envio";

  useEffect(() => {
    if (!esEnvio || destinos.length) return;
    supabase.from("envio_destinos").select("id,departamento,ciudad").then(({ data, error: fallo }) => {
      if (fallo) return setError("No pudimos cargar las ciudades. Recarga la página o elige recoger en tienda.");
      setDestinos(data);
      setDestinoId((id) => id || String(data.find((d) => d.ciudad === "Cali")?.id ?? ""));
    });
  }, [esEnvio, destinos.length]);

  // La base calcula el envío con el carrito guardado; se repite si cambian el destino o los productos.
  useEffect(() => {
    if (!esEnvio || !Number(destinoId)) return;
    let vigente = true;
    supabase.rpc("cotizar_envio", { p_destino: Number(destinoId) }).then(({ data, error: fallo }) => {
      if (vigente) setCotizacion(fallo ? { destino: destinoId, error: true } : { destino: destinoId, ...data });
    });
    return () => { vigente = false; };
  }, [esEnvio, destinoId, items]);

  const departamentos = useMemo(
    () => [...new Set(destinos.map((d) => d.departamento))].sort((a, b) => a.localeCompare(b, "es")),
    [destinos],
  );
  const ciudades = useMemo(
    () => destinos
      .filter((d) => d.departamento === departamento)
      .sort((a, b) => a.ciudad.localeCompare(b.ciudad, "es")),
    [destinos, departamento],
  );

  if (pedido) return <PedidoCreado pedido={pedido} />;
  if (cargandoAuth || cargandoCarrito) return <Cargando texto="Preparando tu pedido…" />;

  if (items.length === 0) {
    return (
      <div className="compra compra-vacia">
        <ShoppingCart size={40} aria-hidden="true" />
        <h1>Tu carrito está vacío</h1>
        <p>Agrega productos antes de finalizar la compra.</p>
        <Boton como={Link} to="/">Explorar la tienda</Boton>
      </div>
    );
  }

  const otroMunicipio = destinoId === "otro";
  const envio = esEnvio && cotizacion?.destino === destinoId ? cotizacion : null;
  const costoEnvio = envio?.costo ?? 0;
  const totalFinal = subtotal - (cupon?.descuento ?? 0) + costoEnvio;

  // Recalcula el descuento con los precios de ahora, o quita el cupón si ya no sirve.
  async function actualizarCupon() {
    if (!cupon) return;
    const { data } = await supabase.rpc("revisar_cupon", { p_codigo: cupon.codigo });
    setCupon(data ?? null);
  }

  async function crearPedido(e) {
    e.preventDefault();
    if (!nombre.trim()) return setError("Escribe tu nombre completo.");
    if (!telefono.trim()) return setError("Escribe un teléfono o WhatsApp para contactarte.");
    if (esEnvio && (!destinoId || (otroMunicipio && !municipio.trim()) || !direccion.trim())) return setError("Completa la ciudad y la dirección de envío.");
    if (esEnvio && !otroMunicipio && envio?.costo == null) return setError("No pudimos calcular el envío. Elige la ciudad otra vez o escríbenos por WhatsApp.");

    if (!acepta) return setError("Acepta los términos y la política de datos para hacer el pedido.");

    setError("");
    setProcesando(true);

    // Los precios se actualizan solos: si alguno cambió mientras se llenaba el formulario, se muestra antes de comprar.
    const precios = new Map(items.map((i) => [`${i.tipo}-${i.item_id}`, i.precio]));
    const actuales = await recargar();
    if (actuales.length !== items.length || actuales.some((i) => precios.get(`${i.tipo}-${i.item_id}`) !== i.precio)) {
      await actualizarCupon();
      setProcesando(false);
      setError("Un producto cambió de precio o ya no está. Revisa el nuevo total y vuelve a hacer el pedido.");
      return;
    }

    const { error: errorAcepta } = await supabase.rpc("aceptar_documentos", { p_version: VERSION_LEGAL });
    if (errorAcepta) {
      setProcesando(false);
      setError("No pudimos guardar tu aceptación. Intenta de nuevo.");
      return;
    }
    const { data, error: errorRpc } = await supabase.rpc("crear_pedido", {
      p_nombre: nombre,
      p_telefono: telefono,
      p_metodo_entrega: metodoEntrega,
      p_destino: esEnvio && !otroMunicipio ? Number(destinoId) : null,
      p_ciudad: esEnvio && otroMunicipio ? `${municipio.trim()}, ${departamento}` : "",
      p_direccion: esEnvio ? direccion : "",
      p_notas: notas,
      p_cupon: cupon?.codigo ?? null,
      p_total: totalFinal,
    });

    if (errorRpc || !data) {
      await recargar();
      await actualizarCupon();
      setProcesando(false);
      console.error("Error al crear el pedido:", errorRpc);
      setError(errorRpc?.message || "No pudimos crear tu pedido. Intenta de nuevo o escríbenos por WhatsApp.");
      return;
    }

    await vaciar();
    setProcesando(false);
    setPedido(data);
  }

  return (
    <form className="compra" onSubmit={crearPedido}>
      <Link to="/carrito" className="compra-volver"><ArrowLeft size={18} aria-hidden="true" />Volver al carrito</Link>
      <h1>Finalizar compra</h1>

      <div className="compra-columnas">
        <div className="compra-pasos">
          <fieldset className="compra-panel">
            <legend>Entrega</legend>
            <div className="compra-opciones">
              {ENTREGAS.map(({ id, Icono, titulo, detalle }) => (
                <label key={id}>
                  <input type="radio" name="entrega" value={id} checked={metodoEntrega === id} onChange={() => setMetodoEntrega(id)} />
                  <span><strong>{titulo}</strong>{detalle}</span>
                  <Icono size={22} aria-hidden="true" />
                </label>
              ))}
            </div>
            {!esEnvio && (
              <p className="compra-nota">
                Recoges en {SEDE}, Colombia, en el horario del local o durante los torneos semanales.
              </p>
            )}
          </fieldset>

          <fieldset className="compra-panel">
            <legend>Tus datos</legend>
            <Campo etiqueta="Nombre completo" required maxLength={120} autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <Campo etiqueta="Teléfono o WhatsApp" type="tel" required maxLength={20} autoComplete="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
            {esEnvio && (
              <>
                <div className="ui-dos">
                  <Campo etiqueta="Departamento" como="select" required value={departamento} onChange={(e) => { setDepartamento(e.target.value); setDestinoId(""); }}>
                    {departamentos.map((d) => <option key={d}>{d}</option>)}
                  </Campo>
                  <Campo etiqueta="Ciudad" como="select" required value={destinoId} onChange={(e) => setDestinoId(e.target.value)}>
                    <option value="" disabled>Elige la ciudad</option>
                    {ciudades.map((d) => <option key={d.id} value={d.id}>{d.ciudad}</option>)}
                    <option value="otro">Otro municipio</option>
                  </Campo>
                </div>
                {otroMunicipio && (
                  <Campo etiqueta="Municipio" ayuda="Te confirmamos el costo del envío por WhatsApp antes de que pagues" required maxLength={50} autoComplete="address-level2" value={municipio} onChange={(e) => setMunicipio(e.target.value)} />
                )}
                <Campo etiqueta="Dirección" ayuda="Calle o carrera, barrio y apartamento" required maxLength={200} autoComplete="street-address" value={direccion} onChange={(e) => setDireccion(e.target.value)} />
              </>
            )}
            <Campo etiqueta="Notas (opcional)" ayuda="Empaque, hora de recogida o cualquier comentario" como="textarea" rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
          </fieldset>

          <section className="compra-panel">
            <h2>Pago</h2>
            <p>
              Transferencia Bre-B desde cualquier banco o billetera, o efectivo al recoger en la tienda.
            </p>
            <p className="compra-nota">
              Al hacer el pedido te mostramos la llave y el titular, y reservamos tus productos mientras envías el comprobante.
            </p>
          </section>
        </div>

        <aside className="compra-panel compra-resumen">
          <h2>Resumen ({total} {total === 1 ? "producto" : "productos"})</h2>
          <ul>
            {items.map((i) => (
              <li key={`${i.tipo}-${i.item_id}`}>
                <span className="carro-foto">{i.imagen && <img src={imagenLiviana(i.imagen)} alt="" />}</span>
                <span><b>{i.nombre}</b>{i.cantidad} × {pesos(i.precio)}</span>
                <strong>{pesos(Number(i.precio) * i.cantidad)}</strong>
              </li>
            ))}
          </ul>
          {!cupon && <CampoCupon onAplicado={setCupon} />}
          <dl>
            {(cupon || esEnvio) && <div><dt>Productos</dt><dd>{pesos(subtotal)}</dd></div>}
            {cupon && (
              <div className="cupon-puesto">
                <dt>Cupón {cupon.codigo}<Boton variante="texto" onClick={() => setCupon(null)}>Quitar</Boton></dt>
                <dd>−{pesos(cupon.descuento)}</dd>
              </div>
            )}
            {esEnvio ? (
              <div>
                <dt>Envío y empaque{envio?.kilos > 1 && ` (${envio.kilos} kg)`}</dt>
                <dd>{envio?.costo != null ? pesos(envio.costo) : envio?.error ? "No disponible" : otroMunicipio ? "Por confirmar" : destinoId ? "Calculando…" : "Elige la ciudad"}</dd>
              </div>
            ) : (
              <div><dt>Entrega</dt><dd>Gratis</dd></div>
            )}
            <div className="compra-total"><dt>Total{esEnvio && envio?.costo == null && " sin envío"}</dt><dd>{pesos(totalFinal)} <span>COP</span></dd></div>
          </dl>
          <Casilla required checked={acepta} onChange={(e) => setAcepta(e.target.checked)}>
            Acepto los <Link to="/terminos" target="_blank">términos</Link>, los <Link to="/cambios" target="_blank">cambios y la garantía</Link>,
            y el uso de mis datos según la <Link to="/privacidad" target="_blank">política de datos</Link>.
          </Casilla>
          {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
          <Boton type="submit" ancho disabled={procesando}>{procesando ? "Creando pedido…" : "Hacer pedido"}</Boton>
        </aside>
      </div>
    </form>
  );
}
