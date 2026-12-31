import { Link } from "react-router-dom";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { RESPONSABLE, SEDE, TELEFONO_TIENDA, WHATSAPP_TIENDA } from "../lib/tienda.js";
import "../estilos/pie.css";

const SALUDO = encodeURIComponent("Hola Capsule Corp Gaming, tengo una consulta");

export default function Footer() {
  return (
    <footer className="pie" id="nosotros">
      <div className="pie-ancho">
        <div className="pie-marca">
          <p className="pie-logo">CapsuleCorp <span>Gaming</span></p>
          <p>
            Cartas de One Piece, Pokémon y Magic: The Gathering, accesorios y torneos en Cali.
            Tienda y torneos oficiales Bandai TCG+.
          </p>
        </div>

        <nav aria-labelledby="pie-tienda">
          <h2 id="pie-tienda">Tienda</h2>
          <ul>
            <li><Link to="/">Catálogo de cartas</Link></li>
            <li><Link to="/accesorios">Accesorios</Link></li>
            <li><Link to="/catalogo/5">Preventas</Link></li>
            <li><Link to="/perfil">Mi cuenta y mazos</Link></li>
          </ul>
        </nav>

        <nav aria-labelledby="pie-legal">
          <h2 id="pie-legal">Legal</h2>
          <ul>
            <li><Link to="/privacidad">Datos personales</Link></li>
            <li><Link to="/terminos">Términos y condiciones</Link></li>
            <li><Link to="/cambios">Cambios y garantía</Link></li>
            <li><Link to="/solicitudes">Quejas y solicitudes</Link></li>
          </ul>
        </nav>

        <div>
          <h2>Contacto</h2>
          <ul>
            <li><span><MapPin size={18} aria-hidden="true" />{SEDE}, Valle del Cauca</span></li>
            <li><a href={`tel:+${WHATSAPP_TIENDA}`}><Phone size={18} aria-hidden="true" />{TELEFONO_TIENDA}</a></li>
            <li>
              <a href={`https://wa.me/${WHATSAPP_TIENDA}?text=${SALUDO}`} target="_blank" rel="noreferrer">
                <MessageCircle size={18} aria-hidden="true" />Escríbenos por WhatsApp
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="pie-final">
        <p>© {new Date().getFullYear()} CapsuleCorp Gaming. Todos los derechos reservados.</p>
        {RESPONSABLE.nit && <p>{RESPONSABLE.nombre}, NIT {RESPONSABLE.nit}</p>}
        <p><a href="https://www.sic.gov.co" target="_blank" rel="noreferrer">Superintendencia de Industria y Comercio</a></p>
      </div>
    </footer>
  );
}
