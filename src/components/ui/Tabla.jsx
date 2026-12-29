// columnas: [{ id, titulo, numero, celda: (fila) => contenido }]
export default function Tabla({ columnas, filas, claveFila = (fila) => fila.id, descripcion }) {
  return (
    <table className="ui-tabla" aria-label={descripcion}>
      <thead>
        <tr>
          {columnas.map((c) => (
            <th key={c.id} scope="col" className={c.numero ? "numero" : undefined}>{c.titulo}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((fila) => (
          <tr key={claveFila(fila)}>
            {columnas.map((c) => (
              <td key={c.id} data-etiqueta={c.titulo} className={c.numero ? "numero" : undefined}>
                {c.celda ? c.celda(fila) : fila[c.id]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
