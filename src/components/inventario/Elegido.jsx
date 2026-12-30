import Boton from "../ui/Boton.jsx";
import { enPesos } from "./Rejilla.jsx";

// Producto que se va a publicar, con su precio de referencia y el botón de descartar.
export default function Elegido({ imagen, nombre, nota, usd, onUsarPrecio, onDescartar }) {
  return (
    <>
      <div className="inventario-elegido">
        {imagen && <img src={imagen} alt="" />}
        <div>
          <h2>{nombre}</h2>
          <p className="cuenta-nota">{nota}</p>
          <Boton variante="texto" onClick={onDescartar}>Elegir otro</Boton>
        </div>
      </div>
      {usd != null && (
        <p className="inventario-referencia">
          <span>Referencia: US$ {usd}</span>
          <Boton variante="secundario" onClick={() => onUsarPrecio(String(enPesos(usd)))}>
            Usar ${enPesos(usd).toLocaleString("es-CO")}
          </Boton>
        </p>
      )}
    </>
  );
}
