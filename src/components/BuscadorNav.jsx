import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, Search } from "lucide-react";
import { supabase } from "../lib/supabase.js";

const TOPE = { sugerencias: { carta: 6, accesorio: 4 }, todo: { carta: 60, accesorio: 40 } };

// donde: "todo", "accesorios" o el id de un juego.
async function buscarProductos(texto, donde, tope) {
  const pedidos = [];
  if (donde !== "accesorios") {
    let cartas = supabase
      .from("cartas")
      .select("id,nombre,imagen,precio")
      .ilike("nombre", `%${texto}%`)
      .not("precio", "is", null);
    if (donde !== "todo") cartas = cartas.eq("juego_id", Number(donde));
    pedidos.push(["carta", cartas.limit(tope.carta)]);
  }
  if (donde === "todo" || donde === "accesorios") {
    pedidos.push([
      "accesorio",
      supabase
        .from("accesorios")
        .select("id,nombre,imagen,precio")
        .ilike("nombre", `%${texto}%`)
        .limit(tope.accesorio),
    ]);
  }

  const respuestas = await Promise.all(pedidos.map(([, pedido]) => pedido));
  const lista = respuestas.flatMap(({ data }, i) => (data ?? []).map((x) => ({ ...x, tipo: pedidos[i][0] })));
  return {
    lista,
    fallo: lista.length === 0 && respuestas.some((r) => r.error),
    hayMas: respuestas.some(({ data }, i) => (data ?? []).length === tope[pedidos[i][0]]),
  };
}

export default function BuscadorNav({ juegos }) {
  const [q, setQ] = useState("");
  const [donde, setDonde] = useState("todo");
  const [completo, setCompleto] = useState(false); // tras Enter o el botón naranja se traen todos
  const [resultado, setResultado] = useState(null);
  const [abierto, setAbierto] = useState(false);
  const cajaRef = useRef(null);
  const texto = q.trim();

  useEffect(() => {
    function cerrarAlClickFuera(e) {
      if (cajaRef.current && !cajaRef.current.contains(e.target)) setAbierto(false);
    }
    document.addEventListener("mousedown", cerrarAlClickFuera);
    return () => document.removeEventListener("mousedown", cerrarAlClickFuera);
  }, []);

  useEffect(() => {
    if (texto.length < 2) return;
    let activo = true;
    const timer = setTimeout(async () => {
      const nuevo = await buscarProductos(texto, donde, completo ? TOPE.todo : TOPE.sugerencias);
      if (!activo) return;
      setResultado(nuevo);
      setAbierto(true);
    }, completo ? 0 : 300);
    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [texto, donde, completo]);

  function limpiar() {
    setAbierto(false);
    setQ("");
    setCompleto(false);
    setResultado(null);
  }

  return (
    <form
      className="cab-buscador"
      role="search"
      ref={cajaRef}
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.length < 2) return;
        setCompleto(true);
        if (resultado) setAbierto(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && abierto) {
          e.preventDefault();
          setAbierto(false);
        }
      }}
    >
      <div className="cab-donde">
        <select value={donde} aria-label="Buscar en" onChange={(e) => setDonde(e.target.value)}>
          <option value="todo">Todo</option>
          {juegos.map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
          <option value="accesorios">Accesorios</option>
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </div>
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setCompleto(false);
          if (e.target.value.trim().length < 2) setResultado(null);
        }}
        onFocus={() => resultado && setAbierto(true)}
        placeholder="Busca cartas o accesorios"
        aria-label="Buscar productos"
        autoComplete="off"
      />
      <button type="submit" aria-label="Buscar"><Search size={20} /></button>

      {abierto && resultado && texto.length >= 2 && (
        <div className="cab-panel cab-resultados">
          {resultado.lista.length === 0 ? (
            <p className="cab-vacio">
              {resultado.fallo
                ? "No se pudo buscar. Revisa tu conexión e intenta de nuevo."
                : `Sin resultados para “${texto}”.`}
            </p>
          ) : (
            <>
              {resultado.lista.map((it) => (
                <Link key={`${it.tipo}-${it.id}`} to={`/${it.tipo}/${it.id}`} onClick={limpiar}>
                  {it.imagen ? <img src={it.imagen} alt="" /> : <span className="cab-sin-img" />}
                  <span>{it.nombre}</span>
                  {it.precio != null && <strong>${Number(it.precio).toLocaleString("es-CO")}</strong>}
                </Link>
              ))}
              {resultado.hayMas && !completo && (
                <button type="submit" className="cab-ver-todos">Ver todos los resultados</button>
              )}
            </>
          )}
        </div>
      )}
    </form>
  );
}
