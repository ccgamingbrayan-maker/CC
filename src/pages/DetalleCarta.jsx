import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase.js";
import { useAuth } from "../lib/AuthContext.jsx";
import { listarJuegos } from "../lib/catalogos.js";
import { numeroDeCarta } from "../lib/cartas.js";
import { buscarCartaScryfall, buscarPrintsDesdeUri } from "../lib/scryfall.js";
import { buscarPrintsPokemon } from "../lib/pokemon.js";
import BuyThisCard from "../components/BuyThisCard.jsx";
import Cargando from "../components/Cargando.jsx";
import CarruselRelacionados from "../components/CarruselRelacionados.jsx";
import EditorCarta from "../components/EditorCarta.jsx";
import FichaProducto, { FichaNoEncontrada } from "../components/FichaProducto.jsx";

// Precio de la misma versión en otras tiendas, o null si no se encuentra.
async function buscarEnOtrasTiendas(carta) {
  if (Number(carta.juego_id) === 3) {
    try {
      const versiones = await buscarPrintsPokemon(carta.nombre);
      const match = versiones.find((p) => p.imagen === carta.imagen) ?? versiones[0];
      return match?.compra ?? null;
    } catch (e) {
      console.error("Error buscando print Pokémon para detalle:", e);
    }
  } else {
    try {
      const info = await buscarCartaScryfall(carta.nombre);
      if (info?.printsSearchUri) {
        const versiones = await buscarPrintsDesdeUri(info.printsSearchUri);
        if (versiones && versiones.length > 0) {
          const match = versiones.find((p) => {
            if (!p.image_uris) return false;
            return Object.values(p.image_uris).some((u) => u === carta.imagen) || p.imagen === carta.imagen;
          });
          if (match) {
            return {
              tcgplayer: { precio: match.precios?.usd ?? null, moneda: "USD", url: match.purchase_uris?.tcgplayer ?? null },
              cardmarket: { precio: match.precios?.eur ?? null, moneda: "EUR", url: match.purchase_uris?.cardmarket ?? null },
              cardhoarder: { precio: match.precios?.tix ?? null, moneda: "TIX", url: match.purchase_uris?.cardhoarder ?? null },
            };
          }
        }
      }
    } catch (e) {
      console.error("Error buscando print para detalle:", e);
    }
  }
  return null;
}

export default function DetalleCarta() {
  const id = Number(useParams().cartaId);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, esAdmin } = useAuth();
  const [juegos, setJuegos] = useState([]);
  const [carga, setCarga] = useState({}); // { id, carta }
  const [extras, setExtras] = useState({}); // lo que llega después: compra, enCarritos, relacionadas, accesorios
  const [enWishlist, setEnWishlist] = useState(false);
  const [editorAbierto, setEditorAbierto] = useState(false);

  useEffect(() => {
    listarJuegos().then(setJuegos);
  }, []);

  useEffect(() => {
    let activo = true;
    const sumar = (nuevos) => activo && setExtras((e) => ({ ...e, ...nuevos }));

    async function cargar() {
      const { data } = await supabase.from("cartas").select("*").eq("id", id).single();
      if (!activo) return;
      setExtras({});
      setCarga({ id, carta: data });
      if (!data) return;

      supabase
        .rpc("conteo_en_carritos", { p_tipo: "carta", p_item_id: data.id })
        .then(({ data: total }) => sumar({ enCarritos: Number(total) || 0 }));

      supabase
        .from("cartas")
        .select("id,nombre,imagen,precio")
        .eq("juego_id", data.juego_id)
        .neq("id", data.id)
        .limit(20)
        .then(({ data: otras }) => sumar({ relacionadas: (otras ?? []).map((c) => ({ ...c, tipo: "carta" })) }));

      supabase
        .from("accesorios")
        .select("id,nombre,imagen,precio")
        .order("creado_en", { ascending: false })
        .limit(20)
        .then(({ data: accs }) => sumar({ accesorios: (accs ?? []).map((a) => ({ ...a, tipo: "accesorio" })) }));

      sumar({ compra: await buscarEnOtrasTiendas(data) });
    }
    cargar();
    return () => {
      activo = false;
    };
  }, [id]);

  const carta = carga.id === id ? carga.carta : null;
  const cartaId = carta?.id;
  const userId = user?.id;

  useEffect(() => {
    if (!userId || !cartaId) return;
    let activo = true;
    supabase
      .from("wishlist")
      .select("id")
      .eq("user_id", userId)
      .eq("carta_id", cartaId)
      .maybeSingle()
      .then(({ data }) => activo && setEnWishlist(!!data));
    return () => {
      activo = false;
      setEnWishlist(false);
    };
  }, [userId, cartaId]);

  const relacionados = useMemo(
    () => mezclar(extras.relacionadas ?? [], extras.accesorios ?? []),
    [extras.relacionadas, extras.accesorios]
  );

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
    setEditorAbierto(false);
    if (searchParams.get("editar")) setSearchParams({}, { replace: true });
  }

  if (carga.id !== id) return <Cargando texto="Cargando carta…" />;
  if (!carta) return <FichaNoEncontrada texto="No encontramos esa carta" ruta="/" volver="Ir al inicio" />;

  const juego = juegos.find((j) => j.id === Number(carta.juego_id))?.nombre;
  const { enCarritos = 0 } = extras;
  const editando = esAdmin && (editorAbierto || searchParams.get("editar") === "1");

  return (
    <FichaProducto
      migas={[{ texto: "Inicio", ruta: "/" }, { texto: juego ?? "Catálogo", ruta: `/catalogo/${carta.juego_id}` }]}
      tipo="carta"
      id={carta.id}
      nombre={carta.nombre}
      subtitulo={carta.expansion}
      imagen={carta.imagen}
      precio={carta.precio}
      stock={carta.stock == null ? null : Number(carta.stock)}
      nota={carta.condicion}
      noVenta="Carta de exhibición, no disponible para la venta."
      tituloDetalles="Detalles de la carta"
      detalles={[
        ["Número", numeroDeCarta(carta)],
        ["Set", carta.expansion],
        ["Condición", carta.condicion],
        ["Juego", juego],
      ]}
      avisoCarritos={
        enCarritos >= 1 &&
        (enCarritos === 1 ? "1 persona la tiene en su carrito" : `${enCarritos} personas la tienen en su carrito`)
      }
      editar={esAdmin && { texto: "Editar carta", onClick: () => setEditorAbierto(true) }}
      deseos={{ activo: enWishlist, onClick: toggleWishlist }}
      extra={<BuyThisCard compra={extras.compra} />}
    >
      <CarruselRelacionados key={id} titulo="También te puede interesar" items={relacionados} />

      {editando && (
        <EditorCarta
          carta={carta}
          onClose={cerrarEditor}
          onSaved={(nueva) => {
            setCarga({ id, carta: nueva });
            cerrarEditor();
          }}
          onDeleted={() => navigate(`/catalogo/${carta.juego_id}`)}
        />
      )}
    </FichaProducto>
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
