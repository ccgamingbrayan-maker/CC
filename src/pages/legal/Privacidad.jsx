import { Link } from "react-router-dom";
import { DatosTienda, Documento, Sic } from "./Marco.jsx";

export default function Privacidad() {
  return (
    <Documento titulo="Política de tratamiento de datos personales">
      <p>
        Aquí explicamos qué datos tuyos guardamos, para qué los usamos y cómo puedes consultarlos, corregirlos o
        borrarlos. Seguimos la Ley 1581 de 2012 y el Decreto 1377 de 2013.
      </p>

      <h2>Quién responde por tus datos</h2>
      <DatosTienda />
      <p>El responsable de la tienda atiende directamente las consultas y los reclamos sobre datos personales.</p>

      <h2>Qué datos guardamos</h2>
      <ul>
        <li>De tu cuenta: nombre, correo, teléfono si lo escribes, nickname y Bandai ID. La contraseña se guarda cifrada y no podemos verla.</li>
        <li>De tus compras: productos, valor, forma de pago, ciudad y dirección de envío, y las notas del pedido.</li>
        <li>De los torneos: inscripciones, pagos, resultados, premios y CC Coins.</li>
        <li>De tu perfil: colección, mazos, wishlist, mensajes y una foto, si nos la das. La foto es voluntaria.</li>
        <li>De tus solicitudes: lo que nos escribes y lo que te respondemos.</li>
      </ul>
      <p>No guardamos datos de tarjetas ni claves bancarias. No te pedimos datos sensibles, como salud, religión o huellas.</p>

      <h2>Para qué los usamos</h2>
      <ul>
        <li>Crear y proteger tu cuenta.</li>
        <li>Preparar, cobrar y entregar tus pedidos.</li>
        <li>Organizar torneos, publicar resultados entre los participantes y entregar premios.</li>
        <li>Llevar las cuentas y los préstamos de cartas que tengas con la tienda.</li>
        <li>Responder tus solicitudes, cambios y garantías.</li>
        <li>Avisarte de pedidos, torneos y novedades de la tienda. Puedes pedirnos que no te enviemos novedades.</li>
        <li>Cumplir las obligaciones contables, de impuestos y con las autoridades.</li>
      </ul>
      <p>No vendemos ni alquilamos tus datos.</p>

      <h2>Con quién los compartimos</h2>
      <p>Solo con quien hace falta para que la tienda funcione:</p>
      <ul>
        <li>La transportadora, con tu nombre, teléfono y dirección, cuando pides envío.</li>
        <li>Los servicios que guardan la información y muestran la página, Supabase y Vercel, y los de correo y mensajes, Google y WhatsApp.</li>
        <li>Las autoridades, cuando la ley lo ordene.</li>
      </ul>
      <p>
        Algunos de estos servicios están fuera de Colombia: la información se guarda en Canadá y puede pasar por
        Estados Unidos. Al autorizar el tratamiento aceptas también ese envío.
      </p>

      <h2>Menores de edad</h2>
      <p>
        Si tienes menos de 18 años, tu padre, madre o representante legal debe leer esta política y autorizar el uso
        de tus datos antes de que crees la cuenta. Esa persona puede pedirnos en cualquier momento que los
        corrijamos o borremos. Solo usamos los datos de menores para sus compras y torneos, y respetando sus derechos.
      </p>

      <h2>Tus derechos</h2>
      <ul>
        <li>Conocer, actualizar y corregir tus datos, gratis.</li>
        <li>Pedir prueba de la autorización que nos diste.</li>
        <li>Saber cómo hemos usado tus datos.</li>
        <li>Quitar la autorización o pedir que borremos tus datos, salvo los que la ley nos obligue a conservar.</li>
        <li>Quejarte ante la <Sic />, después de haber hecho la consulta o el reclamo con nosotros.</li>
      </ul>

      <h2>Cómo ejercerlos</h2>
      <p>
        Escríbenos desde <Link to="/solicitudes">Solicitudes</Link>, al correo o al WhatsApp de la tienda. Dinos tu
        nombre, un contacto y qué necesitas. Podemos pedirte que confirmes que eres el dueño de los datos.
      </p>
      <ul>
        <li>Consultas: respondemos en máximo 10 días hábiles. Si no alcanzamos, te decimos por qué y respondemos en los 5 días hábiles siguientes.</li>
        <li>Reclamos para corregir o borrar: respondemos en máximo 15 días hábiles. Si no alcanzamos, te decimos por qué y respondemos en los 8 días hábiles siguientes.</li>
        <li>Si a tu reclamo le falta información, te la pedimos en los 5 días siguientes. Si pasan 2 meses sin respuesta, entendemos que lo retiras.</li>
      </ul>
      <p>También puedes corregir tu nombre, nickname y teléfono en <Link to="/perfil">Mi cuenta</Link>.</p>

      <h2>Lo que se guarda en tu navegador</h2>
      <p>
        La página guarda en tu navegador la sesión, el carrito y tus preferencias, como el modo claro u oscuro. Es lo
        necesario para que funcione. No usamos cookies de publicidad ni de seguimiento.
      </p>

      <h2>Seguridad</h2>
      <p>
        La información viaja cifrada, cada cliente ve únicamente lo suyo y solo el administrador puede ver los
        datos de los clientes.
      </p>

      <h2>Cuánto tiempo los guardamos</h2>
      <p>
        Mientras tengas cuenta o una relación con la tienda, o hasta que pidas borrarlos. Los registros de compras y
        pagos se conservan hasta 10 años, por las normas contables.
      </p>

      <h2>Cambios en esta política</h2>
      <p>
        Si hacemos un cambio importante te avisaremos antes, por la página o por correo. Si cambia para qué usamos
        tus datos, te pediremos una nueva autorización.
      </p>
    </Documento>
  );
}
