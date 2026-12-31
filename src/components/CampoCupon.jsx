import { useState } from "react";
import { supabase } from "../lib/supabase.js";
import Boton from "./ui/Boton.jsx";
import Campo from "./ui/Campo.jsx";
import "../estilos/cupones.css";

// Va dentro del formulario de compra, así que Enter aplica el cupón en vez de hacer el pedido.
export default function CampoCupon({ onAplicado }) {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [revisando, setRevisando] = useState(false);

  async function aplicar() {
    if (!codigo.trim() || revisando) return;
    setRevisando(true);
    setError("");
    const { data, error: fallo } = await supabase.rpc("revisar_cupon", { p_codigo: codigo });
    setRevisando(false);
    if (fallo || !data) return setError(fallo?.message || "No pudimos revisar el cupón. Intenta de nuevo.");
    onAplicado(data);
  }

  return (
    <div className="cupon-campo">
      <Campo
        etiqueta="Cupón"
        maxLength={20}
        autoComplete="off"
        value={codigo}
        onChange={(e) => {
          setCodigo(e.target.value);
          setError("");
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          aplicar();
        }}
      />
      <Boton variante="secundario" disabled={revisando} onClick={aplicar}>{revisando ? "Revisando…" : "Aplicar"}</Boton>
      {error && <p className="ui-mensaje-mal" role="alert">{error}</p>}
    </div>
  );
}
