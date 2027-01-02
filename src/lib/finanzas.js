import { fechaCorta, fechaLocal, hoy } from './fechas.js';
import { pesos } from './pesos.js';

// Cálculos de Finanzas. El guardado está en finanzasNube.js.
// Ningún dato personal va en el código: el repositorio y la página son públicos.

export const AJUSTES_INICIALES = {
  desde: '', // los movimientos anteriores a esta fecha no cambian los saldos
  tienda: 0,
  personal: 0,
  cdt: 0,
  interes: 0, // % efectivo anual de los ahorros
  coleccionUsd: 0,
  tasa: 3500,
  tope: 0,
  pctSueldo: 70,
  jugador: '', // tu propio jugador: juegas gratis
};

export const VACIO = { version: 2, ajustes: AJUSTES_INICIALES, facturas: [], movimientos: [], costosTienda: {}, inversiones: [], deudas: [] };

// tienda, personal y patrimonio: hacia dónde se mueve la plata en cada tipo.
// costo: el ingreso tiene un costo que se resta para saber la ganancia.
export const TIPOS = {
  gastoPersonal: { texto: 'Gasto personal', personal: -1 },
  venta: { texto: 'Venta de producto', tienda: 1, ingreso: true, costo: 'Cuánto te costó ese producto' },
  socio: { texto: 'Pago del socio', tienda: 1, socio: 1 },
  pagoSocio: { texto: 'Le pagaste al socio', tienda: -1, socio: -1 },
  torneo: { texto: 'Torneo', tienda: 1, ingreso: true, costo: 'Costo de premios y sobres' },
  otroIngreso: { texto: 'Otro ingreso de la tienda', tienda: 1, ingreso: true },
  inventario: { texto: 'Compra de inventario', tienda: -1 },
  gastoTienda: { texto: 'Gasto de la tienda', tienda: -1 },
  sueldo: { texto: 'Sueldo (tienda a personal)', tienda: -1, personal: 1 },
  ingresoPersonal: { texto: 'Otro ingreso personal', personal: 1 },
  // Plata que prestaste o invertiste, y la que te devolvieron. Se registra desde esa deuda o inversión.
  cobroPersonal: { texto: 'Te devolvieron plata', personal: 1, deuda: true },
  cobroTienda: { texto: 'Te devolvieron plata (a la tienda)', tienda: 1, deuda: true },
  cobroAhorros: { texto: 'Te devolvieron plata (a los ahorros)', patrimonio: 1, deuda: true },
  salidaPersonal: { texto: 'Prestaste o invertiste', personal: -1, deuda: true },
  salidaTienda: { texto: 'Prestaste o invertiste (de la tienda)', tienda: -1, deuda: true },
  salidaAhorros: { texto: 'Prestaste o invertiste (de los ahorros)', patrimonio: -1, deuda: true },
  ahorrar: { texto: 'Guardar en ahorros (desde la tienda)', tienda: -1, patrimonio: 1 },
  retiro: { texto: 'Sacar de ahorros (a la tienda)', patrimonio: -1, tienda: 1 },
  intereses: { texto: 'Intereses de ahorros', patrimonio: 1 },
  coleccion: { texto: 'Venta de colección', patrimonio: 1 },
};

export const CATEGORIAS = ['Hogar', 'Mercado', 'Domicilios', 'Mascota', 'Transporte', 'Salud', 'Gustos', 'Otros'];
export const CATEGORIAS_TIENDA = ['Envíos', 'Empaques', 'Servicios', 'Arriendo', 'Publicidad', 'Otros'];
// Los tipos de movimiento, agrupados para elegirlos más rápido.
export const GRUPOS = {
  'Salió plata': ['gastoPersonal', 'gastoTienda', 'inventario', 'pagoSocio'],
  'Entró plata': ['venta', 'torneo', 'socio', 'otroIngreso', 'ingresoPersonal', 'intereses', 'coleccion'],
  'Pasó de un lado a otro': ['sueldo', 'ahorrar', 'retiro'],
};

// Tus bolsillos: de dónde sale y a dónde vuelve la plata que prestas o inviertes.
export const BOLSILLOS = {
  personal: { de: 'De mi dinero personal', a: 'A mi dinero personal', sale: 'salidaPersonal', vuelve: 'cobroPersonal' },
  tienda: { de: 'Del dinero de la tienda', a: 'Al dinero de la tienda', sale: 'salidaTienda', vuelve: 'cobroTienda' },
  patrimonio: { de: 'De mis ahorros', a: 'A mis ahorros', sale: 'salidaAhorros', vuelve: 'cobroAhorros' },
};

// 1 si entró plata, -1 si salió y 0 si pasó de un bolsillo a otro.
export const sentido = (tipo) => Math.sign(Object.keys(BOLSILLOS).reduce((s, b) => s + (TIPOS[tipo][b] || 0), 0));

export { fechaCorta, hoy, pesos };
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function moverMes(mes, paso) {
  const [a, m] = mes.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1 + paso, 1));
  return f.toISOString().slice(0, 7);
}

export const nombreMes = (mes) =>
  new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });

export const dolares = (n) =>
  `${n < 0 ? '-' : ''}US$ ${Math.abs(n || 0).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const centavos = (n) => Math.round(n * 100) / 100;

// Una factura compartida, en dólares. Cada producto es del socio o tuyo ('mio').
// El envío se reparte según lo que costó cada producto.
// cuenta: lo que cada producto suma (+) o resta (-) a lo que te debe el socio.
export function calcularFactura(f) {
  const compra = f.productos.reduce((s, p) => s + p.cantidad * p.costo, 0);
  const unidades = f.productos.reduce((s, p) => s + p.cantidad, 0);
  const pagoSocio = f.pago === 'socio';
  const r = { productos: [], ganancia: 0, tuyo: 0, cuenta: 0, sinPrecio: 0 };
  for (const p of f.productos) {
    const propio = p.cantidad * p.costo;
    const parte = compra > 0 ? propio / compra : unidades > 0 ? p.cantidad / unidades : 0;
    const costo = propio + (f.envio || 0) * parte;
    const fila = { ...p, costoTotal: costo, venta: null, cuenta: 0 };
    if (p.de === 'mio') {
      r.tuyo += costo;
      if (pagoSocio) fila.cuenta = -costo;
    } else if (p.precio == null) {
      r.sinPrecio += 1;
      fila.cuenta = null;
    } else {
      fila.venta = p.cantidad * p.precio;
      r.ganancia += fila.venta - costo;
      fila.cuenta = pagoSocio ? fila.venta - costo : fila.venta;
    }
    r.cuenta += fila.cuenta || 0;
    r.productos.push(fila);
  }
  for (const c of ['ganancia', 'tuyo', 'cuenta']) r[c] = centavos(r[c]);
  return r;
}

// Saldo único con el socio: lo de todas las facturas menos lo que ya te pagó.
// pagado es negativo si tú le has pagado más a él.
export function cuentaSocio({ facturas, movimientos, ajustes }) {
  const r = { ganancia: 0, tuyo: 0, acordado: 0, pagado: 0, sinPrecio: 0 };
  for (const f of facturas) {
    const c = calcularFactura(f);
    r.ganancia += c.ganancia;
    if (f.pago === 'socio') r.tuyo += c.tuyo;
    r.acordado += c.cuenta;
    r.sinPrecio += c.sinPrecio;
  }
  for (const m of movimientos) if (TIPOS[m.tipo].socio) r.pagado += TIPOS[m.tipo].socio * (m.usd ?? (ajustes.tasa > 0 ? m.monto / ajustes.tasa : 0));
  for (const c of ['ganancia', 'tuyo', 'acordado', 'pagado']) r[c] = centavos(r[c]);
  return { ...r, saldo: centavos(r.acordado - r.pagado) };
}

const PAGADOS = ['pagado', 'enviado', 'entregado'];

// Lo que costaron los premios que ya salieron del inventario. costosPremio: { premioId: costo de una unidad }.
// costo es null si falta el de algún premio; valor es a cómo los repartiste. Los kits gratis no cuestan.
export function premiosDeTorneo({ productos_premios: productos, stock_descontado_detalle: detalle }, costosPremio = {}) {
  if (!detalle) return { costo: null, valor: 0 };
  const precios = new Map((productos || []).map((p) => [p.catalogoId || p.id, Number(p.valorCop) || 0]));
  const r = { costo: 0, valor: 0 };
  for (const [id, cantidad] of Object.entries(detalle)) {
    const precio = precios.get(id) || 0;
    if (precio === 0) continue;
    r.valor += precio * cantidad;
    r.costo = r.costo == null || costosPremio[id] == null ? null : r.costo + costosPremio[id] * cantidad;
  }
  if (r.costo != null) r.costo = Math.round(r.costo);
  return r;
}

// Quita las inscripciones y la deuda del dueño: juega gratis, así que no son plata que entra.
// Lo que se ganó sí sale del inventario y cuenta en el costo del torneo.
export function sinDueno(tienda, jugador) {
  if (!jugador) return tienda;
  const ajeno = (m) => !m.torneo_id || m.jugador_id !== jugador;
  return { ...tienda, abonos: tienda.abonos.filter(ajeno), cargos: tienda.cargos.filter(ajeno), deudas: tienda.deudas.filter((d) => d.id !== jugador) };
}

// Cada torneo del mes: cuánto entró, cuánto te quedaron debiendo y cuántos jugadores pagaron todo.
export function torneosDelMes({ torneos, abonos, cargos = [] }, mes) {
  return torneos
    .filter((t) => t.fecha && fechaLocal(t.fecha).startsWith(mes))
    .map((t) => {
      const cuentas = new Map();
      const anotar = (m, campo) => {
        if (m.torneo_id !== t.id || m.anulado) return;
        const c = cuentas.get(m.jugador_id) ?? { cargo: 0, pago: 0, plata: 0 };
        c[campo] += Number(m.monto);
        if (campo === 'pago' && m.metodo !== 'carta') c.plata += Number(m.monto);
        cuentas.set(m.jugador_id, c);
      };
      for (const m of cargos) anotar(m, 'cargo');
      for (const m of abonos) anotar(m, 'pago');
      const lista = [...cuentas.values()];
      return {
        id: t.id, nombre: t.nombre, fecha: fechaLocal(t.fecha), jugadores: lista.length,
        pagaron: lista.filter((c) => c.pago >= c.cargo).length,
        cobrado: lista.reduce((s, c) => s + c.plata, 0),
        deben: lista.reduce((s, c) => s + Math.max(0, c.cargo - c.pago), 0),
      };
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// Convierte lo que ya registró la tienda en movimientos, para no anotarlo dos veces.
// costos: { 'carta-12': 5000 }. anotados: costos que escribiste tú para un movimiento.
// desde: los pagos de deudas viejas, anteriores a esa fecha, no son ventas de ningún mes.
export function movimientosDeTienda({ pedidos, abonos, torneos, costos, costosPremio }, anotados = {}, desde = '') {
  const lista = [];
  for (const p of pedidos) {
    if (!PAGADOS.includes(p.estado)) continue;
    // Costo 0 en el inventario casi siempre es un costo sin anotar: se pide en vez de inflar la ganancia.
    const items = (p.items || []).map((i) => (costos[`${i.tipo}-${i.item_id}`] || null) && costos[`${i.tipo}-${i.item_id}`] * i.cantidad);
    const costo = items.length === 0 || items.includes(null) ? null : items.reduce((s, c) => s + c, Number(p.costo_envio || 0));
    lista.push({ id: `pedido-${p.id}`, tipo: 'venta', fecha: fechaLocal(p.creado_en), monto: Number(p.total), costo, nota: `Pedido ${p.id} de la página` });
  }

  const porId = new Map(torneos.map((t) => [t.id, t]));
  const porTorneo = new Map();
  for (const a of [...abonos].sort((x, y) => x.creado_en.localeCompare(y.creado_en))) {
    if (a.anulado || a.metodo === 'carta') continue; // recibir una carta no es plata que entra
    const fecha = fechaLocal(a.creado_en);
    if (!a.torneo_id) {
      if (fecha < desde) continue;
      lista.push({ id: `abono-${a.id}`, tipo: 'venta', fecha, monto: Number(a.monto), costo: null, nota: a.descripcion || 'Pago de un cliente' });
      continue;
    }
    const dias = porTorneo.get(a.torneo_id) ?? new Map();
    porTorneo.set(a.torneo_id, dias);
    dias.set(fecha, (dias.get(fecha) || 0) + Number(a.monto));
  }
  // El costo del torneo va en su primer día de pagos; lo que se paga después no lo repite.
  for (const [id, dias] of porTorneo) {
    const premios = premiosDeTorneo(porId.get(id) ?? {}, costosPremio);
    [...dias].forEach(([fecha, monto], i) => {
      const nombre = porId.get(id)?.nombre || 'Torneo';
      lista.push({ id: i === 0 ? `torneo-${id}` : `torneo-${id}-${fecha}`, tipo: 'torneo', fecha, monto, costo: i === 0 ? premios.costo : 0, ...(i === 0 && premios.valor > 0 && { premios: premios.valor }), nota: i === 0 ? nombre : `${nombre}, pagos de ese día` });
    });
  }
  return lista.map((m) => ({ ...m, auto: true, costo: anotados[m.id] ?? m.costo }));
}

export function saldos({ ajustes, movimientos }) {
  const r = { tienda: ajustes.tienda, personal: ajustes.personal, patrimonio: ajustes.cdt };
  for (const m of movimientos) {
    if (ajustes.desde && m.fecha < ajustes.desde) continue;
    for (const bolsillo of Object.keys(r)) r[bolsillo] += (TIPOS[m.tipo][bolsillo] || 0) * m.monto;
  }
  return r;
}

// Dólares de la cuenta del socio que cubre un pago en pesos.
export const dolaresQueCubre = (monto, tasa) => (monto && tasa > 0 ? centavos(monto / tasa) : 0);

// Deja en un movimiento solo los datos que usa su tipo.
export function armarMovimiento(f, tasa) {
  const m = { id: f.id, tipo: f.tipo, fecha: f.fecha, monto: f.monto, nota: f.nota.trim() };
  if (f.tipo === 'gastoPersonal' || f.tipo === 'gastoTienda') m.categoria = f.categoria;
  if (TIPOS[f.tipo].costo) m.costo = f.costo;
  if (TIPOS[f.tipo].deuda) m.deuda = f.deuda;
  if (TIPOS[f.tipo].socio) m.usd = f.usd == null || f.usd === '' ? dolaresQueCubre(f.monto, tasa) : Math.max(0, Number(f.usd) || 0);
  return m;
}

// Lo que falta por volver de cada deuda o inversión.
export function conSaldo(lista, movimientos) {
  return lista
    .map((d) => {
      const pagado = movimientos.reduce((s, m) => s + (m.deuda === d.id && sentido(m.tipo) > 0 ? m.monto : 0), 0);
      return { ...d, pagado, saldo: Math.max(0, d.monto - pagado) };
    })
    .sort((a, b) => b.saldo - a.saldo);
}

// Agrega o cambia una deuda o inversión. Una nueva dice de qué bolsillo salió (de) y esa plata se resta allí,
// salvo que haya salido antes de empezar a llevar las cuentas ('antes').
export function guardarAparte(datos, clave, { de, ...x }) {
  const existe = datos[clave].some((y) => y.id === x.id);
  const salida = BOLSILLOS[de]?.sale;
  let { movimientos } = datos;
  if (existe) movimientos = movimientos.map((m) => (m.deuda === x.id && sentido(m.tipo) < 0 ? { ...m, monto: x.monto, nota: x.nombre, fecha: x.fecha || m.fecha } : m));
  else if (salida) movimientos = [...movimientos, { id: nuevoId(), tipo: salida, fecha: x.fecha, monto: x.monto, nota: x.nombre, deuda: x.id }];
  return { ...datos, movimientos, [clave]: existe ? datos[clave].map((y) => (y.id === x.id ? x : y)) : [...datos[clave], x] };
}

// Lo que entró y salió cada día del mes. Pasar plata de un bolsillo a otro no cuenta.
export function flujoMes(movimientos, mes) {
  const [a, n] = mes.split('-').map(Number);
  const dias = Array.from({ length: new Date(a, n, 0).getDate() }, (_, i) => ({ dia: i + 1, entro: 0, salio: 0 }));
  const r = { entro: 0, salio: 0, dias };
  for (const m of movimientos) {
    if (!m.fecha.startsWith(mes)) continue;
    const va = sentido(m.tipo);
    if (va === 0) continue;
    const lado = va > 0 ? 'entro' : 'salio';
    r[lado] += m.monto;
    dias[Number(m.fecha.slice(8)) - 1][lado] += m.monto;
  }
  return r;
}

// Lo que gana un ahorro en un mes con una tasa efectiva anual, antes de impuestos.
export const interesMensual = (saldo, anual) => Math.round(Math.max(0, saldo) * ((1 + anual / 100) ** (1 / 12) - 1));

// Una venta sin costo anotado no suma ganancia: se avisa en vez de inflar el resultado.
// Los pagos del socio mueven la caja, pero la ganancia sale de sus facturas: así no se cuenta dos veces.
export function resumenMes(movimientos, mes, facturas = []) {
  const r = { ingresos: 0, ganancia: 0, socio: 0, sinPrecio: 0, gastosTienda: 0, gastoPersonal: 0, sueldo: 0, sinCosto: 0, categorias: {} };
  for (const m of movimientos) {
    if (!m.fecha.startsWith(mes)) continue;
    const tipo = TIPOS[m.tipo];
    if (tipo.ingreso) {
      r.ingresos += m.monto;
      if (tipo.costo && m.costo == null) r.sinCosto += 1;
      else r.ganancia += m.monto - (m.costo || 0);
    } else if (m.tipo === 'gastoTienda') {
      r.gastosTienda += m.monto;
      r.ganancia -= m.monto;
    } else if (m.tipo === 'gastoPersonal') {
      r.gastoPersonal += m.monto;
      r.categorias[m.categoria] = (r.categorias[m.categoria] || 0) + m.monto;
    } else if (m.tipo === 'sueldo') {
      r.sueldo += m.monto;
    }
  }
  for (const f of facturas) {
    if (!f.fecha.startsWith(mes)) continue;
    const c = calcularFactura(f);
    r.socio += Math.round(c.ganancia * f.tasa);
    r.sinPrecio += c.sinPrecio;
  }
  r.ganancia += r.socio;
  return r;
}

// Sueldo posible: un porcentaje del promedio de los 3 meses cerrados más flojos del último año.
export function calcularSueldo(movimientos, mesActual, porcentaje, facturas = []) {
  const desde = moverMes(mesActual, -12);
  // Un mes que solo tiene facturas del socio no muestra cuánto gana la tienda: faltan sus ventas.
  const meses = [...new Set(movimientos.filter((m) => TIPOS[m.tipo].ingreso).map((m) => m.fecha.slice(0, 7)))]
    .filter((m) => m < mesActual && m >= desde);
  if (meses.length < 3) return { faltan: 3 - meses.length };
  const flojos = meses
    .map((mes) => ({ mes, ganancia: resumenMes(movimientos, mes, facturas).ganancia }))
    .sort((a, b) => a.ganancia - b.ganancia)
    .slice(0, 3);
  const promedio = flojos.reduce((s, m) => s + m.ganancia, 0) / 3;
  return { faltan: 0, promedio, flojos, sueldo: Math.round(Math.max(0, promedio) * (porcentaje / 100)) };
}

const esFecha = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f);
const esMonto = (n) => Number.isFinite(n) && n >= 0;

// Confirma que los datos son de Finanzas antes de usarlos.
export function revisarDatos(d) {
  const bien =
    d?.version === 2 &&
    Array.isArray(d.facturas) &&
    Array.isArray(d.movimientos) &&
    d.movimientos.every(
      (m) => m.id && Object.hasOwn(TIPOS, m.tipo) && esFecha(m.fecha) && esMonto(m.monto) && (m.usd == null || esMonto(m.usd)),
    ) &&
    Object.values(d.costosTienda ?? {}).every(esMonto) &&
    [...(d.inversiones ?? []), ...(d.deudas ?? [])].every((x) => x.id && x.nombre && esMonto(x.monto) && (!x.fecha || esFecha(x.fecha))) &&
    d.facturas.every(
      (f) =>
        f.id && esFecha(f.fecha) && esMonto(f.tasa) && esMonto(f.envio) && ['socio', 'yo'].includes(f.pago) &&
        Array.isArray(f.productos) && f.productos.length > 0 &&
        f.productos.every(
          (x) => esMonto(x.cantidad) && esMonto(x.costo) && (x.precio == null || esMonto(x.precio)) && ['socio', 'mio'].includes(x.de),
        ),
    );
  if (!bien) throw new Error('Estos datos no son de Finanzas o están dañados.');
  return { ...VACIO, ...d, ajustes: { ...AJUSTES_INICIALES, ...d.ajustes } };
}

export function leerRespaldo(texto) {
  let d;
  try {
    d = JSON.parse(texto);
  } catch {
    throw new Error('El archivo no es un respaldo de Finanzas.');
  }
  return revisarDatos(d);
}
