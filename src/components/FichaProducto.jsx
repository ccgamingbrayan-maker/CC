import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Heart, MapPin, Minus, Pencil, Plus, ShoppingCart } from "lucide-react";
import { useCart } from "../lib/CartContext.jsx";
import { imagenLiviana } from "../lib/portada.js";
import Boton from "./ui/Boton.jsx";
import "../estilos/ficha.css";

function textoExistencias(stock) {
  if (stock == null) return "Disponible";
  if (stock <= 0) return "Agotado";
  if (stock === 1) return "Queda 1";
  return stock <= 3 ? `Quedan ${stock}` : `${stock} disponibles`;
}

// Cuadro de compra. stock null significa que no se lleva la cuenta.
function Compra({ tipo, id, precio, stock, nota, avisoCarritos }) {
  const { items, cambiarCantidad } = useCart();
  const [cantidad, setCantidad] = useState(1);
  const [agregados, setAgregados] = useState(null); // { clave, n } mientras dura la animación

  const enCarrito = items.find((i) => i.tipo === tipo && i.item_id === id)?.cantidad ?? 0;
  const libres = stock == null ? 99 : Math.max(0, stock - enCarrito);
  const elegida = Math.min(cantidad, Math.max(1, libres));

  function agregar() {
    cambiarCantidad(tipo, id, elegida);
    setAgregados({ clave: Date.now(), n: elegida });
    setCantidad(1);
  }

  return (
    <div className="ficha-compra">
      <p className="ficha-entrega"><MapPin size={18} aria-hidden="true" />Recoge en Cali o pide envío</p>
      <div className="ficha-caja">
        {nota && <p className="ficha-nota">{nota}</p>}
        <p className="ficha-precio">${Number(precio).toLocaleString("es-CO")} <span>COP</span></p>
        <p className={stock == null || stock > 3 ? "ficha-hay" : "ficha-pocas"}>{textoExistencias(stock)}</p>

        <div className="ficha-acciones">
          {libres > 0 && (
            <div className="ficha-cantidad" role="group" aria-label="Cantidad">
              <button type="button" aria-label="Menos" onClick={() => setCantidad(elegida - 1)} disabled={elegida <= 1}>
                <Minus size={16} />
              </button>
              <output aria-live="polite">{elegida}</output>
              <button type="button" aria-label="Más" onClick={() => setCantidad(elegida + 1)} disabled={elegida >= libres}>
                <Plus size={16} />
              </button>
            </div>
          )}
          <div className="ficha-agregar">
            <Boton ancho onClick={agregar} disabled={libres <= 0}>
              {libres > 0 ? "Agregar al carrito" : stock <= 0 ? "Agotado" : "No quedan más unidades"}
            </Boton>
            {agregados && (
              <span key={agregados.clave} className="ficha-sumados" aria-hidden="true" onAnimationEnd={() => setAgregados(null)}>
                +{agregados.n}
              </span>
            )}
          </div>
        </div>

        <div role="status">
          {enCarrito > 0 && <p className="ficha-nota">Ya tienes {enCarrito} en tu <Link to="/carrito">carrito</Link>.</p>}
        </div>
        {avisoCarritos && <p className="ficha-nota"><ShoppingCart size={16} aria-hidden="true" />{avisoCarritos}</p>}
      </div>
    </div>
  );
}

/*
  Página de una carta o un accesorio.
  migas: [{ texto, ruta }], detalles: [[nombre, valor]], editar: { texto, onClick }, deseos: { activo, onClick }
*/
export default function FichaProducto({
  migas, tipo, id, nombre, subtitulo, imagen, precio, stock, nota, noVenta,
  tituloDetalles, detalles, descripcion, avisoCarritos, editar, deseos, extra, children,
}) {
  const presentes = detalles.filter(([, valor]) => valor != null && valor !== "");

  return (
    <div className="ficha">
      <div className="ficha-ancho">
        <nav className="ficha-migas" aria-label="Estás en">
          {migas.map((m) => (
            <span key={m.ruta}><Link to={m.ruta}>{m.texto}</Link><ChevronRight size={14} aria-hidden="true" /></span>
          ))}
          <span aria-current="page">{nombre}</span>
        </nav>

        <header className="ficha-titulo">
          <div>
            <h1>{nombre}</h1>
            {subtitulo && <p>{subtitulo}</p>}
          </div>
          {editar && (
            <Boton variante="secundario" onClick={editar.onClick}><Pencil size={18} aria-hidden="true" />{editar.texto}</Boton>
          )}
        </header>

        <div className="ficha-columnas">
          <div className="ficha-foto">
            {imagen ? <img src={imagenLiviana(imagen)} alt={nombre} /> : <p>Sin imagen</p>}
          </div>

          <div className="ficha-lado">
            {precio != null
              ? <Compra key={`${tipo}-${id}`} {...{ tipo, id, precio, stock, nota, avisoCarritos }} />
              : <p className="ficha-no-venta">{noVenta}</p>}
            {deseos && precio != null && (
              <Boton variante="secundario" ancho aria-pressed={deseos.activo} onClick={deseos.onClick}>
                <Heart size={20} fill={deseos.activo ? "currentColor" : "none"} className={deseos.activo ? "ficha-corazon" : ""} aria-hidden="true" />
                {deseos.activo ? "Guardada en tu wishlist" : "Guardar en wishlist"}
              </Boton>
            )}
          </div>

          <div className="ficha-detalles">
            {presentes.length > 0 && (
              <section>
                <h2>{tituloDetalles}</h2>
                <dl>
                  {presentes.map(([campo, valor]) => <div key={campo}><dt>{campo}:</dt> <dd>{valor}</dd></div>)}
                </dl>
              </section>
            )}
            {descripcion && <section><h2>Descripción</h2><p className="ficha-descripcion">{descripcion}</p></section>}
            {extra}
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}

export function FichaNoEncontrada({ texto, ruta, volver }) {
  return (
    <div className="ficha">
      <div className="ficha-ancho ficha-vacia">
        <h1>{texto}</h1>
        <p>Puede que ya no esté en la tienda.</p>
        <Boton como={Link} to={ruta}>{volver}</Boton>
      </div>
    </div>
  );
}
