import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { listarJuegos } from "../lib/catalogos.js";
import { numeroDeCarta, PREVENTAS } from "../lib/cartas.js";
import { supabase } from "../lib/supabase.js";
import Cargando from "../components/Cargando.jsx";
import VistaProductos from "../components/VistaProductos.jsx";

const TEXTOS = {
  uno: "carta",
  varios: "cartas",
  buscar: "Buscar por nombre",
  ocultar: "Ocultar agotadas",
  grupo: "Set",
  todosGrupos: "Todos los sets",
  buscarGrupo: "Busca un set",
  sinCoincidencias: "Ninguna carta coincide con los filtros.",
  sinProductos: "Todavía no hay cartas de este juego.",
};

const TEXTOS_PREVENTA = {
  ...TEXTOS,
  uno: "producto",
  varios: "productos",
  ocultar: "Ocultar agotados",
  grupo: "Juego",
  todosGrupos: "Todos los juegos",
  buscarGrupo: "Busca un juego",
  sinCoincidencias: "Ningún producto coincide con los filtros.",
  sinProductos: "Todavía no hay preventas.",
};

export default function Catalogo({ onAgregar }) {
  const juegoId = Number(useParams().juegoId);
  const { search, key } = useLocation();
  const [juegos, setJuegos] = useState([]);
  const [carga, setCarga] = useState({}); // { juegoId, cartas, error }

  useEffect(() => {
    listarJuegos().then(setJuegos);
  }, []);

  useEffect(() => {
    let activo = true;
    supabase
      .from("cartas")
      .select("*")
      .eq("juego_id", juegoId)
      .order("id", { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error("Error al traer cartas:", error);
        if (activo) setCarga({ juegoId, cartas: data ?? [], error });
      });
    return () => {
      activo = false;
    };
  }, [juegoId]);

  const productos = useMemo(
    () =>
      (carga.cartas ?? []).map((c) => {
        const numero = numeroDeCarta(c);
        return {
          id: c.id,
          tipo: "carta",
          nombre: c.nombre,
          imagen: c.imagen,
          precio: c.precio,
          stock: Number(c.stock),
          agotado: Number(c.stock) <= 0,
          grupo: c.expansion,
          condicion: juegoId === PREVENTAS ? null : c.condicion,
          detalles: [c.expansion, [c.condicion, numero && `#${numero}`].filter(Boolean).join(", ")].filter(Boolean),
        };
      }),
    [carga.cartas, juegoId]
  );

  if (carga.juegoId !== juegoId) return <Cargando texto="Cargando cartas…" />;

  // Los menús del encabezado abren el catálogo con el set ya elegido (?set=…); la clave reinicia los filtros.
  return (
    <VistaProductos
      key={key}
      titulo={juegos.find((j) => j.id === juegoId)?.nombre ?? "Catálogo"}
      productos={productos}
      textos={juegoId === PREVENTAS ? TEXTOS_PREVENTA : TEXTOS}
      grupoInicial={new URLSearchParams(search).get("set") ?? ""}
      error={carga.error && "No se pudieron cargar las cartas. Recarga la página para intentar de nuevo."}
      onAgregar={onAgregar}
    />
  );
}
