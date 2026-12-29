import { supabase } from './supabase.js';
import { listarTorneos, registrarPagoTorneo } from './torneos.js';

function check(error) {
  if (!error) return;
  if (error.code === '23505') throw new Error('Ya existe un jugador con ese Bandai ID.');
  throw new Error(error.message || 'Error de base de datos');
}

function limpio(v) {
  const t = String(v ?? '').trim();
  return t === '' ? null : t;
}

export async function listarJugadoresConSaldo() {
  const [j, s] = await Promise.all([
    supabase.from('jugadores').select('*').order('nombre'),
    supabase.from('jugadores_saldo').select('*'),
  ]);
  check(j.error);
  check(s.error);
  const saldos = new Map((s.data || []).map((r) => [r.jugador_id, Number(r.saldo)]));
  return (j.data || []).map((x) => ({ ...x, saldo: saldos.get(x.id) || 0 }));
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

export async function buscarItemsInventario(texto) {
  const t = String(texto || '').trim();
  if (t.length < 2) return [];
  const patron = `%${t}%`;
  const [c, a] = await Promise.all([
    supabase.from('cartas').select('id, nombre, precio, stock').ilike('nombre', patron).limit(6),
    supabase.from('accesorios').select('id, nombre, precio, stock').ilike('nombre', patron).limit(6),
  ]);
  const cartas = (c.data || []).map((x) => ({ ...x, tipo: 'carta' }));
  const accesorios = (a.data || []).map((x) => ({ ...x, tipo: 'accesorio' }));
  return [...cartas, ...accesorios];
}

// Descuenta 1 del inventario y crea el cobro en una sola operación.
export async function venderItemACuenta({ jugadorId, item, monto, descripcion, fechaPromesa }) {
  const { error } = await supabase.rpc('vender_item_a_cuenta', {
    p_jugador: jugadorId,
    p_item_tipo: item.tipo,
    p_item_id: item.id,
    p_monto: monto,
    p_descripcion: descripcion,
    p_fecha_promesa: fechaPromesa || null,
  });
  check(error);
}

export async function listarTorneosCobro() {
  return (await listarTorneos()).reverse();
}

// Registra la inscripción de un jugador como pagada, o como deuda con fecha prometida.
export async function cobrarParticipante({ torneo, participante, pagaAhora, metodo, fechaPromesa }) {
  if (!(torneo.costoInscripcion > 0)) throw new Error('El torneo no tiene costo de inscripción.');
  await registrarPagoTorneo(
    torneo.id,
    participante.jugadorId,
    pagaAhora ? torneo.costoInscripcion : participante.montoPagado,
    { metodo, fechaPromesa: pagaAhora ? null : fechaPromesa || null }
  );
}
