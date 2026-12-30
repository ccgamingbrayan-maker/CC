import { useState } from "react";
import FotoProducto from "./FotoProducto.jsx";

// Foto grande del producto y, si hay más, las miniaturas para cambiarla.
export default function GaleriaProducto({ producto, fotos = [] }) {
  const [elegida, setElegida] = useState(0);
  const todas = [{ imagen: producto.imagen, texto: producto.nombre }, ...fotos];
  const foto = todas[elegida];

  return (
    <div className="ficha-galeria">
      <div className="ficha-foto">
        {foto.imagen ? <FotoProducto producto={{ ...producto, imagen: foto.imagen }} alt={foto.texto} /> : <p>Sin imagen</p>}
      </div>
      {fotos.length > 0 && (
        <>
          <p className="ficha-pie" aria-live="polite">{foto.texto}</p>
          <ul className="ficha-miniaturas">
            {todas.map((f, i) => (
              <li key={f.imagen}>
                <button type="button" aria-label={`Ver foto: ${f.texto}`} aria-pressed={i === elegida} onClick={() => setElegida(i)}>
                  <img src={f.imagen} alt="" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
