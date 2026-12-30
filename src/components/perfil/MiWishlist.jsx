import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { supabase } from "../../lib/supabase.js";
import { imagenLiviana } from "../../lib/portada.js";
import Cargando from "../Cargando.jsx";
import Boton from "../ui/Boton.jsx";
import Vacio from "./Vacio.jsx";
import "../../estilos/fila.css";

export default function MiWishlist({ user }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    supabase
      .from("wishlist")
      .select("id, carta_id, cartas(id,nombre,imagen,precio)")
      .eq("user_id", user.id)
      .order("creado_en", { ascending: false })
      .then(({ data, error }) => {
        if (error) console.error("Error cargando wishlist:", error);
        setItems(data ?? []);
      });
  }, [user.id]);

  async function quitar(id) {
    const { error } = await supabase.from("wishlist").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((i) => i.id !== id));
  }

  if (items === null) return <Cargando texto="Cargando tu wishlist…" />;

  if (items.length === 0) {
    return (
      <Vacio Icono={Heart} titulo="Tu wishlist está vacía">
        <p>Abre una carta y toca “Guardar en wishlist” para tenerla aquí.</p>
        <Boton como={Link} to="/">Buscar cartas</Boton>
      </Vacio>
    );
  }

  return (
    <section className="cuenta-seccion">
      <h1>Wishlist ({items.length})</h1>
      <ul className="deseos">
        {items.map(({ id, cartas: carta }) => (
          <li key={id}>
            <Link to={`/carta/${carta?.id}`}>
              <span className="fila-foto">
                {carta?.imagen ? <img src={imagenLiviana(carta.imagen)} alt="" loading="lazy" /> : "Sin imagen"}
              </span>
              <span className="fila-nombre">{carta?.nombre}</span>
              {carta?.precio != null && <strong>${Number(carta.precio).toLocaleString("es-CO")}</strong>}
            </Link>
            <Boton variante="secundario" aria-label={`Quitar de la wishlist: ${carta?.nombre}`} onClick={() => quitar(id)}>Quitar</Boton>
          </li>
        ))}
      </ul>
    </section>
  );
}
