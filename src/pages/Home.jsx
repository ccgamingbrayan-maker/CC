import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CarruselRelacionados from "../components/CarruselRelacionados.jsx";
import Boton from "../components/ui/Boton.jsx";
import { listarJuegos } from "../lib/catalogos.js";
import { imagenLiviana, listarRecomendadas, listarSacadas, precioMinimoPreventa } from "../lib/portada.js";
import "../estilos/portada.css";

export default function Home() {
  const [juegos, setJuegos] = useState([]);
  const [recomendadas, setRecomendadas] = useState([]);
  const [sacadas, setSacadas] = useState([]);
  const [desde, setDesde] = useState(null);

  useEffect(() => {
    listarJuegos().then(setJuegos);
    listarRecomendadas().then(setRecomendadas);
    listarSacadas().then(setSacadas);
    precioMinimoPreventa().then(setDesde);
  }, []);

  return (
    <div className="portada">
      <section className="portada-principal">
        <img src="/img/portada/one_piece.webp" alt="" fetchPriority="high" />
        <div>
          <p>One Piece Card Game</p>
          <h1>The Time of Battle</h1>
          <Boton como={Link} to="/catalogo/1">Compra ahora</Boton>
        </div>
      </section>

      <div className="portada-ancho">
        <div className="portada-avisos">
          <section className="portada-aviso">
            <img src="/img/portada/patron-logo.webp" alt="" />
            <h2>Preventas abiertas</h2>
            <p>{desde == null ? "Aparta los próximos lanzamientos" : `Desde $${Number(desde).toLocaleString("es-CO")}`}</p>
            <Link to="/catalogo/5">Ver preventas</Link>
          </section>
          <section className="portada-aviso portada-aviso-riftbound">
            <img src="/img/portada/banner2.webp" alt="" />
            <h2>Vendetta</h2>
            <p>Riftbound Card Game</p>
            <Link to="/catalogo/2">Compra ahora</Link>
          </section>
        </div>

        <CarruselRelacionados titulo="Cartas recomendadas para ti" items={recomendadas} />

        <section className="portada-juegos" id="catalogo">
          <h2>Juegos disponibles</h2>
          <ul>
            {juegos.map((j) => (
              <li key={j.id}>
                <Link to={`/catalogo/${j.id}`}>
                  {j.imagen && <img src={imagenLiviana(j.imagen)} alt="" loading="lazy" />}
                  <span>{j.nombre}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <CarruselRelacionados titulo="Cartas sacadas en productos de la tienda" items={sacadas} />
      </div>
    </div>
  );
}
