import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, CheckCircle2, Copy, MessageCircle } from "lucide-react";
import { SEDE, WHATSAPP_TIENDA } from "../lib/tienda.js";
import Boton from "./ui/Boton.jsx";
import Etiqueta from "./ui/Etiqueta.jsx";
import { pesos } from "../lib/pesos.js";

const LLAVE_BREB = "1192799729";
const TITULAR_BREB = "Brayan Arenas";

const cop = (n) => `${pesos(n)} COP`;

function mensajeWhatsApp(pedido, entrega, porConfirmar) {
  return [
    `¡Hola CCGamingStore! Hice el pedido #${pedido.id} en la web por ${cop(pedido.total)}.`,
    `Nombre: ${pedido.nombre_cliente || ""}`,
    `Entrega: ${entrega}`,
    "Productos:",
    ...(pedido.items || []).map((i) => `• ${i.cantidad}x ${i.nombre} (${cop(Number(i.precio) * Number(i.cantidad))})`),
    ...(pedido.cupon ? [`Cupón ${pedido.cupon}: −${cop(pedido.descuento)}`] : []),
    ...(Number(pedido.costo_envio) > 0 ? [`Envío y empaque: ${cop(pedido.costo_envio)}`] : []),
    porConfirmar
      ? "¿Me confirman cuánto cuesta el envío para pagar todo junto? ¡Gracias!"
      : `Voy a pagar por Bre-B a la llave ${LLAVE_BREB} y les envío el comprobante por aquí. ¡Gracias!`,
  ].join("\n");
}

export default function PedidoCreado({ pedido }) {
  const [copiado, setCopiado] = useState(false);
  const enEnvio = pedido.metodo_entrega === "envio";
  const dir = pedido.direccion || {};
  const porConfirmar = enEnvio && !Number(pedido.costo_envio);
  const entrega = enEnvio ? `Envío a ${dir.ciudad || ""} (${dir.direccion || ""})` : `Recoger en tienda (${SEDE})`;

  async function copiarLlave() {
    try {
      await navigator.clipboard.writeText(LLAVE_BREB);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="compra compra-lista">
      <header>
        <CheckCircle2 size={40} aria-hidden="true" />
        <h1>Pedido #{pedido.id} creado</h1>
        <p>Tus productos quedaron reservados. {porConfirmar
          ? "Escríbenos por WhatsApp para decirte cuánto cuesta el envío antes de que pagues."
          : "Para confirmarlo, paga por Bre-B y envíanos el comprobante por WhatsApp."}</p>
      </header>

      <section className="compra-panel">
        <dl>
          <div className="compra-total"><dt>{porConfirmar ? "Total sin envío" : "Total a pagar"}</dt><dd>{cop(pedido.total)}</dd></div>
          {pedido.cupon && <div><dt>Cupón {pedido.cupon}</dt><dd>−{cop(pedido.descuento)}</dd></div>}
          {Number(pedido.costo_envio) > 0 && <div><dt>Envío y empaque, incluido en el total</dt><dd>{cop(pedido.costo_envio)}</dd></div>}
          <div><dt>Entrega</dt><dd>{enEnvio ? `Envío a ${dir.ciudad || ""}` : "Recoger en tienda (Cali)"}</dd></div>
          <div><dt>Estado</dt><dd><Etiqueta tono="aviso">Pendiente de pago</Etiqueta></dd></div>
        </dl>
      </section>

      <section className="compra-panel">
        <h2>Paga por Bre-B</h2>
        <dl>
          <div>
            <dt>Llave</dt>
            <dd className="compra-llave">
              <strong>{LLAVE_BREB}</strong>
              <Boton variante="secundario" onClick={copiarLlave}>
                {copiado ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {copiado ? "Copiada" : "Copiar"}
              </Boton>
            </dd>
          </div>
          <div><dt>Titular</dt><dd>{TITULAR_BREB}</dd></div>
        </dl>
        <ol>
          <li>Abre la app de tu banco o billetera y elige pagar o enviar con llave (Bre-B).</li>
          <li>Escribe la llave y verifica que el nombre coincida con el titular.</li>
          <li>Envía el valor exacto: {porConfirmar ? "el total más el envío que te confirmemos" : cop(pedido.total)}.</li>
          <li>Manda el comprobante por WhatsApp.</li>
        </ol>
        {!enEnvio && <p className="compra-nota">También puedes pagar en efectivo al recoger en {SEDE}.</p>}
      </section>

      <Boton
        como="a"
        ancho
        href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(mensajeWhatsApp(pedido, entrega, porConfirmar))}`}
        target="_blank"
        rel="noreferrer"
      >
        <MessageCircle size={20} aria-hidden="true" />{porConfirmar ? "Preguntar el envío por WhatsApp" : "Enviar comprobante por WhatsApp"}
      </Boton>
      <Boton como={Link} variante="secundario" ancho to="/perfil?tab=pedidos">Ver en mis pedidos</Boton>
    </div>
  );
}
