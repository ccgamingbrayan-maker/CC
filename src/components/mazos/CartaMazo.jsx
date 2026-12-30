import Boton from "../ui/Boton.jsx";

const FOTO_BASE = "https://www.optcgapi.com/media/static/Card_Images/";
export const cop = (n) => `$${Number(n || 0).toLocaleString("es-CO")}`;

export function Tienes({ carta }) {
  return (
    <span className={carta.completa ? "mazo-tienes" : "mazo-faltan"}>
      {carta.completa ? "La tienes completa" : `Tienes ${carta.tienes} de ${carta.cantidad}`}
    </span>
  );
}

export function fotoDeRespaldo(codigo) {
  return (e) => {
    e.target.onerror = null;
    e.target.src = `${FOTO_BASE}${codigo}.jpg`;
  };
}

export default function CartaMazo({ carta, agregada, onVer, onArte, onComprar }) {
  const nombre = carta.nombreActivo || carta.nombre;
  const comprable = carta.faltan > 0 && carta.enTienda;

  return (
    <li>
      <button type="button" className="mazo-carta" onClick={onVer}>
        <span className="fila-foto">
          <img src={carta.imagenActiva || carta.imagen} alt="" loading="lazy" onError={fotoDeRespaldo(carta.codigo)} />
          <b>{carta.cantidad}×</b>
        </span>
        <span className="fila-nombre">{nombre}</span>
        <span className="cuenta-nota">{carta.codigo}, {carta.rarezaActiva || carta.rareza}</span>
        <Tienes carta={carta} />
      </button>
      {(carta.tieneAA || comprable) && (
        <div>
          {comprable && (
            <Boton ancho aria-label={`Agregar al carrito: ${nombre}`} onClick={onComprar}>
              {agregada === carta.enTienda.id ? "Agregada" : `Comprar ${cop(carta.enTienda.precio)}`}
            </Boton>
          )}
          {carta.tieneAA && (
            <Boton variante="texto" ancho onClick={onArte}>{carta.esAA ? "Ver arte normal" : "Ver arte alternativo"}</Boton>
          )}
        </div>
      )}
    </li>
  );
}
