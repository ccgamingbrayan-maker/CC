import { Link, useNavigate } from "react-router-dom";
import { ShoppingCart, Trash2 } from "lucide-react";
import { useCart } from "../lib/CartContext.jsx";
import { useAuth } from "../lib/AuthContext.jsx";
import { imagenLiviana } from "../lib/portada.js";
import Cargando from "../components/Cargando.jsx";
import Boton from "../components/ui/Boton.jsx";
import Cantidad from "../components/ui/Cantidad.jsx";
import "../estilos/compra.css";

const pesos = (n) => `$${Number(n).toLocaleString("es-CO")}`;

export default function Carrito() {
  const { items, cargando, total, subtotal, cambiarCantidad, quitar, vaciar } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  function irAPagar() {
    // El carrito de invitado ya vive en localStorage y se fusiona solo con
    // la cuenta al iniciar sesión (ver CartContext), así que no se pierde nada.
    if (!user) {
      navigate("/login", { state: { modo: "registro", redirect: "/checkout" } });
      return;
    }
    navigate("/checkout");
  }

  if (cargando) return <Cargando texto="Cargando tu carrito…" />;

  if (items.length === 0) {
    return (
      <div className="compra compra-vacia">
        <ShoppingCart size={40} aria-hidden="true" />
        <h1>Tu carrito está vacío</h1>
        <p>Agrega cartas o accesorios y aparecerán aquí.</p>
        <Boton como={Link} to="/">Explorar la tienda</Boton>
      </div>
    );
  }

  return (
    <div className="compra">
      <h1>Tu carrito</h1>

      <div className="compra-columnas">
        <div className="compra-panel">
          <ul className="carro-lista">
            {items.map((i) => {
              const ruta = `/${i.tipo}/${i.item_id}`;
              const enTope = i.stock != null && i.cantidad >= i.stock;
              return (
                <li key={`${i.tipo}-${i.item_id}`}>
                  <Link to={ruta} className="carro-foto" tabIndex={-1} aria-hidden="true">
                    {i.imagen ? <img src={imagenLiviana(i.imagen)} alt="" /> : "Sin imagen"}
                  </Link>
                  <div className="carro-datos">
                    <Link to={ruta}>{i.nombre}</Link>
                    <p>{i.tipo === "carta" ? "Carta" : "Accesorio"}, {pesos(i.precio)} c/u</p>
                    {enTope && <p className="carro-tope">Máximo disponible: {i.stock}</p>}
                  </div>
                  <Cantidad
                    valor={i.cantidad}
                    minimo={0}
                    maximo={i.stock ?? Infinity}
                    etiqueta={`Cantidad de ${i.nombre}`}
                    onCambiar={(delta) => cambiarCantidad(i.tipo, i.item_id, delta)}
                  />
                  <strong className="carro-total">{pesos(i.precio * i.cantidad)}</strong>
                  <Boton variante="texto" icono aria-label={`Quitar ${i.nombre} del carrito`} onClick={() => quitar(i.tipo, i.item_id)}>
                    <Trash2 size={18} />
                  </Boton>
                </li>
              );
            })}
          </ul>
          <Boton variante="texto" onClick={vaciar}>Vaciar carrito</Boton>
        </div>

        <aside className="compra-panel compra-resumen">
          <h2>Resumen</h2>
          <dl>
            <div><dt>Productos</dt><dd>{total}</dd></div>
            <div className="compra-total"><dt>Total</dt><dd>{pesos(subtotal)} <span>COP</span></dd></div>
          </dl>
          <Boton ancho onClick={irAPagar}>Ir a pagar</Boton>
          {!user && <p className="compra-nota">Necesitas una cuenta para pagar. Tu carrito no se pierde.</p>}
        </aside>
      </div>
    </div>
  );
}
