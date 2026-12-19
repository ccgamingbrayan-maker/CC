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

export async function descontarStock(item, cantidad) {
  const tabla = item.tipo === 'carta' ? 'cartas' : 'accesorios';
  const { data, error } = await supabase.from(tabla).select('stock').eq('id', item.id).single();
  check(error);
  const actual = Number(data?.stock || 0);
  if (actual < cantidad) throw new Error(`No hay stock suficiente de ${item.nombre} (quedan ${actual}).`);
  const res = await supabase.from(tabla).update({ stock: actual - cantidad }).eq('id', item.id);
  check(res.error);
}

export async function listarTorneosCobro() {
  const { data, error } = await supabase
    .from('torneos')
    .select('id, nombre, fecha, estado, costo_inscripcion, participantes')
    .order('fecha', { ascending: false });
  check(error);
  return data || [];
}

export async function cargosDeTorneo(torneoId) {
  const { data, error } = await supabase
    .from('cuenta_movimientos')
    .select('jugador_id, jugadores(bandai_id, nickname, nombre)')
    .eq('torneo_id', torneoId)
    .eq('tipo', 'cargo_torneo')
    .eq('anulado', false);
  check(error);
  return data || [];
}

async function asegurarJugador(p) {
  const bandai = String(p.bandaiId || '').trim();
  const nick = String(p.nickname || p.nombre || '').trim();
  if (bandai) {
    const { data } = await supabase.from('jugadores').select('*').eq('bandai_id', bandai).maybeSingle();
    if (data) return data;
  }
  if (nick) {
    const { data } = await supabase.from('jugadores').select('*').eq('nickname', nick).limit(1);
    if (data && data[0]) return data[0];
  }
  return crearJugador({
    nombre: p.nombre || nick,
    nickname: nick,
    bandai_id: bandai,
    email: p.email,
    telefono: p.telefono,
  });
}

export async function cobrarParticipante({ torneo, participante, pagaAhora, metodo, fechaPromesa }) {
  const costo = Number(torneo.costo_inscripcion || 0);
  if (!(costo > 0)) throw new Error('El torneo no tiene costo de inscripción.');
  const jugador = await asegurarJugador(participante);

  const { data: previos, error: errPrev } = await supabase
    .from('cuenta_movimientos')
    .select('id')
    .eq('jugador_id', jugador.id)
    .eq('torneo_id', torneo.id)
    .eq('tipo', 'cargo_torneo')
    .eq('anulado', false)
    .limit(1);
  check(errPrev);
  if (previos && previos.length > 0) throw new Error('Este jugador ya tiene el cargo de este torneo.');

  const insc = await supabase.from('torneo_inscripciones').upsert(
    {
      torneo_id: torneo.id,
      jugador_id: jugador.id,
      deck: participante.deck || null,
      puesto: participante.puesto ? String(participante.puesto) : null,
      puntos: Number(participante.puntos) || 0,
      wins: Number(participante.wins) || 0,
      omw: participante.omw || null,
      premio_ganado: participante.premioGanado || null,
      productos_premios: participante.productosPremios || [],
    },
    { onConflict: 'torneo_id,jugador_id' }
  );
  check(insc.error);

  const filas = [
    {
      jugador_id: jugador.id,
      tipo: 'cargo_torneo',
      monto: costo,
      descripcion: `Inscripción ${torneo.nombre}`,
      torneo_id: torneo.id,
      fecha_promesa: pagaAhora ? null : fechaPromesa || null,
    },
  ];
  if (pagaAhora) {
    filas.push({
      jugador_id: jugador.id,
      tipo: 'abono',
      monto: costo,
      metodo,
      descripcion: `Pago inscripción ${torneo.nombre}`,
      torneo_id: torneo.id,
    });
  }
  const res = await supabase.from('cuenta_movimientos').insert(filas);
  check(res.error);
  return jugador;
}
