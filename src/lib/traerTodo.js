const PAGINA = 1000;

// Supabase entrega máximo 1.000 filas por consulta: se piden por páginas, siempre en el mismo orden.
export async function traerTodo(consulta, mensaje, orden = 'id') {
  const filas = [];
  for (;;) {
    const { data, error } = await consulta().order(orden).range(filas.length, filas.length + PAGINA - 1);
    if (error) throw new Error(mensaje);
    filas.push(...data);
    if (data.length < PAGINA) return filas;
  }
}
