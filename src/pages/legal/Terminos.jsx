import { Link } from "react-router-dom";
import { DatosTienda, Documento, Sic } from "./Marco.jsx";

export default function Terminos() {
  return (
    <Documento titulo="Términos y condiciones">
      <p>Estas son las reglas para comprar y usar la página. Nada de lo que dice aquí te quita los derechos que te da la ley colombiana.</p>

      <h2>Quién te vende</h2>
      <DatosTienda />

      <h2>Quién puede comprar</h2>
      <p>
        Personas mayores de 18 años. Si eres menor, necesitas la autorización expresa de tu padre, madre o
        representante legal. Podemos pedir que esa persona nos la confirme antes de entregar el pedido.
      </p>

      <h2>Productos y precios</h2>
      <ul>
        <li>Los precios están en pesos colombianos e incluyen los impuestos que correspondan.</li>
        <li>El precio de los productos no incluye el envío. Al hacer el pedido eliges tu ciudad y ves cuánto cuesta, con el empaque, antes de confirmar. Si tu municipio no está en la lista, te lo decimos por WhatsApp antes de que pagues.</li>
        <li>En cada carta indicamos su estado, idioma y expansión cuando aplica. Si tienes dudas, pídenos fotos antes de comprar.</li>
        <li>El contenido de los sobres y cajas selladas es al azar y lo define el fabricante. No garantizamos qué cartas salen.</li>
      </ul>

      <h2>Cómo se hace un pedido</h2>
      <p>
        Antes de confirmar ves el resumen con los productos y el total. Al pulsar “Hacer pedido” reservamos los
        productos y te mostramos el número del pedido, que también queda en <Link to="/perfil?tab=pedidos">Mis pedidos</Link>.
      </p>
      <p>
        Pagas por Bre-B, o en efectivo si recoges en la tienda. El pedido queda confirmado cuando recibimos el pago. Si
        no lo recibimos, podemos cancelarlo después de avisarte, sin ningún cobro para ti.
      </p>

      <h2>Cupones</h2>
      <ul>
        <li>Se usa un cupón por pedido. Al aplicarlo ves cuánto descuenta antes de comprar.</li>
        <li>Algunos tienen compra mínima, descuento máximo, fecha final o cantidad limitada. Si no se cumple una condición, te lo decimos al aplicarlo.</li>
        <li>No se cambian por dinero. Si devuelves la compra, te devolvemos lo que pagaste.</li>
      </ul>

      <h2>Entrega</h2>
      <ul>
        <li>Puedes recoger en la tienda, en Cali, o pedir envío a cualquier lugar del país.</li>
        <li>Acordamos contigo la fecha de entrega. Si no acordamos una, entregamos en máximo 30 días calendario desde el día siguiente al pedido.</li>
        <li>Si no cumplimos la fecha o el producto se agota, puedes cancelar y te devolvemos todo lo pagado en máximo 15 días calendario.</li>
      </ul>

      <h2>Preventas</h2>
      <p>
        Son productos que todavía no han salido. La fecha de entrega aparece en cada uno y al comprar aceptas ese
        plazo. Si el fabricante la cambia te avisamos de inmediato, y puedes esperar o pedir la devolución de todo tu dinero.
      </p>

      <h2>Cambios, devoluciones y garantía</h2>
      <p>Tienes derecho a devolver una compra y a la garantía legal. Mira cómo en <Link to="/cambios">Cambios y garantía</Link>.</p>

      <h2>Tu cuenta</h2>
      <p>
        Escribe datos verdaderos y cuida tu contraseña. Avísanos si crees que alguien entró a tu cuenta. Podemos
        cerrar cuentas usadas para fraude o para dañar la página o a otras personas.
      </p>

      <h2>Marcas e imágenes</h2>
      <p>
        One Piece, Pokémon, Magic: The Gathering, Riftbound y los demás juegos, con sus nombres e imágenes, son de sus
        dueños. Los usamos para identificar los productos que vendemos.
      </p>

      <h2>Datos personales</h2>
      <p>Los tratamos según nuestra <Link to="/privacidad">política de tratamiento de datos</Link>.</p>

      <h2>Quejas y reclamos</h2>
      <p>
        Escríbenos desde <Link to="/solicitudes">Solicitudes</Link>. Te damos un número de radicado para hacer
        seguimiento y respondemos en máximo 15 días hábiles. Si no quedas conforme, puedes acudir a
        la <Sic />, que protege a los consumidores en Colombia.
      </p>

      <h2>Ley que se aplica</h2>
      <p>
        Se aplica la ley colombiana, en especial la Ley 1480 de 2011. Si cambiamos estos términos, a tu pedido
        se le aplican los que estaban vigentes cuando lo hiciste.
      </p>
    </Documento>
  );
}
