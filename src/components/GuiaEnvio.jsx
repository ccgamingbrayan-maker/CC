import { useState } from "react";
import { Check, Copy, Truck } from "lucide-react";
import { enlaceRastreo } from "../lib/envios.js";
import Boton from "./ui/Boton.jsx";

export default function GuiaEnvio({ transportadora, guia }) {
  const [copiada, setCopiada] = useState(false);
  const enlace = enlaceRastreo(transportadora, guia);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(guia);
      setCopiada(true);
      setTimeout(() => setCopiada(false), 2000);
    } catch {
      // Sin permiso para copiar: el número queda a la vista.
    }
  }

  return (
    <div className="guia">
      <p>Guía de {transportadora}<strong>{guia}</strong></p>
      <Boton variante="secundario" onClick={copiar}>
        {copiada ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
        {copiada ? "Copiada" : "Copiar guía"}
      </Boton>
      {enlace && (
        <Boton como="a" href={enlace} target="_blank" rel="noreferrer">
          <Truck size={18} aria-hidden="true" />Rastrear envío
        </Boton>
      )}
    </div>
  );
}
