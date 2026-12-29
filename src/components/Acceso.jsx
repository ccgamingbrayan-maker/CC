import "../estilos/acceso.css";

// Panel centrado de las pantallas de cuenta y de los avisos de página completa.
// tono: ok | mal (color del icono)
export default function Acceso({ titulo, texto, Icono, tono, children }) {
  return (
    <div className="acceso">
      <section className={Icono ? "acceso-centrado" : undefined}>
        {Icono && <Icono size={40} aria-hidden="true" className={tono && `acceso-${tono}`} />}
        <h1>{titulo}</h1>
        {texto && <p className="acceso-texto">{texto}</p>}
        {children}
      </section>
    </div>
  );
}
