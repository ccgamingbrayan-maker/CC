import { supabase } from './supabase.js';
import { formatearPicks, numeroPuesto, repartirPicksDivisibles, winsDe } from './distribucionPremios.js';

export { numeroPuesto };

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------
export const LUGAR_DEFECTO = 'Sede Capsule Corp Gaming - Cali (Cra 34 # 4-50)';
export const VALOR_COIN_COP = 2000;
export const PRECIO_SOBRE_DEFECTO = 22000;
export const COSTO_INSCRIPCION_DEFECTO = 26000;
export const JUEGOS_TORNEO = ['One Piece TCG', 'Riftbound TCG'];
export const ESTADOS_TORNEO = ['proximo', 'en_curso', 'finalizado', 'cancelado'];
// El Prize Wall ahora vive en la base de datos; esta lista queda vacia para el estado inicial de la pantalla.
export const PRIZE_WALL_ITEMS_INICIALES = [];

const KITS_MENSUALES = [
  {
    id: 'premio-winner-kit',
    nombre: 'Sobre Winner Oficial Bandai (Kits Mensuales)',
    juego: 'One Piece TCG',
    categoria: 'Kits de Torneo',
    stock: 7,
    valorCop: 0,
    notas: '7 kits al mes = 7 sobres Winner (1 por torneo para el 1er lugar)',
  },
  {
    id: 'premio-tournament-pack',
    nombre: 'Tournament Pack Participante (Kits Mensuales)',
    juego: 'One Piece TCG',
    categoria: 'Sobres de Torneo',
    stock: 56,
    valorCop: 0,
    notas: '7 kits al mes * 8 sobres = 56 sobres de participante',
  },
];

// Ultimo catalogo cargado; lo usa obtenerResumenStockTorneo, que es sincrona.
let catalogoCache = [];

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
function check(error) {
  if (error) throw new Error(error.message || 'Error de base de datos');
}

const limpio = (v) => {
  const t = String(v ?? '').trim();
  return t === '' ? null : t;
};
const entero = (v) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : 0;
};
const numero = (v, defecto = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : defecto;
};
const nuevoId = (prefijo) => `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const escaparLike = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c);

// Colombia no tiene horario de verano (siempre UTC-5).
function fechaParaGuardar(valor) {
  if (!valor) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) return `${valor}:00-05:00`;
  return valor;
}

function fechaParaInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 16);
}

// ---------------------------------------------------------------------------
// Lectura de torneos (inscripciones + pagos de la cuenta corriente)
// ---------------------------------------------------------------------------
const SELECT_TORNEO =
  '*, torneo_inscripciones(*, jugadores(id, nombre, nickname, bandai_id, email, telefono, foto_url, user_id))';

function mapInscripcion(i, movs, costo) {
  const j = i.jugadores || {};
  const pagado = movs
    .filter((m) => m.jugador_id === i.jugador_id && m.tipo === 'abono')
    .reduce((s, m) => s + Number(m.monto), 0);
  let estadoPago = 'debe';
  if (pagado > 0) estadoPago = 'abono';
  if (pagado >= costo) estadoPago = 'pagado';
  const wins = i.wins || 0;
  return {
    id: i.id,
    jugadorId: i.jugador_id,
    userId: j.user_id || null,
    nombre: j.nombre || j.nickname || 'Jugador',
    nickname: j.nickname || '',
    bandaiId: j.bandai_id || '',
    email: j.email || '',
    telefono: j.telefono || '',
    fotoUrl: j.foto_url || null,
    deck: i.deck || '',
    puesto: i.puesto || '',
    puntos: i.puntos || 0,
    wins,
    ccCoins: wins,
    omw: i.omw || '',
    premioGanado: i.premio_ganado || '',
    productosPremios: Array.isArray(i.productos_premios) ? i.productos_premios : [],
    notas: i.notas || '',
    montoPagado: pagado,
    estadoPago,
  };
}

function mapTorneo(row, movs) {
  const costo = numero(row.costo_inscripcion);
  const participantes = (row.torneo_inscripciones || [])
    .map((i) => mapInscripcion(i, movs, costo))
    .sort((a, b) => (numeroPuesto(a.puesto) ?? 999) - (numeroPuesto(b.puesto) ?? 999));
  const ganador = row.ganador_rifa ? participantes.find((p) => p.jugadorId === row.ganador_rifa) : null;
  return {
    id: row.id,
    nombre: row.nombre,
    juego: row.juego,
    juegoId: row.juego_id,
    formato: row.formato || '',
    fecha: fechaParaInput(row.fecha),
    lugar: row.lugar || '',
    costoInscripcion: costo,
    cupoMaximo: numero(row.cupo_maximo, 16),
    premios: row.premios || '',
    pozoPremios: numero(row.pozo_premios),
    esquemaPremios: row.esquema_premios || 'top4_standard',
    gastosEvento: numero(row.gastos_evento),
    estado: row.estado,
    notas: row.notas || '',
    productosPremios: Array.isArray(row.productos_premios) ? row.productos_premios : [],
    productoBasePremioId: row.producto_base_premio_id || null,
    stockPremiosDescontado: !!row.stock_premios_descontado,
    fechaUltimoDescuentoStock: row.fecha_descuento_stock || null,
    ganadorRifa: ganador
      ? { id: ganador.id, nombre: ganador.nombre, nickname: ganador.nickname || ganador.nombre, puesto: ganador.puesto }
      : null,
    participantes,
  };
}

async function cargarMovimientos(ids) {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from('cuenta_movimientos')
    .select('jugador_id, torneo_id, tipo, monto')
    .in('torneo_id', ids)
    .in('tipo', ['cargo_torneo', 'abono'])
    .eq('anulado', false);
  check(error);
  return data || [];
}

export async function listarTorneos() {
  const { data, error } = await supabase.from('torneos').select(SELECT_TORNEO).order('fecha', { ascending: true });
  check(error);
  const movs = await cargarMovimientos((data || []).map((t) => t.id));
  return (data || []).map((t) => mapTorneo(t, movs.filter((m) => m.torneo_id === t.id)));
}

async function cargarTorneo(id) {
  const { data, error } = await supabase.from('torneos').select(SELECT_TORNEO).eq('id', id).maybeSingle();
  check(error);
  if (!data) return null;
  const movs = await cargarMovimientos([id]);
  return mapTorneo(data, movs);
}

// ---------------------------------------------------------------------------
// Jugadores, inscripciones y pagos
// ---------------------------------------------------------------------------
async function asegurarJugador({ nombre, nickname, bandaiId, email, telefono }) {
  const bandai = limpio(bandaiId);
  const nick = limpio(nickname || nombre);

  if (bandai) {
    const { data, error } = await supabase.from('jugadores').select('*').eq('bandai_id', bandai).maybeSingle();
    check(error);
    if (data) return data;
  }
  if (nick) {
    const { data, error } = await supabase.from('jugadores').select('*').ilike('nickname', escaparLike(nick)).limit(1);
    check(error);
    if (data && data[0]) return data[0];
  }
  if (!nick && !limpio(nombre)) throw new Error('El jugador necesita al menos un nombre o nickname.');

  const fila = {
    nombre: limpio(nombre) || nick,
    nickname: nick,
    bandai_id: bandai,
    email: limpio(email)?.toLowerCase() ?? null,
    telefono: limpio(telefono),
  };
  if (fila.email) {
    const { data: perfil } = await supabase.from('profiles').select('id').eq('email', fila.email).maybeSingle();
    if (perfil?.id) fila.user_id = perfil.id;
  }
  const { data, error } = await supabase.from('jugadores').insert(fila).select().single();
  check(error);
  return data;
}

async function upsertInscripcion(torneoId, jugadorId, p) {
  const fila = {
    torneo_id: torneoId,
    jugador_id: jugadorId,
    deck: limpio(p.deck),
    puesto: limpio(p.puesto),
    puntos: entero(p.puntos),
    wins: winsDe(p),
    omw: limpio(p.omw),
    premio_ganado: limpio(p.premioGanado),
    notas: limpio(p.notas),
  };
  if (Array.isArray(p.productosPremios)) fila.productos_premios = p.productosPremios;
  const { error } = await supabase.from('torneo_inscripciones').upsert(fila, { onConflict: 'torneo_id,jugador_id' });
  check(error);
}

// Deja el total abonado del jugador en este torneo igual a "objetivo" (cargo + abonos en cuenta_movimientos).
async function sincronizarPago(torneo, jugadorId, objetivo) {
  const costo = numero(torneo.costoInscripcion);
  const { data: movs, error } = await supabase
    .from('cuenta_movimientos')
    .select('id, tipo, monto')
    .eq('jugador_id', jugadorId)
    .eq('torneo_id', torneo.id)
    .eq('anulado', false)
    .in('tipo', ['cargo_torneo', 'abono']);
  check(error);

  const filas = [];
  if (costo > 0 && !(movs || []).some((m) => m.tipo === 'cargo_torneo')) {
    filas.push({
      jugador_id: jugadorId,
      tipo: 'cargo_torneo',
      monto: costo,
      descripcion: `Inscripción ${torneo.nombre}`,
      torneo_id: torneo.id,
    });
  }

  const abonos = (movs || []).filter((m) => m.tipo === 'abono');
  const actual = abonos.reduce((s, m) => s + Number(m.monto), 0);
  const meta = Math.max(0, numero(objetivo));

  if (meta < actual) {
    const r = await supabase
      .from('cuenta_movimientos')
      .update({ anulado: true })
      .in('id', abonos.map((a) => a.id));
    check(r.error);
    if (meta > 0) {
      filas.push({ jugador_id: jugadorId, tipo: 'abono', monto: meta, metodo: 'otro', descripcion: `Pago inscripción ${torneo.nombre}`, torneo_id: torneo.id });
    }
  } else if (meta > actual) {
    filas.push({ jugador_id: jugadorId, tipo: 'abono', monto: meta - actual, metodo: 'otro', descripcion: `Pago inscripción ${torneo.nombre}`, torneo_id: torneo.id });
  }

  if (filas.length > 0) {
    const r = await supabase.from('cuenta_movimientos').insert(filas);
    check(r.error);
  }
}

async function guardarInscripcionCompleta(torneo, p) {
  const jugadorId = p.jugadorId || (await asegurarJugador(p)).id;
  await upsertInscripcion(torneo.id, jugadorId, p);
  if (p.montoPagado !== undefined && p.montoPagado !== null && p.montoPagado !== '') {
    await sincronizarPago(torneo, jugadorId, p.montoPagado);
  }
  return jugadorId;
}

async function datosBasicosTorneo(id) {
  const { data, error } = await supabase.from('torneos').select('id, nombre, costo_inscripcion').eq('id', id).maybeSingle();
  check(error);
  if (!data) throw new Error('Torneo no encontrado.');
  return { id: data.id, nombre: data.nombre, costoInscripcion: numero(data.costo_inscripcion) };
}

// ---------------------------------------------------------------------------
// Torneos: crear, editar, eliminar
// ---------------------------------------------------------------------------
// Los participantes que llegan SIN jugadorId (por ejemplo desde el importador de Bandai) se registran.
// Los que ya tienen jugadorId se ignoran: se editan con guardarParticipante.
export async function guardarTorneo(registro) {
  const nombre = String(registro.nombre || '').trim();
  if (!nombre) throw new Error('El nombre del torneo es obligatorio.');
  const fecha = fechaParaGuardar(registro.fecha);
  if (!fecha) throw new Error('La fecha del torneo es obligatoria.');
  if (!JUEGOS_TORNEO.includes(registro.juego)) throw new Error('Elige un juego válido.');

  const id = registro.id || nuevoId('torneo');
  const fila = {
    id,
    nombre,
    juego: registro.juego,
    juego_id: registro.juego === 'Riftbound TCG' ? 2 : 1,
    formato: limpio(registro.formato) || 'Estándar Suizo',
    fecha,
    lugar: limpio(registro.lugar) || LUGAR_DEFECTO,
    costo_inscripcion: numero(registro.costoInscripcion),
    cupo_maximo: entero(registro.cupoMaximo) || 16,
    premios: limpio(registro.premios),
    gastos_evento: numero(registro.gastosEvento),
    estado: ESTADOS_TORNEO.includes(registro.estado) ? registro.estado : 'proximo',
    notas: limpio(registro.notas),
    actualizado_en: new Date().toISOString(),
  };
  if (registro.pozoPremios !== undefined) fila.pozo_premios = numero(registro.pozoPremios);
  if (registro.esquemaPremios) fila.esquema_premios = registro.esquemaPremios;
  if (Array.isArray(registro.productosPremios)) fila.productos_premios = registro.productosPremios;
  if (registro.productoBasePremioId !== undefined) fila.producto_base_premio_id = registro.productoBasePremioId || null;

  const { error } = await supabase.from('torneos').upsert(fila);
  check(error);

  const nuevos = (registro.participantes || []).filter((p) => !p.jugadorId);
  if (nuevos.length > 0) {
    const torneo = { id, nombre, costoInscripcion: fila.costo_inscripcion };
    for (const p of nuevos) await guardarInscripcionCompleta(torneo, p);
  }
  return cargarTorneo(id);
}

export async function eliminarTorneo(id) {
  const { error } = await supabase.rpc('eliminar_torneo_completo', { p_torneo: id });
  check(error);
  return true;
}

export async function guardarParticipante(torneoId, participante) {
  const torneo = await datosBasicosTorneo(torneoId);
  await guardarInscripcionCompleta(torneo, participante);
  return cargarTorneo(torneoId);
}

export async function eliminarParticipante(torneoId, participanteId) {
  const { error } = await supabase.from('torneo_inscripciones').delete().eq('id', participanteId);
  check(error);
  return cargarTorneo(torneoId);
}

// ---------------------------------------------------------------------------
// Catalogo de premios (inventario)
// ---------------------------------------------------------------------------
const mapCatalogo = (r) => ({
  id: r.id,
  nombre: r.nombre,
  juego: r.juego || 'One Piece TCG',
  categoria: r.categoria || 'Sobres',
  imagen: r.imagen || '',
  stock: r.stock || 0,
  valorCop: numero(r.valor_cop),
  notas: r.notas || '',
  divisible: r.divisible === true,
  partes: r.partes == null ? null : Number(r.partes),
});

const aFilaCatalogo = (p) => {
  const divisible = p.divisible === true;
  const partes = divisible ? Number(p.partes) : null;
  if (divisible && (!Number.isInteger(partes) || partes < 2)) {
    throw new Error('Un producto divisible debe tener al menos 2 partes enteras.');
  }

  return {
    id: p.id || nuevoId('premio'),
    nombre: String(p.nombre || '').trim(),
    juego: p.juego || 'One Piece TCG',
    categoria: p.categoria || 'Sobres',
    imagen: limpio(p.imagen),
    stock: Math.max(0, entero(p.stock)),
    valor_cop: numero(p.valorCop),
    notas: limpio(p.notas),
    divisible,
    partes,
    actualizado_en: new Date().toISOString(),
  };
};

export async function listarCatalogoPremios() {
  const { data, error } = await supabase.from('catalogo_premios').select('*').order('creado_en', { ascending: false });
  check(error);
  catalogoCache = (data || []).map(mapCatalogo);
  return catalogoCache;
}

export async function guardarProductoCatalogo(producto) {
  const fila = aFilaCatalogo(producto);
  if (!fila.nombre) throw new Error('El nombre del producto es obligatorio.');
  const { error } = await supabase.from('catalogo_premios').upsert(fila);
  check(error);
  return mapCatalogo(fila);
}

export async function eliminarProductoCatalogo(id) {
  const { error } = await supabase.from('catalogo_premios').delete().eq('id', id);
  check(error);
  return listarCatalogoPremios();
}

export async function ajustarStockCatalogo(id, delta) {
  const { data, error } = await supabase.from('catalogo_premios').select('*').eq('id', id).maybeSingle();
  check(error);
  if (!data) return null;
  const stock = Math.max(0, (data.stock || 0) + delta);
  const r = await supabase.from('catalogo_premios').update({ stock, actualizado_en: new Date().toISOString() }).eq('id', id);
  check(r.error);
  return { ...mapCatalogo(data), stock };
}

export async function cargarKitsMensualesBandai() {
  for (const kit of KITS_MENSUALES) {
    const { data, error } = await supabase.from('catalogo_premios').select('id').eq('id', kit.id).maybeSingle();
    check(error);
    if (data) {
      const r = await supabase.from('catalogo_premios').update({ stock: kit.stock, actualizado_en: new Date().toISOString() }).eq('id', kit.id);
      check(r.error);
    } else {
      const r = await supabase.from('catalogo_premios').insert(aFilaCatalogo(kit));
      check(r.error);
    }
  }
  return listarCatalogoPremios();
}

// ---------------------------------------------------------------------------
// Stock de premios (funcion de la base: una sola vez por torneo)
// ---------------------------------------------------------------------------
async function llamarAjusteStock(torneoId, revertir) {
  const { error } = await supabase.rpc('ajustar_stock_premios_torneo', { p_torneo: torneoId, p_revertir: revertir });
  check(error);
}

function diferenciasStock(antes, despues) {
  const salida = [];
  for (const d of despues) {
    const a = antes.find((x) => x.id === d.id);
    if (a && a.stock !== d.stock) salida.push({ id: d.id, nombre: d.nombre, antes: a.stock, despues: d.stock });
  }
  return salida;
}

async function descontarInterno(torneoId) {
  const antes = await listarCatalogoPremios();
  await llamarAjusteStock(torneoId, false);
  const despues = await listarCatalogoPremios();
  return diferenciasStock(antes, despues).map((d) => ({
    id: d.id,
    nombre: d.nombre,
    descontado: d.antes - d.despues,
    stockRestante: d.despues,
  }));
}

export async function descontarStockCatalogoPorTorneo(torneoId) {
  try {
    const itemsDescontados = await descontarInterno(torneoId);
    return { torneo: await cargarTorneo(torneoId), itemsDescontados, catalogo: catalogoCache };
  } catch (e) {
    return { error: e.message };
  }
}

export async function revertirDescuentoStockCatalogoPorTorneo(torneoId) {
  try {
    const antes = await listarCatalogoPremios();
    await llamarAjusteStock(torneoId, true);
    const despues = await listarCatalogoPremios();
    const itemsRestaurados = diferenciasStock(antes, despues).map((d) => ({
      id: d.id,
      nombre: d.nombre,
      restaurado: d.despues - d.antes,
      nuevoStock: d.despues,
    }));
    return { torneo: await cargarTorneo(torneoId), itemsRestaurados, catalogo: despues };
  } catch (e) {
    return { error: e.message };
  }
}

export function obtenerResumenStockTorneo(torneo) {
  if (!torneo) return null;
  const participantes = torneo.participantes || [];
  const catalogo = catalogoCache;

  const prodWinner = catalogo.find((p) => p.categoria === 'Kits de Torneo' || p.nombre.toLowerCase().includes('winner'));
  const prodPack = catalogo.find((p) => p.categoria === 'Sobres de Torneo' || p.nombre.toLowerCase().includes('tournament pack'));
  const baseId = torneo.productoBasePremioId;
  const prodSobres =
    (baseId ? catalogo.find((p) => p.id === baseId) : null) ||
    catalogo.find((p) => p.categoria === 'Sobres' && p.juego === (torneo.juego || 'One Piece TCG')) ||
    catalogo.find((p) => p.categoria === 'Sobres');

  const precioSobre = prodSobres?.valorCop || PRECIO_SOBRE_DEFECTO;
  const calculo = calcularPremiacionOficialOnePiece(participantes.length, participantes, precioSobre);
  const requeridos = [];

  if (prodSobres) {
    requeridos.push({
      id: prodSobres.id,
      nombre: prodSobres.nombre,
      categoria: prodSobres.categoria,
      imagen: prodSobres.imagen,
      requerido: calculo.totalSobresTienda,
      stockActual: prodSobres.stock || 0,
      suficiente: (prodSobres.stock || 0) >= calculo.totalSobresTienda,
      detalle: `${calculo.sobresTop} para el Top + ${calculo.sobresRifa} para la Rifa`,
    });
  }
  if (prodWinner) {
    requeridos.push({
      id: prodWinner.id,
      nombre: prodWinner.nombre,
      categoria: prodWinner.categoria,
      imagen: prodWinner.imagen,
      requerido: 1,
      stockActual: prodWinner.stock || 0,
      suficiente: (prodWinner.stock || 0) >= 1,
      detalle: '1 sobre para el 1er Lugar (Campeón)',
    });
  }
  if (prodPack) {
    const req = participantes.length;
    requeridos.push({
      id: prodPack.id,
      nombre: prodPack.nombre,
      categoria: prodPack.categoria,
      imagen: prodPack.imagen,
      requerido: req,
      stockActual: prodPack.stock || 0,
      suficiente: (prodPack.stock || 0) >= req,
      detalle: `${req} sobres (1 por cada jugador inscrito)`,
    });
  }

  return {
    requeridos,
    todoSuficiente: requeridos.every((r) => r.suficiente),
    calculo,
    stockDescontado: !!torneo.stockPremiosDescontado,
    fechaDescuento: torneo.fechaUltimoDescuentoStock,
    prodSobres,
    prodWinner,
    prodPack,
  };
}

// ---------------------------------------------------------------------------
// Productos de premiacion del torneo y asignacion por puesto
// ---------------------------------------------------------------------------
function conExtras(torneo, itemsDescontados = []) {
  // La pantalla usa tanto res.torneo como el objeto completo; devolvemos ambos.
  return { ...torneo, torneo, itemsDescontados };
}

export async function guardarProductosPremiosTorneo(torneoId, productos) {
  const { error } = await supabase
    .from('torneos')
    .update({ productos_premios: productos, actualizado_en: new Date().toISOString() })
    .eq('id', torneoId);
  check(error);
  return cargarTorneo(torneoId);
}

export async function asignarProductosPremiosTorneo(torneoId, { descontarStock = false } = {}) {
  const torneo = await cargarTorneo(torneoId);
  if (!torneo) return null;
  const productos = torneo.productosPremios || [];
  if (productos.length === 0 || torneo.participantes.length === 0) return conExtras(torneo, []);

  const catalogo = await listarCatalogoPremios();
  const catalogoPorId = new Map(catalogo.map((producto) => [producto.id, producto]));

  const picksPorProducto = new Map();
  for (const producto of productos) {
    const catalogoProducto = catalogoPorId.get(producto.catalogoId || producto.id);
    if (!catalogoProducto?.divisible) continue;

    if (!Number.isInteger(catalogoProducto.partes) || catalogoProducto.partes < 2) {
      throw new Error(`El producto divisible "${catalogoProducto.nombre}" debe tener al menos 2 partes.`);
    }
    picksPorProducto.set(producto, repartirPicksDivisibles(torneo.participantes, catalogoProducto.partes));
  }

  for (const p of torneo.participantes) {
    const numPuesto = numeroPuesto(p.puesto);
    const ganados = productos.flatMap((prod) => {
      const catalogoProducto = catalogoPorId.get(prod.catalogoId || prod.id);
      if (catalogoProducto?.divisible) {
        const picks = picksPorProducto.get(prod)?.get(p.id) || [];
        if (picks.length === 0) return [];

        const picksLabel = formatearPicks(picks);
        return [{
          ...prod,
          nombre: `${prod.nombre} (picks ${picksLabel})`,
          cantidad: picks.length,
          picks,
          divisible: true,
          partes: catalogoProducto.partes,
        }];
      }

      const puestoProd = String(prod.puesto || '').toLowerCase().trim();
      if (puestoProd === 'todos' || puestoProd === 'participacion' || puestoProd === 'participante') return [prod];
      if (numPuesto && String(numPuesto) === puestoProd) return [prod];
      if (puestoProd === 'top4' && numPuesto >= 1 && numPuesto <= 4) return [prod];
      if (puestoProd === 'top8' && numPuesto >= 1 && numPuesto <= 8) return [prod];
      return [];
    });
    if (ganados.length > 0) {
      const resumen = ganados.map((pr) => `${pr.cantidad > 1 ? pr.cantidad + 'x ' : ''}${pr.nombre}`).join(' + ');
      const r = await supabase
        .from('torneo_inscripciones')
        .update({ premio_ganado: resumen, productos_premios: ganados })
        .eq('id', p.id);
      check(r.error);
    }
  }

  let items = [];
  if (descontarStock && !torneo.stockPremiosDescontado) items = await descontarInterno(torneoId);
  return conExtras(await cargarTorneo(torneoId), items);
}

// ---------------------------------------------------------------------------
// Reglas oficiales de premiacion One Piece (Capsule Corp Gaming)
// ---------------------------------------------------------------------------
// - El 100% de la inscripcion se devuelve en premios.
// - Cada victoria = 1 CC Coin = $2.000 COP para el Prize Wall.
// - Lo que queda del pozo se convierte en sobres de tienda.
// - Rifa: 1 sobre para los que no quedaron en el Top premiado (con 4 jugadores o mas).
// - Con mas de 12 jugadores la premiacion en sobres se extiende al Top 5 (13-15) o Top 6 (16+).
// - Todos reciben 1 Tournament Pack; el 1° recibe ademas el sobre Winner.
export function calcularPremiacionOficialOnePiece(numJugadores, participantes = [], precioSobre = PRECIO_SOBRE_DEFECTO, costoInscripcionUnitario = COSTO_INSCRIPCION_DEFECTO) {
  const n = Math.max(0, parseInt(numJugadores, 10) || 0);
  const valorPorWinCcCoin = VALOR_COIN_COP;
  if (n === 0) {
    return {
      numJugadores: 0,
      costoInscripcionUnitario,
      valorPorWinCcCoin,
      totalInscripcionCOP: 0,
      totalWins: 0,
      montoCcCoinsCOP: 0,
      poolRestanteCOP: 0,
      precioSobre,
      totalSobresTienda: 0,
      sobresRifa: 0,
      sobresTop: 0,
      puestosPremiados: 4,
      esTopExtendido: false,
      sobresPorPuesto: {},
      retornoPremiosTotalCOP: 0,
      porcentajeRetorno: 100,
    };
  }

  const totalInscripcionCOP = n * costoInscripcionUnitario;
  let totalWins;
  if (Array.isArray(participantes) && participantes.length > 0) {
    totalWins = participantes.reduce((acc, p) => acc + winsDe(p), 0);
  } else {
    totalWins = Math.round(n * 2);
  }

  const montoCcCoinsCOP = totalWins * valorPorWinCcCoin;
  const poolRestanteCOP = Math.max(0, totalInscripcionCOP - montoCcCoinsCOP);
  const totalSobresTienda = Math.floor(poolRestanteCOP / precioSobre);
  const sobresRifa = n >= 4 && totalSobresTienda >= 1 ? 1 : 0;
  const sobresTop = Math.max(0, totalSobresTienda - sobresRifa);

  const esTopExtendido = n > 12;
  const puestosPremiados = esTopExtendido ? (n >= 16 ? 6 : 5) : Math.min(4, n);
  const sobresPorPuesto = {};

  if (puestosPremiados <= 4) {
    if (sobresTop <= 4) {
      sobresPorPuesto[1] = Math.max(1, sobresTop - 1);
      sobresPorPuesto[2] = sobresTop >= 2 ? 1 : 0;
      sobresPorPuesto[3] = 0;
      sobresPorPuesto[4] = 0;
    } else {
      sobresPorPuesto[1] = Math.max(1, Math.round(sobresTop * 0.45));
      sobresPorPuesto[2] = Math.max(1, Math.round(sobresTop * 0.28));
      sobresPorPuesto[3] = Math.max(1, Math.round(sobresTop * 0.18));
      sobresPorPuesto[4] = Math.max(1, sobresTop - (sobresPorPuesto[1] + sobresPorPuesto[2] + sobresPorPuesto[3]));
    }
  } else if (puestosPremiados === 5) {
    sobresPorPuesto[1] = Math.max(1, Math.round(sobresTop * 0.4));
    sobresPorPuesto[2] = Math.max(1, Math.round(sobresTop * 0.25));
    sobresPorPuesto[3] = Math.max(1, Math.round(sobresTop * 0.16));
    sobresPorPuesto[4] = Math.max(1, Math.round(sobresTop * 0.12));
    sobresPorPuesto[5] = Math.max(1, sobresTop - (sobresPorPuesto[1] + sobresPorPuesto[2] + sobresPorPuesto[3] + sobresPorPuesto[4]));
  } else {
    sobresPorPuesto[1] = Math.max(1, Math.round(sobresTop * 0.38));
    sobresPorPuesto[2] = Math.max(1, Math.round(sobresTop * 0.22));
    sobresPorPuesto[3] = Math.max(1, Math.round(sobresTop * 0.15));
    sobresPorPuesto[4] = Math.max(1, Math.round(sobresTop * 0.12));
    sobresPorPuesto[5] = 1;
    sobresPorPuesto[6] = Math.max(1, sobresTop - (sobresPorPuesto[1] + sobresPorPuesto[2] + sobresPorPuesto[3] + sobresPorPuesto[4] + sobresPorPuesto[5]));
  }

  let suma = Object.values(sobresPorPuesto).reduce((a, b) => a + b, 0);
  while (suma > sobresTop && sobresPorPuesto[1] > 1) {
    sobresPorPuesto[1] -= 1;
    suma -= 1;
  }
  while (suma < sobresTop) {
    sobresPorPuesto[1] += 1;
    suma += 1;
  }

  const retornoPremiosTotalCOP = montoCcCoinsCOP + totalSobresTienda * precioSobre;
  const porcentajeRetorno = totalInscripcionCOP > 0 ? Math.round((retornoPremiosTotalCOP / totalInscripcionCOP) * 100) : 100;

  return {
    numJugadores: n,
    costoInscripcionUnitario,
    valorPorWinCcCoin,
    totalInscripcionCOP,
    totalWins,
    montoCcCoinsCOP,
    poolRestanteCOP,
    precioSobre,
    totalSobresTienda,
    sobresRifa,
    sobresTop,
    puestosPremiados,
    esTopExtendido,
    sobresPorPuesto,
    retornoPremiosTotalCOP,
    porcentajeRetorno,
  };
}

export async function aplicarPremiacionOficialTorneo(torneoId, { descontarStock = false, productoBaseId = null } = {}) {
  const torneo = await cargarTorneo(torneoId);
  if (!torneo) return null;
  if (torneo.stockPremiosDescontado) {
    // La pantalla no maneja errores en este flujo, asi que se avisa directamente.
    if (typeof window !== 'undefined') window.alert('Primero revierte el descuento de stock de este torneo para poder recalcular los premios.');
    return null;
  }

  const participantes = torneo.participantes;
  const catalogo = await listarCatalogoPremios();
  const prodWinner = catalogo.find((p) => p.categoria === 'Kits de Torneo' || p.nombre.toLowerCase().includes('winner'));
  const prodPack = catalogo.find((p) => p.categoria === 'Sobres de Torneo' || p.nombre.toLowerCase().includes('tournament pack'));
  const baseId = productoBaseId || torneo.productoBasePremioId;
  const prodSobres =
    (baseId ? catalogo.find((p) => p.id === baseId) : null) ||
    catalogo.find((p) => p.categoria === 'Sobres' && p.juego === (torneo.juego || 'One Piece TCG')) ||
    catalogo.find((p) => p.categoria === 'Sobres') ||
    null;

  const precioSobre = prodSobres?.valorCop || PRECIO_SOBRE_DEFECTO;
  const calculo = calcularPremiacionOficialOnePiece(participantes.length, participantes, precioSobre, torneo.costoInscripcion || COSTO_INSCRIPCION_DEFECTO);

  const productosTorneo = [];
  if (prodWinner) {
    productosTorneo.push({ id: `cfg-w-${prodWinner.id}`, catalogoId: prodWinner.id, nombre: prodWinner.nombre, categoria: prodWinner.categoria, imagen: prodWinner.imagen, cantidad: 1, puesto: '1', valorCop: prodWinner.valorCop || 0 });
  }
  if (prodSobres) {
    for (const [puestoStr, cant] of Object.entries(calculo.sobresPorPuesto)) {
      if (cant > 0) {
        productosTorneo.push({ id: `cfg-top-${puestoStr}-${prodSobres.id}`, catalogoId: prodSobres.id, nombre: prodSobres.nombre, categoria: prodSobres.categoria, imagen: prodSobres.imagen, cantidad: cant, puesto: puestoStr, valorCop: prodSobres.valorCop || 0 });
      }
    }
    if (calculo.sobresRifa > 0) {
      productosTorneo.push({ id: `cfg-rifa-${prodSobres.id}`, catalogoId: prodSobres.id, nombre: `${prodSobres.nombre} (Rifa)`, categoria: prodSobres.categoria, imagen: prodSobres.imagen, cantidad: calculo.sobresRifa, puesto: 'rifa', valorCop: prodSobres.valorCop || 0 });
    }
  }
  if (prodPack) {
    productosTorneo.push({ id: `cfg-tp-${prodPack.id}`, catalogoId: prodPack.id, nombre: prodPack.nombre, categoria: prodPack.categoria, imagen: prodPack.imagen, cantidad: 1, puesto: 'todos', valorCop: prodPack.valorCop || 0 });
  }

  const r0 = await supabase
    .from('torneos')
    .update({ productos_premios: productosTorneo, producto_base_premio_id: prodSobres?.id || null, actualizado_en: new Date().toISOString() })
    .eq('id', torneoId);
  check(r0.error);

  for (const p of participantes) {
    const numP = numeroPuesto(p.puesto);
    const wins = winsDe(p);
    const items = [`🪙 ${wins} CC Coin${wins === 1 ? '' : 's'} (${wins} win${wins === 1 ? '' : 's'})`];
    const prods = [];

    if (numP === 1 && prodWinner) {
      items.push(`1x ${prodWinner.nombre}`);
      prods.push({ id: prodWinner.id, catalogoId: prodWinner.id, nombre: prodWinner.nombre, categoria: prodWinner.categoria, imagen: prodWinner.imagen, cantidad: 1, puesto: '1' });
    }
    const cantTop = numP ? calculo.sobresPorPuesto[numP] || 0 : 0;
    if (cantTop > 0 && prodSobres) {
      items.push(`${cantTop}x ${prodSobres.nombre}`);
      prods.push({ id: prodSobres.id, catalogoId: prodSobres.id, nombre: prodSobres.nombre, categoria: prodSobres.categoria, imagen: prodSobres.imagen, cantidad: cantTop, puesto: String(numP) });
    }
    if (prodPack) {
      items.push(`1x ${prodPack.nombre}`);
      prods.push({ id: prodPack.id, catalogoId: prodPack.id, nombre: prodPack.nombre, categoria: prodPack.categoria, imagen: prodPack.imagen, cantidad: 1, puesto: 'asistencia' });
    }
    if (torneo.ganadorRifa && torneo.ganadorRifa.id === p.id && prodSobres) {
      items.push(`1x ${prodSobres.nombre} (Ganador Rifa)`);
      prods.push({ id: `rifa-${prodSobres.id}`, catalogoId: prodSobres.id, nombre: `${prodSobres.nombre} (Sobre de Rifa)`, categoria: prodSobres.categoria, imagen: prodSobres.imagen, cantidad: 1, puesto: 'rifa' });
    }

    const r = await supabase
      .from('torneo_inscripciones')
      .update({ premio_ganado: items.join(' + '), productos_premios: prods })
      .eq('id', p.id);
    check(r.error);
  }

  let itemsDescontados = [];
  if (descontarStock) itemsDescontados = await descontarInterno(torneoId);
  return { torneo: await cargarTorneo(torneoId), itemsDescontados, calculo };
}

export async function sortearRifaTorneo(torneoId) {
  const torneo = await cargarTorneo(torneoId);
  if (!torneo) return { error: 'Torneo no encontrado' };
  const participantes = torneo.participantes;
  const catalogo = catalogoCache.length > 0 ? catalogoCache : await listarCatalogoPremios();
  const prodSobres = catalogo.find((p) => p.categoria === 'Sobres' && p.juego === 'One Piece TCG') || catalogo.find((p) => p.categoria === 'Sobres');
  const calculo = calcularPremiacionOficialOnePiece(participantes.length, participantes, prodSobres?.valorCop || PRECIO_SOBRE_DEFECTO, torneo.costoInscripcion || COSTO_INSCRIPCION_DEFECTO);

  const elegibles = participantes.filter((p) => {
    const numP = numeroPuesto(p.puesto);
    return !numP || numP > calculo.puestosPremiados;
  });
  if (elegibles.length === 0) return { error: `No hay participantes fuera del Top ${calculo.puestosPremiados} para rifar.` };

  const ganador = elegibles[Math.floor(Math.random() * elegibles.length)];
  const nombreSobre = prodSobres?.nombre || 'Sobre Oficial OP-09';

  const r0 = await supabase.from('torneos').update({ ganador_rifa: ganador.jugadorId }).eq('id', torneoId);
  check(r0.error);

  for (const p of participantes) {
    let premio = (p.premioGanado || '').replace(/\s*\+\s*1x.*\(Ganador Rifa\)/gi, '').replace(/\s*\(Ganador Rifa\)/gi, '').trim();
    if (p.id === ganador.id) premio = premio ? `${premio} + 1x ${nombreSobre} (Ganador Rifa)` : `1x ${nombreSobre} (Ganador Rifa)`;
    if (premio !== (p.premioGanado || '')) {
      const r = await supabase.from('torneo_inscripciones').update({ premio_ganado: premio || null }).eq('id', p.id);
      check(r.error);
    }
  }

  return {
    torneo: await cargarTorneo(torneoId),
    ganador: { id: ganador.id, nombre: ganador.nombre, nickname: ganador.nickname || ganador.nombre, puesto: ganador.puesto },
  };
}

export function calcularMetricasTorneo(torneo) {
  const participantes = torneo.participantes || [];
  const costo = Number(torneo.costoInscripcion || 0);
  const cupo = Number(torneo.cupoMaximo || 16);
  const gastos = Number(torneo.gastosEvento || 0);
  const pozo = Number(torneo.pozoPremios || 0);

  let totalRecaudado = 0;
  let totalDeuda = 0;
  let pagadosCount = 0;
  let abonoCount = 0;
  let debeCount = 0;

  for (const p of participantes) {
    const pagado = Number(p.montoPagado || 0);
    totalRecaudado += pagado;
    totalDeuda += Math.max(0, costo - pagado);
    if (p.estadoPago === 'pagado' || pagado >= costo) pagadosCount += 1;
    else if (p.estadoPago === 'abono' || pagado > 0) abonoCount += 1;
    else debeCount += 1;
  }

  return {
    totalInscritos: participantes.length,
    cuposDisponibles: Math.max(0, cupo - participantes.length),
    porcentajeLleno: cupo > 0 ? Math.min(100, Math.round((participantes.length / cupo) * 100)) : 0,
    totalRecaudado,
    totalDeuda,
    pozoPremios: pozo,
    gastos,
    gananciaNeta: totalRecaudado - gastos,
    pagadosCount,
    abonoCount,
    debeCount,
  };
}

// ---------------------------------------------------------------------------
// Prize Wall y CC Coins
// ---------------------------------------------------------------------------
const mapPrizeWall = (r) => {
  const costo = r.costo_coins || 0;
  return {
    id: r.id,
    nombre: r.nombre,
    categoria: r.categoria || 'Accesorios',
    costoCcCoins: costo,
    equivalenteCop: numero(r.valor_cop, costo * VALOR_COIN_COP) || costo * VALOR_COIN_COP,
    stock: r.stock || 0,
    imagen: r.imagen || '',
    descripcion: r.descripcion || '',
  };
};

export async function listarPrizeWall() {
  const { data, error } = await supabase.from('prizewall_items').select('*').order('creado_en', { ascending: false });
  check(error);
  return (data || []).map(mapPrizeWall);
}

export async function guardarItemPrizeWall(item) {
  const nombre = String(item.nombre || '').trim();
  if (!nombre) throw new Error('El nombre del artículo es obligatorio.');
  const costo = Math.max(1, entero(item.costoCcCoins) || 10);
  const fila = {
    id: item.id || nuevoId('pw'),
    nombre,
    categoria: limpio(item.categoria) || 'Accesorios',
    costo_coins: costo,
    valor_cop: numero(item.equivalenteCop) || costo * VALOR_COIN_COP,
    stock: Math.max(0, entero(item.stock)),
    imagen: limpio(item.imagen),
    descripcion: limpio(item.descripcion),
    activo: true,
    actualizado_en: new Date().toISOString(),
  };
  const { error } = await supabase.from('prizewall_items').upsert(fila);
  check(error);
  return mapPrizeWall(fila);
}

export async function eliminarItemPrizeWall(id) {
  const { error } = await supabase.from('prizewall_items').delete().eq('id', id);
  check(error);
  return listarPrizeWall();
}

export async function ajustarStockPrizeWall(id, delta) {
  const { data, error } = await supabase.from('prizewall_items').select('*').eq('id', id).maybeSingle();
  check(error);
  if (!data) return null;
  const stock = Math.max(0, (data.stock || 0) + delta);
  const r = await supabase.from('prizewall_items').update({ stock, actualizado_en: new Date().toISOString() }).eq('id', id);
  check(r.error);
  return mapPrizeWall({ ...data, stock });
}

const mapCanje = (r) => ({
  id: r.id,
  itemId: r.item_id,
  itemNombre: r.item_nombre,
  itemImagen: r.item_imagen,
  jugadorIdentificador: r.jugador_ref,
  jugadorNombre: r.jugador_nombre,
  cantidad: r.cantidad,
  costoUnitarioCoins: r.cantidad > 0 ? Math.round(r.costo_total_coins / r.cantidad) : r.costo_total_coins,
  costoTotalCoins: r.costo_total_coins,
  equivalenteTotalCOP: numero(r.equivalente_total_cop),
  fecha: r.fecha,
});

export async function listarCanjesPrizeWall() {
  const { data, error } = await supabase.from('prizewall_canjes').select('*').order('fecha', { ascending: false }).limit(200);
  check(error);
  return (data || []).map(mapCanje);
}

// Saldo de CC Coins por jugador: victorias en torneos menos canjes. "key" es el id del jugador.
export async function obtenerSaldosCcCoinsJugadores() {
  const [j, c, i] = await Promise.all([
    supabase.from('jugadores').select('id, nombre, nickname, bandai_id, email, telefono'),
    supabase.from('jugadores_coins').select('*'),
    supabase.from('torneo_inscripciones').select('jugador_id'),
  ]);
  check(j.error);
  check(c.error);
  check(i.error);

  const saldos = new Map((c.data || []).map((r) => [r.jugador_id, r]));
  const torneosPorJugador = {};
  for (const r of i.data || []) torneosPorJugador[r.jugador_id] = (torneosPorJugador[r.jugador_id] || 0) + 1;

  return (j.data || [])
    .filter((x) => (torneosPorJugador[x.id] || 0) > 0)
    .map((x) => {
      const s = saldos.get(x.id) || { ganadas: 0, gastadas: 0, saldo: 0 };
      return {
        key: x.id,
        id: x.id,
        nombre: x.nombre,
        nickname: x.nickname || '',
        bandaiId: x.bandai_id || '',
        email: x.email || '',
        telefono: x.telefono || '',
        totalWins: s.ganadas,
        totalGanadoCoins: s.ganadas,
        totalCanjeadoCoins: s.gastadas,
        saldoActualCoins: s.saldo,
        saldoActualCOP: s.saldo * VALOR_COIN_COP,
        torneosJugados: torneosPorJugador[x.id] || 0,
      };
    })
    .sort((a, b) => b.saldoActualCoins - a.saldoActualCoins);
}

export async function canjearItemPrizeWall({ itemId, jugadorIdentificador, cantidad = 1 }) {
  const { data, error } = await supabase.rpc('canjear_prizewall', {
    p_item: itemId,
    p_jugador: jugadorIdentificador,
    p_cantidad: Math.max(1, entero(cantidad)),
  });
  if (error) return { error: error.message };

  const canje = mapCanje(data);
  const items = await listarPrizeWall();
  const item = items.find((x) => x.id === itemId) || { id: itemId, nombre: canje.itemNombre };
  const saldos = await obtenerSaldosCcCoinsJugadores();
  const nuevoSaldo = saldos.find((s) => s.key === jugadorIdentificador)?.saldoActualCoins ?? 0;
  return { exito: true, item, canje, nuevoSaldo };
}

// ---------------------------------------------------------------------------
// Torneos de un cliente (perfil y notificaciones)
// ---------------------------------------------------------------------------
export async function obtenerTorneosUsuario(user) {
  if (!user) return [];
  const { data, error } = await supabase.rpc('mis_torneos');
  if (error) {
    console.error('No se pudieron cargar los torneos del usuario:', error);
    return [];
  }
  return (data || []).map((r) => {
    const costo = numero(r.costo_inscripcion);
    const pagado = numero(r.monto_pagado);
    return {
      torneoId: r.torneo_id,
      nombreTorneo: r.nombre,
      juego: r.juego,
      fecha: r.fecha,
      lugar: r.lugar,
      estadoTorneo: r.estado,
      costoInscripcion: costo,
      premiosTorneo: r.premios,
      participanteId: r.participante_id,
      deck: r.deck,
      puesto: r.puesto || 'Participante',
      premioGanado: r.premio_ganado || null,
      productosPremios: Array.isArray(r.productos_premios) ? r.productos_premios : [],
      montoPagado: pagado,
      estadoPago: r.estado_pago,
      deuda: r.estado_pago === 'pagado' ? 0 : Math.max(0, costo - pagado),
      notas: r.notas,
      puntos: r.puntos,
      wins: r.wins,
      participacion: { ccCoins: r.cc_coins || 0 },
    };
  });
}
