import Boton from "../ui/Boton.jsx";
import Tabla from "../ui/Tabla.jsx";
import { pesos as cop } from "../../lib/pesos.js";
import { fotoDeRespaldo, Tienes } from "./CartaMazo.jsx";

export default function ListaMazo({ titulo, cartas, agregada, onVer, onArte, onComprar }) {
  const copias = cartas.reduce((suma, c) => suma + c.cantidad, 0);
  const columnas = [
    { id: "cantidad", titulo: "Copias", celda: (c) => <strong>{c.cantidad}×</strong> },
    {
      id: "carta",
      titulo: "Carta",
      celda: (c) => (
        <button type="button" className="mazo-fila" onClick={() => onVer(c)}>
          <img src={c.imagenActiva || c.imagen} alt="" loading="lazy" onError={fotoDeRespaldo(c.codigo)} />
          <span>
            <strong>{c.nombreActivo || c.nombre}</strong>
            <span className="cuenta-nota">{[c.codigo, c.rarezaActiva || c.rareza, c.color, c.expansion].filter(Boolean).join(", ")}</span>
          </span>
        </button>
      ),
    },
    { id: "coleccion", titulo: "Tu colección", celda: (c) => <Tienes carta={c} /> },
    {
      id: "tienda",
      titulo: "Tienda",
      numero: true,
      celda: (c) => (c.enTienda ? <span><strong>{cop(c.enTienda.precio)}</strong><br /><span className="cuenta-nota">{c.enTienda.stock} disponibles</span></span> : <span className="cuenta-nota">No hay</span>),
    },
    {
      id: "acciones",
      titulo: "",
      numero: true,
      celda: (c) => (
        <span className="mazo-botones">
          {c.tieneAA && <Boton variante="texto" onClick={() => onArte(c)}>{c.esAA ? "Arte normal" : "Arte alternativo"}</Boton>}
          {c.faltan > 0 && c.enTienda && (
            <Boton variante="secundario" aria-label={`Agregar al carrito: ${c.nombreActivo || c.nombre}`} onClick={() => onComprar(c)}>
              {agregada === c.enTienda.id ? "Agregada" : "Comprar"}
            </Boton>
          )}
        </span>
      ),
    },
  ];

  return (
    <section className="mazo-lista">
      <h2>{titulo} <span className="cuenta-nota">{copias} {copias === 1 ? "copia" : "copias"}</span></h2>
      <Tabla descripcion={titulo} columnas={columnas} filas={cartas} claveFila={(c) => c.codigo} />
    </section>
  );
}
