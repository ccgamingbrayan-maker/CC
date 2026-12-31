import { useId, useState } from "react";
import { TRANSPORTADORAS } from "../lib/envios.js";
import Boton from "./ui/Boton.jsx";
import Campo from "./ui/Campo.jsx";
import Modal from "./ui/Modal.jsx";

// onGuardar recibe la transportadora y la guía, y devuelve el mensaje de error si falla.
export default function VentanaGuia({ pedido, onGuardar, onSinGuia, onCerrar }) {
  const formId = useId();
  const conocida = !pedido.transportadora || TRANSPORTADORAS.includes(pedido.transportadora);
  const [transportadora, setTransportadora] = useState(conocida ? pedido.transportadora ?? "" : "otra");
  const [otra, setOtra] = useState(conocida ? "" : pedido.transportadora);
  const [guia, setGuia] = useState(pedido.guia ?? "");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const porEnviar = pedido.estado === "pagado";

  async function guardar(e) {
    e.preventDefault();
    setError("");
    setGuardando(true);
    const fallo = await onGuardar(transportadora === "otra" ? otra : transportadora, guia);
    if (fallo) {
      setError(fallo);
      setGuardando(false);
    }
  }

  return (
    <Modal
      titulo={porEnviar ? `Enviar el pedido #${pedido.id}` : `Guía del pedido #${pedido.id}`}
      onCerrar={onCerrar}
      pie={
        <>
          {porEnviar && <Boton variante="secundario" disabled={guardando} onClick={onSinGuia}>Enviar sin guía</Boton>}
          <Boton type="submit" form={formId} disabled={guardando}>{porEnviar ? "Marcar enviado" : "Guardar guía"}</Boton>
        </>
      }
    >
      <form id={formId} className="guia-form" onSubmit={guardar}>
        <Campo etiqueta="Transportadora" como="select" required data-foco value={transportadora} onChange={(e) => setTransportadora(e.target.value)}>
          <option value="" disabled>Elige una</option>
          {TRANSPORTADORAS.map((t) => <option key={t}>{t}</option>)}
          <option value="otra">Otra</option>
        </Campo>
        {transportadora === "otra" && (
          <Campo etiqueta="¿Cuál?" required maxLength={40} value={otra} onChange={(e) => setOtra(e.target.value)} />
        )}
        <Campo etiqueta="Número de guía" required maxLength={40} autoComplete="off" value={guia} onChange={(e) => setGuia(e.target.value)} />
        {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
