import { supabase } from './supabase.js';
import { PREVENTAS } from './cartas.js';
import { asegurarExpansion, listarJuegos } from './catalogos.js';
import { guardarFotoCarta } from './fotosCartas.js';
import { seVende, unirInventario } from './inventario.js';
import { VALOR_COIN_COP, mapPrizeWall } from './torneos.js';

const CARRUSEL = 6;
const PAGINA = 1000; // Supabase entrega máximo mil filas por consulta

async function leerTodo(consulta, orden = 'id') {
  const filas = [];
  for (;;) {
    const { data, error } = await consulta().order(orden).range(filas.length, filas.length + PAGINA - 1);
    if (error) throw new Error('No se pudo cargar el inventario. Revisa tu conexión.');
    filas.push(...data);
    if (data.length < PAGINA) return filas;
  }
}

// El carrusel son solo fotos: no es inventario.
export async function cargarInventario() {
  const [cartas, accesorios, privados, catalogo, fotos, vinculos, muro, vinculosMuro, juegos] = await Promise.all([
    leerTodo(() => supabase.from('cartas').select('id, nombre, imagen, precio, stock, expansion, condicion, juego_id').neq('juego_id', CARRUSEL)),
    leerTodo(() => supabase.from('accesorios').select('id, nombre, imagen, precio, stock, color')),
    leerTodo(() => supabase.from('inventario').select('*')),
    leerTodo(() => supabase.from('catalogo_premios').select('id, nombre, juego, categoria, stock, valor_cop')),
    // Las fotos viejas están dentro de la tabla y pesan mucho: se piden aparte, con leerFotosPesadas.
    leerTodo(() => supabase.from('catalogo_premios').select('id, imagen').like('imagen', 'http%')),
    leerTodo(() => supabase.from('inventario_torneo').select('*'), 'premio_id'),
    leerTodo(() => supabase.from('prizewall_items').select('*')),
    leerTodo(() => supabase.from('inventario_muro').select('*'), 'item_id'),
    listarJuegos(),
  ]);
  const foto = new Map(fotos.map((x) => [x.id, x.imagen]));
  const premios = catalogo.map((x) => ({
    id: x.id, nombre: x.nombre, detalle: [x.juego, x.categoria].filter(Boolean).join(', '), grupo: x.juego?.replace(/ TCG$/, ''), imagen: foto.get(x.id), cantidad: x.stock, precio: Number(x.valor_cop) || 0,
  }));
  const articulos = muro.map((x) => ({
    id: x.id, nombre: x.nombre, detalle: [x.categoria || 'Accesorios', x.coleccion].filter(Boolean).join(', '), grupo: 'Prize wall', imagen: x.imagen, cantidad: x.stock, precio: x.costo_coins, articulo: mapPrizeWall(x),
  }));
  return {
    productos: unirInventario(cartas, accesorios, privados, juegos, { premios, vinculos, articulos, vinculosMuro }),
    juegos: juegos.filter((j) => ![PREVENTAS, CARRUSEL].includes(Number(j.id))),
  };
}

// Fotos de torneo guardadas dentro de la tabla: { clave del producto: foto }. Si fallan, se ve el dibujo de siempre.
export async function leerFotosPesadas() {
  const { data } = await supabase.from('catalogo_premios').select('id, imagen').like('imagen', 'data:image/%');
  return Object.fromEntries((data ?? []).map((x) => [`premio-${x.id}`, x.imagen]));
}

function revisar(error) {
  if (!error) return;
  // P0001: mensajes escritos en la base para mostrarlos tal cual.
  throw new Error(error.code === 'P0001' ? error.message : 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
}

export async function guardarConteo(p, { cantidad, precio, costo }) {
  if (!seVende(p)) {
    // `precio` son pesos en torneo y CC Coins en el prize wall.
    const actualizado_en = new Date().toISOString();
    const [tabla, valores] = {
      premio: ['catalogo_premios', { valor_cop: precio ?? 0, actualizado_en }],
      muro: ['prizewall_items', { costo_coins: precio, valor_cop: precio * VALOR_COIN_COP, actualizado_en }],
      preventa: ['cartas', { precio }],
    }[p.tipo];
    const { data, error } = await supabase.from(tabla).update({ stock: cantidad, ...valores })
      .eq('id', p.id).eq('stock', p.cantidadVista).select('id');
    revisar(error);
    if (data.length === 0) throw new Error('La cantidad cambió mientras la editabas. Revisa y guarda de nuevo.');
    return undefined;
  }
  if (p.tipo === 'propio') {
    const { error } = await supabase.from('inventario').update({ cantidad, precio, costo, contado_en: new Date().toISOString() }).eq('id', p.id);
    return revisar(error);
  }
  const { error } = await supabase.rpc('guardar_conteo', {
    p_tipo: p.tipo, p_id: p.id, p_cantidad: cantidad, p_cantidad_vista: p.cantidadVista,
    p_precio: precio, p_precio_visto: p.precio, p_costo: costo,
  });
  revisar(error);
}

export async function guardarPropio(id, datos) {
  const fila = { ...datos, contado_en: new Date().toISOString() };
  const { error } = id ? await supabase.from('inventario').update(fila).eq('id', id) : await supabase.from('inventario').insert(fila);
  revisar(error);
}

export async function borrarPropio(id) {
  const { error } = await supabase.from('inventario').delete().eq('id', id).not('nombre', 'is', null);
  revisar(error);
}

// Todos los datos de algo que está en la tienda, para editarlo.
export async function leerPublicado({ tipo, id }) {
  const { data, error } = await supabase.from(tipo === 'accesorio' ? 'accesorios' : 'cartas').select('*').eq('id', id).single();
  if (error) throw new Error('No se pudo abrir el producto. Revisa tu conexión.');
  return data;
}

// Lo quita de la tienda y del inventario.
export async function borrarPublicado(tipo, id) {
  const { error } = await supabase.from(tipo === 'accesorio' ? 'accesorios' : 'cartas').delete().eq('id', id);
  revisar(error);
}

export async function crearPreventa({ nombre, juego, entrega, cantidad, precio, kilos, imagen }) {
  const { error } = await supabase.from('cartas').insert({
    juego_id: PREVENTAS, nombre: nombre.trim(), expansion: juego, condicion: entrega.trim(), stock: cantidad, precio, kilos,
    imagen: (await guardarFotoCarta(supabase, imagen.trim())) || null,
  });
  revisar(error);
}

// La preventa llegó: pasa a la sección de su juego y queda contada.
export async function recibirPreventa(p, { nombre, juego, expansion, cantidad, precio, costo }) {
  const set = expansion.trim() ? await asegurarExpansion(juego, expansion) : null;
  const { data, error } = await supabase.from('cartas').update({ juego_id: juego, nombre: nombre.trim(), expansion: set, condicion: null, stock: cantidad, precio })
    .eq('id', p.id).eq('juego_id', PREVENTAS).eq('stock', p.cantidadVista).select('id');
  revisar(error);
  if (data.length === 0) throw new Error('La preventa cambió mientras la mirabas. Revisa y guarda de nuevo.');
  await guardarConteo({ tipo: 'carta', id: p.id, cantidadVista: cantidad, precio }, { cantidad, precio, costo });
}

// juego null: se publica en Accesorios.
export async function publicarPropio(id, { juego, expansion, kilos }) {
  const { error } = await supabase.rpc('publicar_inventario', { p_id: id, p_juego: juego, p_expansion: expansion, p_kilos: kilos });
  revisar(error);
}

const nuevoId = (prefijo) => `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

// torneo y muro: lo que va a cada uno, o null para no tocarlo. Sin id se crea.
export async function repartirProducto(p, { venta, torneo, muro }) {
  const { error } = await supabase.rpc('repartir_inventario', {
    p_tipo: p.tipo, p_id: p.id, p_venta: venta, p_venta_vista: p.cantidadVista,
    p_torneo: torneo && { ...torneo, id: torneo.id ?? nuevoId('premio') },
    p_muro: muro && { ...muro, id: muro.id ?? nuevoId('pw') },
  });
  revisar(error);
}

// Quita la unión. Las cantidades quedan como están.
export async function separarProducto(destino, id) {
  const { error } = destino === 'torneo'
    ? await supabase.from('inventario_torneo').delete().eq('premio_id', id)
    : await supabase.from('inventario_muro').delete().eq('item_id', id);
  revisar(error);
}
