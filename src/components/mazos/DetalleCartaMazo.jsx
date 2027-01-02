import Boton from "../ui/Boton.jsx";
import Modal from "../ui/Modal.jsx";
import Segmento from "../ui/Segmento.jsx";
import { pesos as cop } from "../../lib/pesos.js";
import { fotoDeRespaldo } from "./CartaMazo.jsx";

function textoColeccion({ completa, tienes, cantidad, faltan }) {
  if (completa) return `Tienes las ${cantidad} que pide el mazo`;
  return tienes > 0 ? `Tienes ${tienes} de ${cantidad}, te faltan ${faltan}` : `No la tienes, el mazo pide ${cantidad}`;
}

export default function DetalleCartaMazo({ carta, agregada, artes, onArte, onComprar, onCerrar }) {
  const datos = [
    ["Código", carta.codigo],
    ["Rareza", carta.rarezaActiva || carta.rareza],
    ["Tipo", carta.tipo],
    ["Color", carta.color],
    ["Costo", carta.coste],
    ["Poder", carta.poder],
    ["Counter", carta.counter != null ? `+${carta.counter}` : null],
    ["Expansión", carta.expansion],
  ].filter(([, valor]) => valor);

  return (
    <Modal titulo={carta.nombreActivo || carta.nombre} className="ui-modal-media" onCerrar={onCerrar}>
      <div className="mazo-detalle">
        <img src={carta.imagenActiva || carta.imagen} alt="" onError={fotoDeRespaldo(carta.codigo)} />
        <div>
          {carta.tieneAA && <Segmento etiqueta="Arte de la carta" opciones={artes} activa={carta.esAA ? "aa" : "normal"} onCambiar={onArte} />}
          <dl>
            {datos.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}
          </dl>
          {carta.texto && <p>{carta.texto}</p>}
          <p className={carta.completa ? "mazo-tienes" : "mazo-faltan"}>{textoColeccion(carta)}</p>
          {carta.enTienda ? (
            <div className="mazo-compra">
              <p>{carta.enTienda.stock} disponibles en la tienda<strong>{cop(carta.enTienda.precio)} COP</strong></p>
              <Boton onClick={onComprar}>{agregada === carta.enTienda.id ? "Agregada" : "Agregar al carrito"}</Boton>
            </div>
          ) : (
            <p className="cuenta-nota">Ahora no hay en la tienda.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
