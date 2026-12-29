import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import Acceso from "../components/Acceso.jsx";
import Boton from "../components/ui/Boton.jsx";

export default function NotFound() {
  return (
    <Acceso Icono={Compass} titulo="No encontramos esta página" texto="La dirección no existe o cambió de lugar. Busca tu carta arriba o vuelve a la tienda.">
      <Boton como={Link} ancho to="/">Ir a la tienda</Boton>
      <Boton variante="secundario" ancho onClick={() => window.history.back()}>Regresar</Boton>
    </Acceso>
  );
}
