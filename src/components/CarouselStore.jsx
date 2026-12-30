import { useEffect, useState, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import Boton from "./ui/Boton.jsx";

export default function CarouselStore({ onPick, onlyCarrusel = false, imageWidth = 320, random = false }) {
  const [cards, setCards] = useState([]);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    async function load() {
      try {
        const { data, error } = await supabase
          .from("cartas")
          .select("id,nombre,imagen,juego_id,precio,stock")
          .order("id", { ascending: false })
          .limit(100);
        if (error) {
          console.error("Error cargando cartas del carrusel:", error);
        } else if (mountedRef.current) {
          const rows = data || [];
          const filtered = rows.filter((d) => {
            if (!d || !d.imagen) return false;
            if (!onlyCarrusel) return true;
            return d.juego_id === 6 || d.precio === null || d.stock === null;
          });
          setCards(filtered);
          if (filtered.length > 0 && index >= filtered.length) setIndex(0);
        }
      } catch (e) {
        console.error(e);
      }
    }
    load();
    return () => {
      mountedRef.current = false;
    };
  }, [onlyCarrusel]);

  useEffect(() => {
    if (!cards || cards.length === 0) return;
    const interval = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIndex((i) => {
          if (random) {
            if (cards.length === 1) return 0;
            let next = i;
            while (next === i) next = Math.floor(Math.random() * cards.length);
            return next;
          }
          return (i + 1) % cards.length;
        });
        setVisible(true);
      }, 500);
    }, 7000);
    return () => clearInterval(interval);
  }, [cards, random]);

  if (!cards || cards.length === 0) return <p className="cuenta-nota">Todavía no hay cartas en la tienda.</p>;

  const current = cards[index];

  return (
    <div className="carrusel-elegir">
      <Boton variante="texto" icono aria-label="Anterior" onClick={() => setIndex((i) => (i - 1 + cards.length) % cards.length)}>
        <ChevronLeft size={20} />
      </Boton>
      <button type="button" className={visible ? undefined : "cambiando"} style={{ width: imageWidth }} onClick={() => onPick && onPick(current)}>
        <img src={current.imagen} alt="" />
        {current.nombre}
      </button>
      <Boton variante="texto" icono aria-label="Siguiente" onClick={() => setIndex((i) => (i + 1) % cards.length)}>
        <ChevronRight size={20} />
      </Boton>
    </div>
  );
}
