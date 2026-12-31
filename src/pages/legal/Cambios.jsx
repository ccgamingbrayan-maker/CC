import { Link } from "react-router-dom";
import { Documento, Sic } from "./Marco.jsx";

export default function Cambios() {
  return (
    <Documento titulo="Cambios, devoluciones y garantía">
      <h2>Si te arrepientes de la compra</h2>
      <p>
        Es el derecho de retracto. Tienes 5 días hábiles desde que recibes el producto para devolverlo, sin
        dar explicaciones.
      </p>
      <ul>
        <li>Avísanos desde <Link to="/solicitudes">Solicitudes</Link> o por WhatsApp, dentro de esos 5 días.</li>
        <li>Devuelve el producto en las mismas condiciones en que lo recibiste. Las cajas, sobres y mazos sellados deben estar sin abrir.</li>
        <li>El transporte de la devolución lo pagas tú. También puedes traerlo a la tienda.</li>
        <li>Te devolvemos todo lo que pagaste, sin descuentos, en máximo 15 días calendario desde que recibimos el producto y los datos para enviarte el dinero.</li>
      </ul>
      <p>
        La ley no permite el retracto en algunos casos, como los productos hechos a tu medida o los que por su
        naturaleza no se pueden devolver.
      </p>

      <h2>Si el producto llega mal o no es el que pediste</h2>
      <p>
        Avísanos lo antes posible con fotos. Lo revisamos y, si es nuestro error, te entregamos el
        correcto o te devolvemos el dinero. En ese caso el transporte lo pagamos nosotros.
      </p>

      <h2>Garantía legal</h2>
      <ul>
        <li>Productos nuevos: 1 año desde la entrega, salvo que el producto indique otro plazo.</li>
        <li>Cartas y productos usados: 3 meses desde la entrega.</li>
      </ul>
      <p>
        La garantía cubre defectos del producto y no tiene costo, tampoco el transporte. Primero se repara. Si no se
        puede reparar, lo cambiamos o te devolvemos el dinero. Si la falla se repite, tú eliges entre otra reparación, el
        cambio o la devolución.
      </p>
      <p>
        No cubre daños por mal uso, por no seguir las instrucciones, por otra persona o por fuerza mayor. El desgaste
        que ya indicaba el estado de una carta usada tampoco es un defecto.
      </p>

      <h2>Reversión del pago</h2>
      <p>
        Si pagaste por un medio electrónico, puedes pedir que se reverse el pago cuando hubo fraude, no hiciste la
        compra, el producto no llegó, llegó con defectos o no es el que pediste. Tienes 5 días hábiles desde que
        te enteras: avísanos, avisa a tu banco y devuelve el producto si lo recibiste.
      </p>

      <h2>Cuánto tardamos en responder</h2>
      <p>
        Máximo 15 días hábiles. Si no quedas conforme, puedes acudir a la <Sic />.
      </p>
    </Documento>
  );
}
