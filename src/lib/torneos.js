import { supabase } from './supabase.js';
import {
  describirPremio,
  esKitGratuito,
  etiquetaPuesto,
  kitsParaTorneo,
  numeroPuesto,
  seleccionarSobreBase,
  winsDe,
} from './distribucionPremios.js';
import { SEDE } from './tienda.js';

export { numeroPuesto };

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------
export const LUGAR_DEFECTO = `Sede Capsule Corp Gaming (${SEDE})`;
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
    tieneCargo: movs.some((m) => m.jugador_id === i.jugador_id && m.tipo === 'cargo_torneo'),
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
    if (data && data[0]) {
      // Completa el Bandai ID si la ficha todavía no lo tenía.
      if (bandai && !data[0].bandai_id) {
        const r = await supabase.from('jugadores').update({ bandai_id: bandai }).eq('id', data[0].id);
        check(r.error);
        data[0].bandai_id = bandai;
      }
      return data[0];
    }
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
  };
  // Solo se escriben los campos recibidos: volver a importar la tabla de Bandai
  // no debe borrar mazos, notas ni premios ya guardados.
  if (p.deck !== undefined) fila.deck = limpio(p.deck);
  if (p.puesto !== undefined) fila.puesto = limpio(p.puesto);
  if (p.puntos !== undefined) fila.puntos = entero(p.puntos);
  if (p.wins !== undefined || p.puntos !== undefined) fila.wins = winsDe(p);
  if (p.omw !== undefined) fila.omw = limpio(p.omw);
  if (p.premioGanado !== undefined) fila.premio_ganado = limpio(p.premioGanado);
  if (p.notas !== undefined) fila.notas = limpio(p.notas);
  if (Array.isArray(p.productosPremios)) fila.productos_premios = p.productosPremios;
  const { error } = await supabase.from('torneo_inscripciones').upsert(fila, { onConflict: 'torneo_id,jugador_id' });
  check(error);
}

// Deja el total abonado del jugador en este torneo igual a "objetivo" (cargo + abonos en cuenta_movimientos).
async function sincronizarPago(torneo, jugadorId, objetivo, metodo = 'otro') {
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
      filas.push({ jugador_id: jugadorId, tipo: 'abono', monto: meta, metodo, descripcion: `Pago inscripción ${torneo.nombre}`, torneo_id: torneo.id });
    }
  } else if (meta > actual) {
    filas.push({ jugador_id: jugadorId, tipo: 'abono', monto: meta - actual, metodo, descripcion: `Pago inscripción ${torneo.nombre}`, torneo_id: torneo.id });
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

// Deja lo pagado por un jugador en "monto". Lo usan Cobros y Clientes.
export async function registrarPagoTorneo(torneoId, jugadorId, monto, { metodo = 'otro', fechaPromesa } = {}) {
  await sincronizarPago(await datosBasicosTorneo(torneoId), jugadorId, monto, metodo);
  if (fechaPromesa === undefined) return;
  const { error } = await supabase
    .from('cuenta_movimientos')
    .update({ fecha_promesa: fechaPromesa || null })
    .eq('torneo_id', torneoId)
    .eq('jugador_id', jugadorId)
    .eq('tipo', 'cargo_torneo')
    .eq('anulado', false);
  check(error);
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
    costo_inscripcion: Math.max(0, numero(registro.costoInscripcion)),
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
    try {
      for (const p of nuevos) await guardarInscripcionCompleta(torneo, p);
    } catch (e) {
      // Un torneo nuevo a medias se elimina para poder importarlo otra vez sin duplicarlo.
      if (!registro.id) await supabase.rpc('eliminar_torneo_completo', { p_torneo: id });
      throw e;
    }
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
  const { error } = await supabase.rpc('quitar_jugador_torneo', { p_inscripcion: participanteId });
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

// Suma los kits del mes al stock que ya haya.
export async function cargarKitsMensualesBandai() {
  for (const kit of KITS_MENSUALES) {
    const { data, error } = await supabase.from('catalogo_premios').select('id, stock').eq('id', kit.id).maybeSingle();
    check(error);
    if (data) {
      const r = await supabase.from('catalogo_premios').update({ stock: (data.stock || 0) + kit.stock, actualizado_en: new Date().toISOString() }).eq('id', kit.id);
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
  const catalogo = catalogoCache;
  const requeridosPorProducto = new Map();
  for (const producto of torneo.productosPremios || []) {
    const productoId = producto.catalogoId || producto.id;
    if (!productoId) continue;
    const actual = requeridosPorProducto.get(productoId) || {
      id: productoId,
      nombre: producto.nombre,
      categoria: producto.categoria || '',
      imagen: producto.imagen || '',
      requerido: 0,
      puestos: [],
    };
    const cantidad = Math.max(0, entero(producto.cantidad));
    const aplicaATodos = ['todos', 'participacion', 'participante'].includes(
      String(producto.puesto || '').trim().toLowerCase()
    );
    actual.requerido += cantidad * (aplicaATodos ? (torneo.participantes || []).length : 1);
    actual.puestos.push(producto.puesto);
    requeridosPorProducto.set(productoId, actual);
  }
  const requeridos = [...requeridosPorProducto.values()].map((item) => {
    const producto = catalogo.find((p) => p.id === item.id);
    const stockActual = producto?.stock || 0;
    return {
      ...item,
      nombre: producto?.nombre || item.nombre,
      categoria: producto?.categoria || item.categoria,
      imagen: producto?.imagen || item.imagen,
      stockActual,
      suficiente: stockActual >= item.requerido,
      detalle: [...new Set(item.puestos.map(etiquetaPuesto))].join(', '),
    };
  });

  return {
    requeridos,
    todoSuficiente: requeridos.every((r) => r.suficiente),
    stockDescontado: !!torneo.stockPremiosDescontado,
    fechaDescuento: torneo.fechaUltimoDescuentoStock,
  };
}

// ---------------------------------------------------------------------------
// Productos de premiacion del torneo y asignacion por puesto
// ---------------------------------------------------------------------------
export async function listarSaldosPremiosTorneo() {
  const { data, error } = await supabase
    .from('caja_saldos_torneos')
    .select('id, torneo_id, nombre_torneo, fecha_torneo, monto_cop, actualizado_en')
    .order('fecha_torneo', { ascending: false });
  check(error);
  return (data || []).map((fila) => ({
    id: fila.id,
    torneoId: fila.torneo_id,
    nombreTorneo: fila.nombre_torneo,
    fechaTorneo: fila.fecha_torneo,
    montoCop: numero(fila.monto_cop),
    actualizadoEn: fila.actualizado_en,
  }));
}

function aplicaProductoAlPuesto(producto, puesto) {
  const destino = String(producto.puesto || '').toLowerCase().trim();
  if (destino === 'todos' || destino === 'participacion' || destino === 'participante') return true;
  if (destino === 'top4') return puesto !== null && puesto <= 4;
  if (destino === 'top8') return puesto !== null && puesto <= 8;
  return puesto !== null && String(puesto) === destino;
}

function resumirProductos(productos) {
  return productos.map(describirPremio).join(' + ') || null;
}

export async function guardarReparticionPersonalizadaTorneo(torneoId, reparto, productoBaseId) {
  const torneo = await cargarTorneo(torneoId);
  if (!torneo) throw new Error('Torneo no encontrado.');

  const catalogo = await listarCatalogoPremios();
  const requeridos = new Map();
  for (const producto of reparto.productosConfigurados || []) {
    const id = producto.catalogoId || producto.id;
    requeridos.set(id, (requeridos.get(id) || 0) + Math.max(0, entero(producto.cantidad)));
  }
  for (const [id, cantidad] of requeridos) {
    const producto = catalogo.find((item) => item.id === id);
    if (!producto) throw new Error(`El producto ${id} ya no existe en el catálogo.`);
    if (producto.stock < cantidad) {
      throw new Error(`Stock insuficiente para ${producto.nombre}: se necesitan ${cantidad} y hay ${producto.stock}.`);
    }
  }

  // Los kits se recalculan en cada reparto; otros regalos sin valor ya asignados se conservan.
  const productosGratis = [
    ...(torneo.productosPremios || []).filter((producto) => Number(producto.valorCop) === 0 && !esKitGratuito(producto)
      && !String(producto.id).startsWith('kit-')),
    ...kitsParaTorneo(catalogo, torneo.juego, torneo.participantes).productos,
  ];

  const premios = torneo.participantes.map((participante) => {
    const puesto = numeroPuesto(participante.puesto);
    const productos = [
      ...(reparto.premiosPorParticipante.get(participante.id) || []),
      ...productosGratis.filter((producto) => aplicaProductoAlPuesto(producto, puesto)),
    ];
    return { inscripcion: participante.id, premio: resumirProductos(productos), productos };
  });

  const { error } = await supabase.rpc('guardar_reparto_torneo', {
    p_torneo: torneoId,
    p_productos: [...(reparto.productosConfigurados || []), ...productosGratis],
    p_base: productoBaseId || null,
    p_saldo: Math.round(reparto.saldoRestanteCOP),
    p_premios: premios,
  });
  check(error);

  return {
    torneo: await cargarTorneo(torneoId),
    saldos: await listarSaldosPremiosTorneo(),
  };
}

export async function sortearRifaTorneo(torneoId) {
  const torneo = await cargarTorneo(torneoId);
  if (!torneo) return { error: 'Torneo no encontrado' };
  if (torneo.participantes.length < 5) {
    return { error: 'La rifa está disponible desde cinco participantes; no aplica para torneos de cuatro.' };
  }
  const participantes = torneo.participantes;
  const catalogo = catalogoCache.length > 0 ? catalogoCache : await listarCatalogoPremios();
  const prodSobres = seleccionarSobreBase(catalogo, torneo.productoBasePremioId, torneo.juego || 'One Piece TCG', PRECIO_SOBRE_DEFECTO);
  const productoRifa = (torneo.productosPremios || []).find(
    (producto) => producto.puesto === 'rifa'
      && (producto.catalogoId || producto.id) === (torneo.productoBasePremioId || prodSobres?.id)
      && Number(producto.cantidad) > 0
  );
  if (!productoRifa) {
    return { error: 'Primero reparte y guarda la premiación con un sobre reservado para la rifa.' };
  }
  const productoBaseId = torneo.productoBasePremioId || productoRifa.catalogoId || productoRifa.id;
  // Cuentan los sobres de cualquier expansión, no solo los de la misma que se rifa.
  const esSobreDeTienda = (producto) => producto.puesto !== 'rifa' && producto.divisible !== true
    && Number(producto.valorCop) > 0 && String(producto.categoria || '').trim().toLowerCase() === 'sobres';
  const elegibles = participantes.filter((p) => {
    const sobresTienda = (p.productosPremios || [])
      .filter(esSobreDeTienda)
      .reduce((total, producto) => total + Math.max(0, entero(producto.cantidad)), 0);
    return sobresTienda <= 1;
  });
  if (elegibles.length === 0) return { error: 'No hay participantes elegibles: todos recibieron más de un sobre de tienda.' };

  const ganador = elegibles[Math.floor(Math.random() * elegibles.length)];
  const nombreSobre = prodSobres?.nombre || productoRifa.nombre.replace(/\s*\(Rifa\)$/i, '');

  for (const p of participantes) {
    const teniaRifa = (p.productosPremios || []).some((producto) => producto.puesto === 'rifa');
    if (p.id !== ganador.id && !teniaRifa) continue;
    const productos = (p.productosPremios || []).filter((producto) => producto.puesto !== 'rifa');
    if (p.id === ganador.id) {
      productos.push({
        ...productoRifa,
        id: `rifa-${productoBaseId}`,
        nombre: `${nombreSobre} (Sobre de Rifa)`,
        cantidad: 1,
        puesto: 'rifa',
      });
    }
    const { error } = await supabase
      .from('torneo_inscripciones')
      .update({ premio_ganado: resumirProductos(productos), productos_premios: productos })
      .eq('id', p.id);
    check(error);
  }
  const r0 = await supabase.from('torneos').update({ ganador_rifa: ganador.jugadorId }).eq('id', torneoId);
  check(r0.error);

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
