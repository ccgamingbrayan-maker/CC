import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Layers,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Minus,
  Moon,
  Plus,
  ShoppingCart,
  Sun,
  Trash2,
  Trophy,
  User,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext.jsx";
import { useCart } from "../lib/CartContext.jsx";
import { listarJuegos, listarSetsPorJuego } from "../lib/catalogos.js";
import { alternarTema, useTema } from "../lib/tema.js";
import { SEDE } from "../lib/tienda.js";
import BuscadorNav from "./BuscadorNav.jsx";
import MenuCelular from "./MenuCelular.jsx";
import Logo from "./ui/Logo.jsx";
import "../estilos/encabezado.css";

// Botón con un panel debajo. Se cierra al hacer clic fuera o con Escape.
function Desplegable({ className, etiqueta, boton, children }) {
  const [abierto, setAbierto] = useState(false);
  const cajaRef = useRef(null);
  const botonRef = useRef(null);
  const cerrar = () => setAbierto(false);

  useEffect(() => {
    if (!abierto) return;
    function clicFuera(e) {
      if (!cajaRef.current?.contains(e.target)) setAbierto(false);
    }
    function tecla(e) {
      if (e.key !== "Escape") return;
      setAbierto(false);
      botonRef.current?.focus();
    }
    document.addEventListener("mousedown", clicFuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", clicFuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  return (
    <div className={`cab-desplegable ${className}`} ref={cajaRef}>
      <button
        type="button"
        ref={botonRef}
        className="cab-icono"
        aria-label={etiqueta}
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
      >
        {boton}
      </button>
      {abierto && <div className="cab-panel">{children(cerrar)}</div>}
    </div>
  );
}

function MenuCuenta({ cerrar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function salir() {
    await logout();
    cerrar();
    navigate("/", { replace: true });
  }

  if (!user) {
    return (
      <div className="cab-lista">
        <Link to="/login" onClick={cerrar}><LogIn size={18} />Iniciar sesión</Link>
        <Link to="/login" state={{ modo: "registro" }} onClick={cerrar}><UserPlus size={18} />Crear cuenta</Link>
      </div>
    );
  }

  return (
    <>
      <div className="cab-quien">
        {user.user_metadata?.nombre && <strong>{user.user_metadata.nombre}</strong>}
        <span>{user.email}</span>
      </div>
      <div className="cab-lista">
        <Link to="/perfil" onClick={cerrar}><User size={18} />Mi perfil</Link>
        <Link to="/perfil?tab=coleccion" onClick={cerrar}><Layers size={18} />Mi colección</Link>
        <Link to="/perfil?tab=torneos" onClick={cerrar}><Trophy size={18} />Mis torneos</Link>
        <button type="button" onClick={salir}><LogOut size={18} />Cerrar sesión</button>
      </div>
    </>
  );
}

function MiniCarrito({ cerrar }) {
  const { items, subtotal, cambiarCantidad, quitar } = useCart();

  if (items.length === 0) return <p className="cab-vacio">Tu carrito está vacío.</p>;

  return (
    <>
      <ul className="cab-productos">
        {items.slice(0, 5).map((i) => (
          <li key={`${i.tipo}-${i.item_id}`}>
            <Link to={`/${i.tipo}/${i.item_id}`} onClick={cerrar} tabIndex={-1} aria-hidden="true">
              {i.imagen ? <img src={i.imagen} alt="" /> : <span className="cab-sin-img" />}
            </Link>
            <div>
              <Link to={`/${i.tipo}/${i.item_id}`} className="cab-nombre" onClick={cerrar}>{i.nombre}</Link>
              <div className="cab-cantidad">
                <button type="button" onClick={() => cambiarCantidad(i.tipo, i.item_id, -1)} aria-label="Quitar uno">
                  <Minus size={14} />
                </button>
                <span>{i.cantidad}</span>
                <button
                  type="button"
                  onClick={() => cambiarCantidad(i.tipo, i.item_id, 1)}
                  disabled={i.stock != null && i.cantidad >= i.stock}
                  aria-label="Agregar uno"
                >
                  <Plus size={14} />
                </button>
                <button type="button" onClick={() => quitar(i.tipo, i.item_id)} aria-label={`Quitar ${i.nombre}`}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            <strong>${(i.precio * i.cantidad).toLocaleString("es-CO")}</strong>
          </li>
        ))}
      </ul>
      {items.length > 5 && <p className="cab-mas">y {items.length - 5} producto(s) más</p>}
      <div className="cab-pie">
        <p>Subtotal <strong>${subtotal.toLocaleString("es-CO")} COP</strong></p>
        <Link to="/carrito" className="ui-boton ui-boton-principal ui-boton-ancho" onClick={cerrar}>
          Ver carrito completo
        </Link>
      </div>
    </>
  );
}

// Un juego de la barra negra. Con mouse se abre al pasar; con teclado o toque, con la flecha.
function JuegoNav({ juego, sets, actual }) {
  const [abierto, setAbierto] = useState(false);
  const flechaRef = useRef(null);
  const ruta = `/catalogo/${juego.id}`;
  const cerrar = () => setAbierto(false);

  return (
    <li
      onPointerEnter={(e) => e.pointerType === "mouse" && setAbierto(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && cerrar()}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && cerrar()}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !abierto) return;
        cerrar();
        flechaRef.current?.focus();
      }}
    >
      <Link to={ruta} aria-current={actual ? "page" : undefined} onClick={cerrar}>{juego.nombre}</Link>
      {sets.length > 0 && (
        <button
          type="button"
          ref={flechaRef}
          aria-label={`Sets de ${juego.nombre}`}
          aria-expanded={abierto}
          onClick={(e) => setAbierto((v) => (e.detail > 0 && e.nativeEvent.pointerType === "mouse" ? true : !v))}
        >
          <ChevronDown size={16} />
        </button>
      )}
      {abierto && sets.length > 0 && (
        <div className={`cab-sets ${sets.length > 8 ? "cab-sets-doble" : ""}`}>
          <Link to={ruta} className="cab-sets-todas" onClick={cerrar}>Todas las cartas de {juego.nombre}</Link>
          <div>
            {sets.map((s) => (
              <Link key={s} to={`${ruta}?set=${encodeURIComponent(s)}`} onClick={cerrar}>{s}</Link>
            ))}
          </div>
        </div>
      )}
    </li>
  );
}

export default function Navbar() {
  const { user, esAdmin } = useAuth();
  const { total } = useCart();
  const { pathname } = useLocation();
  const tema = useTema();
  const [juegos, setJuegos] = useState([]);
  const [sets, setSets] = useState({});
  const [menuCelular, setMenuCelular] = useState(false);

  useEffect(() => {
    listarJuegos().then(setJuegos);
    listarSetsPorJuego().then(setSets);
  }, []);

  const nombre = user ? user.user_metadata?.nombre || user.email?.split("@")[0] : "Entrar";
  const enAccesorios = pathname.startsWith("/accesorio");
  const cambiarA = tema === "claro" ? "oscuro" : "claro";

  return (
    <header className="cab">
      <div className="cab-sup">
        <div className="cab-ancho">
          <button
            type="button"
            className="cab-icono cab-abrir"
            aria-label="Abrir menú"
            aria-haspopup="dialog"
            onClick={() => setMenuCelular(true)}
          >
            <Menu size={24} />
          </button>

          <Link to="/" className="cab-logo"><Logo /></Link>

          <p className="cab-sede">
            <MapPin size={20} aria-hidden="true" />
            <span>Recoge en tienda<strong>{SEDE}</strong></span>
          </p>

          <BuscadorNav juegos={juegos} />

          <div className="cab-acciones">
            <button
              type="button"
              className="cab-icono cab-tema"
              onClick={alternarTema}
              aria-label={`Cambiar a tema ${cambiarA}`}
              title={`Tema ${cambiarA}`}
            >
              {tema === "claro" ? <Moon size={22} /> : <Sun size={22} />}
            </button>

            <Desplegable
              className="cab-cuenta"
              etiqueta={user ? `Cuenta de ${nombre}` : "Entrar o crear cuenta"}
              boton={<><span>{nombre}</span><User size={22} /></>}
            >
              {(cerrar) => <MenuCuenta cerrar={cerrar} />}
            </Desplegable>

            <Desplegable
              className="cab-carrito"
              etiqueta={`Carrito de compras, ${total} ${total === 1 ? "producto" : "productos"}`}
              boton={<><ShoppingCart size={22} />{total > 0 && <b>{total}</b>}</>}
            >
              {(cerrar) => <MiniCarrito cerrar={cerrar} />}
            </Desplegable>
          </div>
        </div>
      </div>

      <nav className="cab-nav" aria-label="Tienda">
        <ul className="cab-ancho">
          {juegos.map((j) => (
            <JuegoNav key={j.id} juego={j} sets={sets[j.id] ?? []} actual={pathname === `/catalogo/${j.id}`} />
          ))}
          <li>
            <Link to="/accesorios" aria-current={enAccesorios ? "page" : undefined}>Accesorios</Link>
          </li>
          {esAdmin && (
            <li className="cab-admin">
              <Link to="/admin/pedidos" aria-current={pathname.startsWith("/admin") ? "page" : undefined}>
                Administrar
              </Link>
            </li>
          )}
        </ul>
      </nav>

      {menuCelular && (
        <MenuCelular juegos={juegos} sets={sets} esAdmin={esAdmin} onCerrar={() => setMenuCelular(false)} />
      )}
    </header>
  );
}
