import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import { useAuth } from "../lib/AuthContext.jsx";
import Cargando from "../components/Cargando.jsx";
import EditorAccesorio from "../components/EditorAccesorio.jsx";
import FichaProducto, { FichaNoEncontrada } from "../components/FichaProducto.jsx";
import Boton from "../components/ui/Boton.jsx";

export default function DetalleAccesorio() {
  const id = Number(useParams().accesorioId);
  const { esAdmin } = useAuth();
  const [carga, setCarga] = useState({}); // { id, accesorio }
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    let activo = true;
    supabase.from("accesorios").select("*").eq("id", id).single().then(({ data }) => {
      if (activo) setCarga({ id, accesorio: data });
    });
    return () => {
      activo = false;
    };
  }, [id]);

  if (carga.id !== id) return <Cargando texto="Cargando accesorio…" />;
  const a = carga.accesorio;
  if (!a) return <FichaNoEncontrada texto="No encontramos ese accesorio" ruta="/accesorios" volver="Ver accesorios" />;

  return (
    <FichaProducto
      migas={[{ texto: "Inicio", ruta: "/" }, { texto: "Accesorios", ruta: "/accesorios" }]}
      tipo="accesorio"
      id={a.id}
      nombre={a.nombre}
      subtitulo={a.fabricante}
      imagen={a.imagen}
      precio={a.precio}
      stock={a.estado === "agotado" ? 0 : Number(a.stock ?? 0)}
      nota={a.color}
      noVenta="Este accesorio todavía no tiene precio."
      tituloDetalles="Detalles del accesorio"
      detalles={[["Fabricante", a.fabricante], ["Color", a.color], ["SKU", a.sku]]}
      descripcion={a.descripcion}
      editar={esAdmin && { texto: "Editar accesorio", onClick: () => setEditando(true) }}
      extra={a.url && (
        <Boton como="a" variante="secundario" href={a.url} target="_blank" rel="noreferrer">
          Ver en TCGplayer<ExternalLink size={16} aria-hidden="true" />
        </Boton>
      )}
    >
      {editando && esAdmin && (
        <EditorAccesorio
          accesorio={a}
          onCerrar={() => setEditando(false)}
          onGuardado={(accesorio) => {
            setCarga({ id, accesorio });
            setEditando(false);
          }}
        />
      )}
    </FichaProducto>
  );
}
