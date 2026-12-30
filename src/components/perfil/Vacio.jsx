export default function Vacio({ Icono, titulo, children }) {
  return (
    <section className="cuenta-seccion cuenta-panel cuenta-vacia">
      <Icono size={40} aria-hidden="true" />
      <h1>{titulo}</h1>
      {children}
    </section>
  );
}
