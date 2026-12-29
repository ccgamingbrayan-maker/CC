import React from "react";
import { AlertTriangle } from "lucide-react";
import Acceso from "./Acceso.jsx";
import Boton from "./ui/Boton.jsx";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary detectó un error:", error, errorInfo);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const detalle = this.state.error?.message;
    return (
      <Acceso Icono={AlertTriangle} tono="mal" titulo="Esta página no cargó bien" texto="Recárgala para intentarlo de nuevo o vuelve al inicio.">
        {detalle && <p className="acceso-detalle">Detalle: {detalle}</p>}
        <Boton ancho onClick={() => window.location.reload()}>Recargar página</Boton>
        <Boton variante="secundario" ancho onClick={() => { window.location.href = "/"; }}>Ir al inicio</Boton>
      </Acceso>
    );
  }
}
