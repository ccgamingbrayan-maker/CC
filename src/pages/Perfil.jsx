import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Bell, Heart, Layers, Package, Sparkles, Trophy, User } from "lucide-react";
import { useAuth } from "../lib/AuthContext.jsx";
import { obtenerNotificacionesUsuario } from "../lib/notificaciones.js";
import Cargando from "../components/Cargando.jsx";
import ColeccionFisica from "../components/ColeccionFisica.jsx";
import CreadorDecks from "../components/CreadorDecks.jsx";
import ModuloNotificaciones from "../components/ModuloNotificaciones.jsx";
import MisDatos from "../components/perfil/MisDatos.jsx";
import MisPedidos from "../components/perfil/MisPedidos.jsx";
import MisTorneos from "../components/perfil/MisTorneos.jsx";
import MiWishlist from "../components/perfil/MiWishlist.jsx";
import "../estilos/perfil.css";

const SECCIONES = [
  ["datos", "Mis datos", User],
  ["coleccion", "Colección", Layers],
  ["decks", "Mazos", Sparkles],
  ["wishlist", "Wishlist", Heart],
  ["pedidos", "Pedidos", Package],
  ["torneos", "Torneos", Trophy],
  ["mensajes", "Mensajes", Bell],
];

export default function Perfil() {
  const { user, esAdmin, cargando } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(() => searchParams.get("tab") || "coleccion");
  const nav = useRef(null);
  const [noLeidasTotal, setNoLeidasTotal] = useState(0);

  // Cargar contador de mensajes no leídos
  useEffect(() => {
    if (!user) return;
    obtenerNotificacionesUsuario(user)
      .then((data) => {
        if (Array.isArray(data)) {
          setNoLeidasTotal(data.filter((n) => !n.leido).length);
        }
      })
      .catch(() => {});
  }, [user]);

  // Sincronizar el estado del tab si cambia el parámetro de búsqueda en la URL
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam === "gestion_torneos" && esAdmin) {
      navigate("/admin/torneos", { replace: true });
      return;
    }
    if (tabParam && ["datos", "coleccion", "decks", "wishlist", "pedidos", "torneos", "mensajes", "notificaciones"].includes(tabParam)) {
      setTab(tabParam === "notificaciones" ? "mensajes" : tabParam);
    }
  }, [searchParams, esAdmin, navigate]);

  useEffect(() => {
    if (!cargando && !user) navigate("/login", { replace: true });
  }, [cargando, user, navigate]);

  // En celular el menú se desliza: deja a la vista la sección abierta.
  useEffect(() => {
    const actual = nav.current?.querySelector("[aria-current]");
    if (actual) nav.current.scrollLeft = actual.offsetLeft - nav.current.offsetLeft - 16;
  }, [tab, cargando, user, noLeidasTotal]);

  function abrir(id) {
    setTab(id);
    if (id === "mensajes") setNoLeidasTotal(0);
  }

  if (cargando) return <Cargando texto="Cargando tu perfil…" />;
  if (!user) return null;

  const { nombre, nickname } = user.user_metadata ?? {};
  const desde = new Date(user.created_at).toLocaleDateString("es-CO", { year: "numeric", month: "long" });

  return (
    <div className="cuenta">
      <aside className="cuenta-lado">
        <div className="cuenta-quien">
          <strong>{nombre || "Mi cuenta"}</strong>
          <span>{nickname ? `@${nickname} en Bandai TCG+` : "Falta tu nickname de Bandai TCG+"}</span>
          <span>Cliente desde {desde}</span>
        </div>
        <nav className="cuenta-nav" aria-label="Secciones del perfil" ref={nav}>
          {SECCIONES.map(([id, texto, Icono]) => (
            <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => abrir(id)}>
              <Icono size={18} aria-hidden="true" />
              {texto}
              {id === "mensajes" && noLeidasTotal > 0 && <b aria-label={`${noLeidasTotal} sin leer`}>{noLeidasTotal}</b>}
            </button>
          ))}
        </nav>
      </aside>

      <div className="cuenta-cuerpo">
        {tab === "datos" && <MisDatos user={user} />}
        {tab === "coleccion" && <ColeccionFisica user={user} />}
        {tab === "decks" && <CreadorDecks user={user} />}
        {tab === "wishlist" && <MiWishlist user={user} />}
        {tab === "pedidos" && <MisPedidos user={user} />}
        {tab === "torneos" && <MisTorneos user={user} />}
        {tab === "mensajes" && <ModuloNotificaciones user={user} esAdmin={esAdmin} />}
      </div>
    </div>
  );
}
