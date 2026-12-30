// Elegir una opción entre pocas. opciones: [{ id, texto, nombre? }]
export default function Segmento({ etiqueta, opciones, activa, onCambiar }) {
  return (
    <div className="ui-segmento" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o.id} type="button" aria-label={o.nombre} title={o.nombre} aria-pressed={o.id === activa} onClick={() => o.id !== activa && onCambiar(o.id)}>
          {o.texto}
        </button>
      ))}
    </div>
  );
}
