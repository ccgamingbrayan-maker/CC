import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase.js";
import Cargando from "../components/Cargando.jsx";
import VistaProductos from "../components/VistaProductos.jsx";

// Categorías reconocidas por palabras clave en el nombre / descripción.
const CATEGORIAS = [
  { id: "deckbox", nombre: "Deckbox", claves: ["deck box", "deckbox", "deck case"] },
  { id: "sleeves", nombre: "Sleeves", claves: ["sleeve", "funda", "deck protector"] },
  { id: "playmat", nombre: "Playmat", claves: ["playmat", "play-mat", "play mat", "tapete"] },
  { id: "almacenamiento", nombre: "Cajas y carpetas", claves: ["caja", "carpeta"] },
  { id: "dados", nombre: "Dados", claves: ["dado", "dice"] },
];

function categoriaDe(a) {
  const texto = `${a.nombre ?? ""} ${a.descripcion ?? ""}`.toLowerCase();
  for (const c of CATEGORIAS) {
    if (c.claves.some((k) => texto.includes(k))) return c.id;
  }
  return "otros";
}

const NOMBRES_CATEGORIA = { ...Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.nombre])), otros: "Otros" };

const TEXTOS = {
  uno: "accesorio",
  varios: "accesorios",
  buscar: "Buscar por nombre",
  ocultar: "Ocultar agotados",
  grupo: "Categoría",
  todosGrupos: "Todas las categorías",
  buscarGrupo: "Busca una categoría",
  sinCoincidencias: "Ningún accesorio coincide con los filtros.",
  sinProductos: "Todavía no hay accesorios.",
};

export default function Accesorios({ onAgregar }) {
  const [carga, setCarga] = useState(null);

  useEffect(() => {
    supabase
      .from("accesorios")
      .select("*")
      .order("creado_en", { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error("Error al traer accesorios:", error);
        setCarga({ accesorios: data ?? [], error });
      });
  }, []);

  const productos = useMemo(
    () =>
      (carga?.accesorios ?? []).map((a) => ({
        id: a.id,
        tipo: "accesorio",
        nombre: a.nombre,
        imagen: a.imagen,
        precio: a.precio,
        stock: a.stock ?? 0,
        agotado: a.estado === "agotado" || (a.stock ?? 0) <= 0,
        grupo: categoriaDe(a),
        detalles: [a.color, a.estado && !["activo", "agotado"].includes(a.estado) && a.estado].filter(Boolean),
      })),
    [carga]
  );

  if (!carga) return <Cargando texto="Cargando accesorios…" />;

  return (
    <VistaProductos
      titulo="Accesorios"
      productos={productos}
      textos={TEXTOS}
      nombresGrupo={NOMBRES_CATEGORIA}
      error={carga.error && "No se pudieron cargar los accesorios. Recarga la página para intentar de nuevo."}
      onAgregar={onAgregar}
    />
  );
}
