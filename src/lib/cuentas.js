import { supabase } from './supabase.js';

function check(error) {
  if (!error) return;
  if (error.code === '23505') throw new Error('Ya existe un jugador con ese Bandai ID.');
  throw new Error(error.message || 'Error de base de datos');
}

function limpio(v) {
  const t = String(v ?? '').trim();
  return t === '' ? null : t;
}

export async function crearJugador(d) {
  const fila = {
    nombre: limpio(d.nombre),
    nickname: limpio(d.nickname),
    bandai_id: limpio(d.bandai_id),
    email: limpio(d.email)?.toLowerCase() ?? null,
    telefono: limpio(d.telefono),
  };
  if (!fila.nombre) throw new Error('El nombre es obligatorio.');
  if (fila.email) {
    const { data: perfil } = await supabase.from('profiles').select('id').eq('email', fila.email).maybeSingle();
    if (perfil?.id) fila.user_id = perfil.id;
  }
  let res = await supabase.from('jugadores').insert(fila).select().single();
  if (res.error && res.error.code === '23505' && fila.user_id) {
    delete fila.user_id;
    res = await supabase.from('jugadores').insert(fila).select().single();
  }
  check(res.error);
  return res.data;
}

export async function movimientosDe(jugadorId) {
  const { data, error } = await supabase
    .from('cuenta_movimientos')
    .select('*')
    .eq('jugador_id', jugadorId)
    .order('creado_en', { ascending: false });
  check(error);
  return data || [];
}

export async function registrarMovimiento(m) {
  const { data, error } = await supabase.from('cuenta_movimientos').insert(m).select().single();
  check(error);
  return data;
}

// Cubre primero lo más viejo. Lo que paga un torneo queda marcado en ese torneo.
export async function registrarPago({ jugadorId, monto, metodo, nota }) {
  const { error } = await supabase.rpc('registrar_pago_cliente', { p_jugador: jugadorId, p_monto: monto, p_metodo: metodo, p_descripcion: nota });
  check(error);
}

export async function anularMovimiento(id) {
  const { error } = await supabase.from('cuenta_movimientos').update({ anulado: true }).eq('id', id);
  check(error);
}

export async function prestamosDe(jugadorId) {
  const { data, error } = await supabase
    .from('prestamos')
    .select('*')
    .eq('jugador_id', jugadorId)
    .order('creado_en', { ascending: false });
  check(error);
  return data || [];
}

export async function crearPrestamo(p) {
  const { error } = await supabase.from('prestamos').insert(p);
  check(error);
}

export async function actualizarPrestamo(id, cambios) {
  const { error } = await supabase.from('prestamos').update(cambios).eq('id', id);
  check(error);
}

const sinComodines = (t) => t.replace(/[\\%_]/g, '\\$&');

// Productos de la tienda que tengan todas las palabras escritas, primero los que hay.
export async function buscarItemsInventario(texto) {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean);
  if (palabras.join('').length < 2) return [];
  const buscar = (tabla) =>
    palabras
      .reduce((q, p) => q.ilike('nombre', `%${sinComodines(p)}%`), supabase.from(tabla).select('id, nombre, precio, stock, imagen'))
      .order('stock', { ascending: false, nullsFirst: false })
      .limit(15);
  const [c, a] = await Promise.all([buscar('cartas'), buscar('accesorios')]);
  check(c.error);
  check(a.error);
  const conTipo = (filas, tipo) => filas.map((x) => ({ ...x, stock: Number(x.stock) || 0, tipo }));
  return [...conTipo(c.data, 'carta'), ...conTipo(a.data, 'accesorio')].sort((x, y) => (y.stock > 0) - (x.stock > 0));
}

// Cartas de la colección de quien tiene la sesión. stock: las que tiene menos las que ya prestó.
export async function listarMiColeccion(texto) {
  const { data: sesion } = await supabase.auth.getSession();
  const [c, p] = await Promise.all([
    supabase.from('coleccion_usuario').select('id, nombre, codigo, expansion, imagen, cantidad').eq('user_id', sesion.session?.user.id).order('nombre'),
    supabase.from('prestamos').select('item_id, cantidad').eq('item_tipo', 'coleccion').eq('estado', 'prestada'),
  ]);
  check(c.error);
  check(p.error);
  const prestadas = {};
  for (const x of p.data) prestadas[x.item_id] = (prestadas[x.item_id] || 0) + x.cantidad;
  const palabras = String(texto || '').toLowerCase().split(/\s+/).filter(Boolean);
  return c.data
    .filter((x) => palabras.every((t) => `${x.nombre} ${x.codigo} ${x.expansion}`.toLowerCase().includes(t)))
    .map((x) => ({ ...x, nombre: x.codigo && !x.nombre.includes(x.codigo) ? `${x.nombre} (${x.codigo})` : x.nombre, tipo: 'coleccion', stock: x.cantidad - (prestadas[x.id] || 0) }));
}

// Descuenta las unidades del inventario y crea el cobro en una sola operación.
export async function venderItemACuenta({ jugadorId, item, cantidad, monto, descripcion, fechaPromesa }) {
  const { error } = await supabase.rpc('vender_item_a_cuenta', {
    p_jugador: jugadorId,
    p_item_tipo: item.tipo,
    p_item_id: item.id,
    p_monto: monto,
    p_descripcion: descripcion,
    p_fecha_promesa: fechaPromesa || null,
    p_cantidad: cantidad,
  });
  check(error);
}
