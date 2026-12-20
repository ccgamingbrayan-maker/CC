import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import { Heart, ShoppingCart } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import { useAuth } from "../lib/AuthContext.jsx";
import { useCart } from "../lib/CartContext.jsx";
import { buscarCartaScryfall, buscarPrintsDesdeUri } from "../lib/scryfall.js";
import { buscarPrintsPokemon } from "../lib/pokemon.js";
import BuyThisCard from "../components/BuyThisCard.jsx";
import CarruselRelacionados from "../components/CarruselRelacionados.jsx";
import EditorCarta from "../components/EditorCarta.jsx";

export default function DetalleCarta({ onAgregar }) {
  const { cartaId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, esAdmin } = useAuth();
  const { items } = useCart();
  const [carta, setCarta] = useState(null);
  const [popKey, setPopKey] = useState(null);
  const [enWishlist, setEnWishlist] = useState(false);
  const [enCarritos, setEnCarritos] = useState(0);
  const [compra, setCompra] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [relacionadas, setRelacionadas] = useState([]);
  const [accesorios, setAccesorios] = useState([]);
  const [cantidad, setCantidad] = useState(1);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    async function cargar() {
      setCargando(true);
      setCantidad(1);
      const { data } = await supabase.from("cartas").select("*").eq("id", Number(cartaId)).single();
      setCarta(data);

      if (data) {
        supabase
          .rpc("conteo_en_carritos", { p_tipo: "carta", p_item_id: data.id })
          .then(({ data: total }) => setEnCarritos(Number(total) || 0));

        supabase
          .from("cartas")
          .select("id,nombre,imagen,precio")
          .eq("juego_id", data.juego_id)
          .neq("id", data.id)
          .limit(20)
          .then(({ data: otras }) => setRelacionadas((otras ?? []).map((c) => ({ ...c, tipo: "carta" }))));

        supabase
          .from("accesorios")
          .select("id,nombre,imagen,precio")
          .order("creado_en", { ascending: false })
          .limit(20)
          .then(({ data: accs }) => setAccesorios((accs ?? []).map((a) => ({ ...a, tipo: "accesorio" }))));

        setCompra(null);
        if (Number(data.juego_id) === 3) {
          try {
            const versiones = await buscarPrintsPokemon(data.nombre);
            const match = versiones.find((p) => p.imagen === data.imagen) ?? versiones[0];
            if (match?.compra) setCompra(match.compra);
          } catch (e) {
            console.error("Error buscando print Pokémon para detalle:", e);
          }
        } else {
          try {
            const info = await buscarCartaScryfall(data.nombre);
            if (info?.printsSearchUri) {
              const versiones = await buscarPrintsDesdeUri(info.printsSearchUri);
              if (versiones && versiones.length > 0) {
                const match = versiones.find((p) => {
                  if (!p.image_uris) return false;
                  return Object.values(p.image_uris).some((u) => u === data.imagen) || p.imagen === data.imagen;
                });
                if (match) {
                  setCompra({
                    tcgplayer: { precio: match.precios?.usd ?? null, moneda: "USD", url: match.purchase_uris?.tcgplayer ?? null },
                    cardmarket: { precio: match.precios?.eur ?? null, moneda: "EUR", url: match.purchase_uris?.cardmarket ?? null },
                    cardhoarder: { precio: match.precios?.tix ?? null, moneda: "TIX", url: match.purchase_uris?.cardhoarder ?? null },
                  });
                }
              }
            }
          } catch (e) {
            console.error("Error buscando print para detalle:", e);
          }
        }
      }
      setCargando(false);
    }
    cargar();
  }, [cartaId]);

  useEffect(() => {
    if (esAdmin && searchParams.get("editar") === "1") setEditando(true);
  }, [esAdmin, searchParams]);

  useEffect(() => {
    if (!user || !carta) {
      setEnWishlist(false);
      return;
    }
    supabase
      .from("wishlist")
      .select("id")
      .eq("user_id", user.id)
      .eq("carta_id", carta.id)
      .maybeSingle()
      .then(({ data }) => setEnWishlist(!!data));
  }, [user, carta]);

  async function toggleWishlist() {
    if (!user) return navigate("/login");
    if (enWishlist) {
      const { error } = await supabase.from("wishlist").delete().eq("user_id", user.id).eq("carta_id", carta.id);
      if (!error) setEnWishlist(false);
    } else {
      const { error } = await supabase.from("wishlist").insert({ user_id: user.id, carta_id: carta.id });
      if (!error) setEnWishlist(true);
    }
  }

  function cerrarEditor() {
    setEditando(false);
    if (searchParams.get("editar")) setSearchParams({}, { replace: true });
  }

  if (cargando) {
    return (
      <section className="juegos pro-detalle">
        <div className="contenedor"><div className="pro-skel" /></div>
      </section>
    );
  }
  if (!carta) return <p className="contenedor">Carta no encontrada.</p>;

  const enCarrito = items.find((i) => i.tipo === "carta" && i.item_id === carta.id);
  const cantidadEnCarrito = enCarrito?.cantidad ?? 0;
  const stock = carta.stock == null ? null : Number(carta.stock);
  const disponibles = stock == null ? 99 : Math.max(0, stock - cantidadEnCarrito);
  const agotado = disponibles <= 0;
  const nivel = stock != null && stock <= 0 ? "bad" : stock != null && stock <= 3 ? "warn" : "ok";
  const textoStock = stock != null && stock <= 0 ? "Agotado" : stock != null && stock <= 3 ? `Últimas ${stock} unidades` : "Disponible";
  const venta = carta.precio != null;

  function agregarConPop() {
    if (agotado) return;
    for (let i = 0; i < cantidad; i++) onAgregar({ tipo: "carta", id: carta.id });
    setCantidad(1);
    setPopKey(Date.now());
  }

  return (
    <section className="juegos pro-detalle">
      <div className="contenedor">
        <nav className="pro-crumbs">
          <Link to="/">Inicio</Link> <span>/</span>
          <Link to={`/catalogo/${carta.juego_id}`}>Catálogo</Link> <span>/</span>
          <span>{carta.nombre}</span>
        </nav>

        <article className="pro-hero">
          <div className="pro-media">
            <img src={carta.imagen} alt={carta.nombre} />
          </div>

          <div className="pro-info">
            {esAdmin && (
              <div className="pro-admin-bar">
                <span>Modo administrador</span>
                <button type="button" className="pro-btn accent" onClick={() => setEditando(true)}>Editar carta</button>
              </div>
            )}

            <div className="pro-badges">
              {venta && <span className={`pro-badge ${nivel}`}>{textoStock}</span>}
              {carta.expansion && <span className="pro-badge">{carta.expansion}</span>}
              {carta.condicion && <span className="pro-badge">{carta.condicion}</span>}
            </div>

            <h1>{carta.nombre}</h1>

            {venta ? (
              <>
                <div className="pro-price">
                  <strong>${Number(carta.precio).toLocaleString("es-CO")}</strong>
                  <span>COP</span>
                </div>

                <ul className="pro-specs">
                  <li><span>Stock</span><strong>{stock ?? "—"}</strong></li>
                  {carta.condicion && <li><span>Condición</span><strong>{carta.condicion}</strong></li>}
                  {carta.expansion && <li><span>Expansión</span><strong>{carta.expansion}</strong></li>}
                </ul>

                <div className="pro-actions">
                  <div className="pro-qty" aria-label="Cantidad">
                    <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} disabled={cantidad <= 1}>−</button>
                    <span>{Math.min(cantidad, Math.max(1, disponibles))}</span>
                    <button type="button" onClick={() => setCantidad((c) => Math.min(disponibles, c + 1))} disabled={cantidad >= disponibles}>+</button>
                  </div>
                  <span className="btn-pop-wrap">
                    <button type="button" className="pro-btn" onClick={agregarConPop} disabled={agotado}>
                      {agotado ? "Sin stock disponible" : "Agregar al carrito"}
                    </button>
                    {popKey && (
                      <span key={popKey} className="mas-uno" onAnimationEnd={() => setPopKey(null)}>+1</span>
                    )}
                  </span>
                  <button
                    type="button"
                    className={`pro-icon-btn ${enWishlist ? "activo" : ""}`}
                    onClick={toggleWishlist}
                    aria-label="Guardar en wishlist"
                    title={enWishlist ? "Quitar de tu wishlist" : "Guardar en tu wishlist"}
                  >
                    <Heart size={20} fill={enWishlist ? "currentColor" : "none"} />
                  </button>
                </div>

                {cantidadEnCarrito > 0 && (
                  <p className="pro-note">Ya tienes {cantidadEnCarrito} en tu carrito{stock != null ? ` (máx. ${stock})` : ""}</p>
                )}
                {enCarritos >= 1 && (
                  <p className="pro-note">
                    <ShoppingCart size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                    {enCarritos === 1 ? "1 persona la tiene en su carrito" : `${enCarritos} personas la tienen en su carrito`}
                  </p>
                )}
              </>
            ) : (
              <p className="pro-note">Carta de exhibición, no disponible para la venta.</p>
            )}

            <BuyThisCard compra={compra} />
          </div>
        </article>

        <div style={{ marginTop: 32 }}>
          <CarruselRelacionados titulo="También te puede interesar" items={mezclar(relacionadas, accesorios)} />
        </div>
      </div>

      {editando && esAdmin && (
        <EditorCarta
          carta={carta}
          onClose={cerrarEditor}
          onSaved={(nueva) => { setCarta(nueva); cerrarEditor(); }}
          onDeleted={() => navigate(`/catalogo/${carta.juego_id}`)}
        />
      )}
    </section>
  );
}

function mezclar(a, b) {
  const out = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    if (a[i]) out.push(a[i]);
    if (b[i]) out.push(b[i]);
  }
  return out;
}
