import { NavLink } from "react-router-dom";
import { VIGENTE_DESDE } from "../../lib/legal.js";
import { RESPONSABLE, SEDE, TELEFONO_TIENDA, WHATSAPP_TIENDA } from "../../lib/tienda.js";
import "../../estilos/legal.css";

const PAGINAS = [
  ["/privacidad", "Datos personales"],
  ["/terminos", "Términos y condiciones"],
  ["/cambios", "Cambios y garantía"],
  ["/solicitudes", "Solicitudes"],
];

// Menú común de las páginas legales.
export function Marco({ children }) {
  return (
    <div className="legal">
      <nav className="legal-menu" aria-label="Información legal">
        <ul>
          {PAGINAS.map(([ruta, texto]) => <li key={ruta}><NavLink to={ruta}>{texto}</NavLink></li>)}
        </ul>
      </nav>
      <div>{children}</div>
    </div>
  );
}

export function Documento({ titulo, children }) {
  return (
    <Marco>
      <article className="legal-hoja">
        <h1>{titulo}</h1>
        <p className="legal-fecha">Vigente desde el {VIGENTE_DESDE}</p>
        {children}
      </article>
    </Marco>
  );
}

export function DatosTienda() {
  return (
    <dl className="legal-datos">
      <div><dt>Tienda</dt><dd>CapsuleCorp Gaming</dd></div>
      <div><dt>Responsable</dt><dd>{RESPONSABLE.nombre}</dd></div>
      {RESPONSABLE.nit && <div><dt>NIT</dt><dd>{RESPONSABLE.nit}</dd></div>}
      <div><dt>Dirección</dt><dd>{SEDE}, Valle del Cauca, Colombia</dd></div>
      <div><dt>Correo</dt><dd><a href={`mailto:${RESPONSABLE.correo}`}>{RESPONSABLE.correo}</a></dd></div>
      <div><dt>Teléfono</dt><dd><a href={`https://wa.me/${WHATSAPP_TIENDA}`} target="_blank" rel="noreferrer">{TELEFONO_TIENDA}</a></dd></div>
    </dl>
  );
}

export const Sic = ({ children = "Superintendencia de Industria y Comercio" }) => (
  <a href="https://www.sic.gov.co" target="_blank" rel="noreferrer">{children}</a>
);
