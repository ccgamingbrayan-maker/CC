import { supabase } from './supabase.js';
import { traerTodo } from './traerTodo.js';
import { VACIO, revisarDatos } from './finanzas.js';

// Otro equipo guardó primero: hay que cargar lo nuevo antes de volver a guardar.
export class Conflicto extends Error {}

// La revisión 0 significa que todavía no hay nada guardado.
export async function cargarFinanzas() {
  const { data, error } = await supabase.from('finanzas').select('datos, revision').maybeSingle();
  if (error) throw new Error('No se pudieron cargar tus finanzas. Revisa tu conexión.');
  return data ? { datos: revisarDatos(data.datos), revision: data.revision } : { datos: VACIO, revision: 0 };
}

// Devuelve la revisión nueva. Solo guarda si nadie cambió los datos desde `revision`.
export async function guardarFinanzas(datos, revision) {
  const fila = { datos, revision: revision + 1 };
  const { data, error } =
    revision === 0
      ? await supabase.from('finanzas').insert(fila).select('revision')
      : await supabase
          .from('finanzas')
          .update({ ...fila, actualizado_en: new Date().toISOString() })
          .eq('revision', revision)
          .select('revision');
  if (error?.code === '23505' || (!error && data.length === 0)) throw new Conflicto();
  if (error) throw new Error('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
  return revision + 1;
}

// Cada consulta se pide completa: con datos a medias los totales saldrían mal.
const traer = (tabla, campos, orden, filtrar = (q) => q) =>
  traerTodo(() => filtrar(supabase.from(tabla).select(campos)), 'No se pudieron traer las ventas de la tienda. Los totales están incompletos.', orden);

// Pedidos, pagos y torneos ya registrados en la tienda, el costo de cada producto y lo que debe cada cliente.
export async function cargarTienda() {
  const [pedidos, abonos, cargos, torneos, inventario, premios, catalogo, saldos, jugadores] = await Promise.all([
    traer('pedidos', 'id, estado, total, items, costo_envio, creado_en'),
    traer('cuenta_movimientos', 'id, jugador_id, monto, metodo, descripcion, torneo_id, creado_en', 'id', (q) => q.eq('tipo', 'abono').eq('anulado', false)),
    traer('cuenta_movimientos', 'id, jugador_id, monto, torneo_id', 'id', (q) => q.eq('tipo', 'cargo_torneo').eq('anulado', false)),
    traer('torneos', 'id, nombre, fecha, productos_premios, stock_descontado_detalle'),
    traer('inventario', 'id, carta_id, accesorio_id, costo', 'id', (q) => q.gt('costo', 0)),
    traer('inventario_torneo', 'premio_id, inventario_id, unidades', 'premio_id'),
    traer('catalogo_premios', 'id, costo', 'id', (q) => q.not('costo', 'is', null)),
    traer('jugadores_saldo', 'jugador_id, saldo', 'jugador_id', (q) => q.gt('saldo', 0)),
    traer('jugadores', 'id, nombre'),
  ]);
  const costos = {};
  for (const x of inventario) {
    if (x.carta_id) costos[`carta-${x.carta_id}`] = Number(x.costo);
    else if (x.accesorio_id) costos[`accesorio-${x.accesorio_id}`] = Number(x.costo);
  }
  const deInventario = new Map(inventario.map((x) => [x.id, Number(x.costo)]));
  // Lo unido al inventario usa ese costo; lo demás, el que tiene el premio.
  const costosPremio = Object.fromEntries([
    ...catalogo.map((p) => [p.id, Number(p.costo)]),
    ...premios.filter((p) => deInventario.has(p.inventario_id)).map((p) => [p.premio_id, deInventario.get(p.inventario_id) / p.unidades]),
  ]);
  const nombres = new Map(jugadores.map((j) => [j.id, j.nombre]));
  const deudas = saldos
    .map((s) => ({ id: s.jugador_id, nombre: nombres.get(s.jugador_id) || 'Sin nombre', saldo: Number(s.saldo) }))
    .sort((a, b) => b.saldo - a.saldo);
  return { pedidos, abonos, cargos, torneos, costos, costosPremio, deudas, jugadores };
}
