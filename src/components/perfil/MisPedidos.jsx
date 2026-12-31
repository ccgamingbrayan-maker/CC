import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package } from "lucide-react";
import { supabase } from "../../lib/supabase.js";
import { imagenLiviana } from "../../lib/portada.js";
import Cargando from "../Cargando.jsx";
import GuiaEnvio from "../GuiaEnvio.jsx";
import Boton from "../ui/Boton.jsx";
import Etiqueta from "../ui/Etiqueta.jsx";
import Vacio from "./Vacio.jsx";

const ESTADOS = {
  pendiente: ["Pendiente de pago", "aviso"],
  pagado: ["Pagado", "info"],
  enviado: ["Enviado", "info"],
  entregado: ["Entregado", "ok"],
  cancelado: ["Cancelado", "mal"],
};

const cop = (n) => `$${Number(n || 0).toLocaleString("es-CO")}`;

export default function MisPedidos({ user }) {
  const [pedidos, setPedidos] = useState(null);

  useEffect(() => {
    supabase
      .from("pedidos")
      .select("*")
      .eq("user_id", user.id)
      .order("creado_en", { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error("Error cargando pedidos:", error);
        setPedidos(data ?? []);
      });
  }, [user.id]);

  if (pedidos === null) return <Cargando texto="Cargando tus pedidos…" />;

  if (pedidos.length === 0) {
    return (
      <Vacio Icono={Package} titulo="Todavía no tienes pedidos">
        <p>Cuando compres, aquí verás el estado de cada pedido.</p>
        <Boton como={Link} to="/">Ir a la tienda</Boton>
      </Vacio>
    );
  }

  return (
    <section className="cuenta-seccion">
      <h1>Pedidos ({pedidos.length})</h1>
      {pedidos.map((p) => {
        const [estado, tono] = ESTADOS[p.estado] ?? [p.estado];
        const fecha = new Date(p.creado_en).toLocaleDateString("es-CO", { year: "numeric", month: "long", day: "numeric" });
        return (
          <article key={p.id} className="cuenta-panel">
            <header className="cuenta-cabeza">
              <div>
                <h2>Pedido #{p.id}</h2>
                <p className="cuenta-nota">{fecha}</p>
              </div>
              <Etiqueta tono={tono}>{estado}</Etiqueta>
            </header>
            {p.guia && <GuiaEnvio transportadora={p.transportadora} guia={p.guia} />}
            <ul className="pedidos-lista">
              {(p.items ?? []).map((it, i) => (
                <li key={i}>
                  {it.imagen && <img src={imagenLiviana(it.imagen)} alt="" loading="lazy" />}
                  <span>{it.cantidad ?? 1} × {it.nombre}</span>
                  {it.precio != null && <strong>{cop(Number(it.precio) * (it.cantidad ?? 1))}</strong>}
                </li>
              ))}
              {p.cupon && <li><span>Cupón {p.cupon}</span><strong>−{cop(p.descuento)}</strong></li>}
              {p.metodo_entrega === "envio" && <li><span>Envío y empaque</span><strong>{Number(p.costo_envio) > 0 ? cop(p.costo_envio) : "Por confirmar"}</strong></li>}
            </ul>
            <p className="pedidos-total"><span>Total</span><strong>{cop(p.total)} COP</strong></p>
          </article>
        );
      })}
    </section>
  );
}
