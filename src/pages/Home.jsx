import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CarruselRelacionados from "../components/CarruselRelacionados.jsx";
import Boton from "../components/ui/Boton.jsx";
import { PREVENTAS } from "../lib/cartas.js";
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
        <img src="/img/portada/op18.webp" alt="" fetchPriority="high" />
        <div>
          <p>Preventa One Piece OP18{desde != null && `, desde $${Number(desde).toLocaleString("es-CO")}`}</p>
          <h1>The Dominance of God</h1>
          <Boton como={Link} to="/catalogo/5">Compra ahora</Boton>
        </div>
      </section>

      <div className="portada-ancho">
        <div className="portada-avisos">
          <section className="portada-aviso portada-aviso-caja">
            <img src="/img/productos/caja-eb05.webp" alt="" />
            <h2>Heroines Edition</h2>
            <p>One Piece EB05, caja sellada</p>
            <Link to="/catalogo/1?set=Heroines%20Edition%20Vol.%202">Ver la caja</Link>
          </section>
          <section className="portada-aviso portada-aviso-riftbound">
            <img src="/img/portada/legacy.webp" alt="" />
            <h2>Legacy</h2>
            <p>Riftbound, desde el 29 de enero</p>
            <Link to="/catalogo/2">Ver Riftbound</Link>
          </section>
        </div>

        <CarruselRelacionados titulo="Cartas recomendadas para ti" items={recomendadas} />

        <section className="portada-juegos" id="catalogo">
          <h2>Juegos disponibles</h2>
          <ul>
            {juegos.map((j) => (
              <li key={j.id}>
                <Link to={`/catalogo/${j.id}`}>
                  {j.imagen && (
                    <picture>
                      {j.id === PREVENTAS && <source media="(max-width: 700px)" srcSet="/img/portada/preventas-celular.webp" />}
                      <img src={imagenLiviana(j.imagen)} alt="" loading="lazy" />
                    </picture>
                  )}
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
