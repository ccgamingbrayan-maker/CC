export const numeroPuesto = (p) => {
  const n = parseInt(String(p ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function winsDe(p) {
  if (p.wins !== undefined && p.wins !== null && !Number.isNaN(Number(p.wins))) return Math.max(0, Number(p.wins));
  return Math.max(0, Math.floor((Number(p.puntos) || 0) / 3));
}

export function esSobreBaseElegible(producto, precioReferencia = 22000) {
  const precio = Number(producto?.valorCop);
  const referencia = Number(precioReferencia) > 0 ? Number(precioReferencia) : 22000;
  return String(producto?.categoria || "").trim().toLowerCase() === "sobres"
    && producto.divisible !== true
    && precio > 0
    && precio <= referencia * 3;
}

export function seleccionarSobreBase(catalogo, productoBaseId, juego, precioReferencia = 22000) {
  if (!Array.isArray(catalogo)) return null;

  const sobres = catalogo.filter((producto) => esSobreBaseElegible(producto, precioReferencia));
  const seleccionado = sobres.find((producto) => producto.id === productoBaseId);
  if (seleccionado) return seleccionado;

  const juegoNormalizado = String(juego || '').trim().toLowerCase();
  const sobresDelJuego = sobres.filter(
    (producto) => String(producto.juego || '').trim().toLowerCase() === juegoNormalizado
  );
  const candidatos = sobresDelJuego.length > 0 ? sobresDelJuego : sobres;
  const conPrecio = candidatos.filter((producto) => Number(producto.valorCop) > 0);
  const aComparar = conPrecio.length > 0 ? conPrecio : candidatos;
  if (aComparar.length === 0) return null;

  const precioObjetivo = Number(precioReferencia) > 0 ? Number(precioReferencia) : 22000;
  return aComparar.reduce((mejor, producto) => {
    if (!mejor) return producto;
    const distancia = Math.abs(Number(producto.valorCop || precioObjetivo) - precioObjetivo);
    const distanciaMejor = Math.abs(Number(mejor.valorCop || precioObjetivo) - precioObjetivo);
    return distancia < distanciaMejor ? producto : mejor;
  }, null);
}

export function ordenarParticipantesPorPuesto(participantes = []) {
  return participantes
    .map((jugador, indice) => ({ jugador, indice, puesto: numeroPuesto(jugador.puesto) }))
    .sort((a, b) => {
      if (a.puesto === null && b.puesto !== null) return 1;
      if (a.puesto !== null && b.puesto === null) return -1;
      if (a.puesto !== null && b.puesto !== null && a.puesto !== b.puesto) return a.puesto - b.puesto;
      return winsDe(b.jugador) - winsDe(a.jugador) || a.indice - b.indice;
    })
    .map(({ jugador }) => jugador);
}

export function formatearPicks(picks) {
  if (picks.length === 0) return '';
  if (picks.length === 1) return String(picks[0]);
  return `${picks.slice(0, -1).join(', ')} y ${picks[picks.length - 1]}`;
}

// Texto de un premio. De un divisible cada jugador recibe piezas: con nombre ("1x Nami P-139") o, si no se escribieron, por turnos.
export function describirPremio(premio) {
  const nombre = premio?.nombre || 'Premio';
  const cantidad = Math.max(1, Number(premio?.cantidad) || 1);
  if (premio?.divisible !== true || premio.pieza) return `${cantidad}x ${nombre}`;

  const picks = Array.isArray(premio.picks) ? premio.picks : [];
  const piezas = picks.length || cantidad;
  const detalle = picks.length > 0 ? ` (${picks.length === 1 ? 'pick' : 'picks'} ${formatearPicks(picks)})` : '';
  return `${piezas} ${piezas === 1 ? 'pieza' : 'piezas'} de ${nombre}${detalle}`;
}

function etiquetaPuesto(puesto) {
  const valor = String(puesto ?? '').trim().toLowerCase();
  if (['todos', 'participacion', 'participante'].includes(valor)) return 'Todos';
  if (valor === 'rifa') return 'Rifa';
  if (valor === 'divisible') return 'Por piezas';
  return /^\d+$/.test(valor) ? `${valor}°` : String(puesto ?? '');
}

const normalizar = (texto) => String(texto || '').trim().toLowerCase();

export function esKitGratuito(producto) {
  return ['kits de torneo', 'sobres de torneo'].includes(normalizar(producto?.categoria));
}

// Puestos seguidos en un solo texto: "2° al 9°".
export function rangoPuestos(puestos) {
  const unicos = [...new Set(puestos.map(String))];
  const numeros = unicos.map(Number).sort((a, b) => a - b);
  const seguidos = numeros.length > 2 && numeros.every((n, i) => Number.isInteger(n) && n === numeros[0] + i);
  return seguidos ? `${numeros[0]}° al ${numeros[numeros.length - 1]}°` : unicos.map(etiquetaPuesto).join(', ');
}

// Cada kit de Bandai trae 1 sobre Winner y 8 Tournament Packs, y se usa uno por torneo.
export const KITS_POR_MES = 6;
export const PACKS_POR_KIT = 8;

// El Winner es para el 1° y los Tournament Packs, uno por jugador, del 2° al 9°. El resto no recibe.
// No consumen el pozo. Si no alcanza el stock, el kit no se incluye y se avisa.
export function kitsParaTorneo(catalogo, juego, participantes) {
  const productos = [];
  const avisos = [];
  const agregar = (categoria, desde, hasta) => {
    const producto = (catalogo || []).find(
      (p) => normalizar(p.categoria) === categoria && normalizar(p.juego) === normalizar(juego)
    );
    const ganadores = ordenarParticipantesPorPuesto(participantes || []).filter((p) => {
      const puesto = numeroPuesto(p.puesto);
      return puesto !== null && puesto >= desde && puesto <= hasta;
    });
    if (!producto || ganadores.length === 0) return;
    if ((Number(producto.stock) || 0) < ganadores.length) {
      avisos.push(`${producto.nombre}: se necesitan ${ganadores.length} y hay ${Number(producto.stock) || 0}`);
      return;
    }
    for (const jugador of ganadores) {
      productos.push({
        id: `kit-${producto.id}-${jugador.id}`,
        catalogoId: producto.id,
        jugadorId: jugador.id,
        nombre: producto.nombre,
        categoria: producto.categoria,
        imagen: producto.imagen,
        cantidad: 1,
        puesto: String(numeroPuesto(jugador.puesto)),
        valorCop: 0,
      });
    }
  };
  agregar('kits de torneo', 1, 1);
  agregar('sobres de torneo', 2, 1 + PACKS_POR_KIT);
  return { productos, avisos };
}

// Una línea por kit: [{ id, nombre, puestos: "2° al 9°" }].
export function resumirKits(productos) {
  const porId = new Map();
  for (const p of productos || []) {
    if (!esKitGratuito(p)) continue;
    const id = p.catalogoId || p.id;
    if (!porId.has(id)) porId.set(id, { id, nombre: p.nombre, lista: [] });
    porId.get(id).lista.push(p.puesto);
  }
  return [...porId.values()].map(({ id, nombre, lista }) => ({ id, nombre, puestos: rangoPuestos(lista) }));
}

// Avisa si después de guardar el reparto cambiaron jugadores, puestos, victorias o costo.
export function repartoDesactualizado(torneo, saldoCop) {
  const participantes = torneo?.participantes || [];
  const recaudo = participantes.length * (Number(torneo?.costoInscripcion) || 0);
  const coins = participantes.reduce((total, p) => total + winsDe(p), 0) * 2000;
  const pozo = Math.max(0, recaudo - coins);
  const repartido = (torneo?.productosPremios || []).reduce(
    (total, p) => total + (Number(p.valorCop) || 0) * (Number(p.cantidad) || 0),
    0
  );
  if (Math.abs(pozo - repartido - (Number(saldoCop) || 0)) > 1) return true;
  return participantes.some((p) => (p.productosPremios || []).some(
    (premio) => /^\d+$/.test(String(premio.puesto)) && Number(premio.puesto) !== numeroPuesto(p.puesto)
  ));
}

const VALOR_CC_COIN = 2000;

// Regla de la tienda: con 4 jugadores (o menos) se premia al top 2 y no hay rifa; de 5 a 7 al top 3,
// de 8 a 13 al top 4 y desde 14 al top 5.
export function puestosQuePremia(numJugadores) {
  if (numJugadores >= 14) return 5;
  if (numJugadores >= 8) return 4;
  if (numJugadores >= 5) return 3;
  return Math.min(2, numJugadores);
}

const JUGADORES_MINIMOS_RIFA = 5;

// Parte del pozo que le corresponde a cada puesto, según cuántos se premian.
const PORCENTAJES_POR_TOP = {
  1: [100],
  2: [65, 35],
  3: [50, 30, 20],
  4: [45, 28, 18, 9],
  5: [40, 25, 16, 12, 7],
};

function jugadoresPremiados(participantes = []) {
  const top = puestosQuePremia(participantes.length);
  return ordenarParticipantesPorPuesto(participantes)
    .filter((jugador) => {
      const puesto = numeroPuesto(jugador.puesto);
      return puesto !== null && puesto <= top;
    })
    .slice(0, top);
}

// Una carpeta es un extra para torneos con buena asistencia: solo se da si, después de pagarla,
// queda al menos un sobre para cada premiado y uno más para que el primero siga por encima.
export function alcanzaParaCarpeta({ numJugadores, disponibleCOP, precioCarpeta, precioSobre }) {
  return disponibleCOP - precioCarpeta >= (puestosQuePremia(numJugadores) + 1) * precioSobre;
}

// Una pieza por jugador en orden de puesto; cuando todos tienen una, la ronda vuelve al primero.
// Devuelve los turnos en que elige cada jugador.
export function repartirPiezas(numJugadores, piezas) {
  const turnos = Array.from({ length: numJugadores }, () => []);
  if (numJugadores > 0) for (let i = 0; i < piezas; i += 1) turnos[i % numJugadores].push(i + 1);
  return turnos;
}

// Primero todos los sobres (de tienda, Winner y Tournament Pack) y después lo demás.
const CATEGORIAS_SOBRE = ['sobres', 'kits de torneo', 'sobres de torneo'];
export const esPremioSobre = (premio) => premio?.divisible !== true
  && CATEGORIAS_SOBRE.includes(String(premio?.categoria || '').trim().toLowerCase());
export const sobresPrimero = (premios) => [...premios].sort((a, b) => Number(esPremioSobre(b)) - Number(esPremioSobre(a)));

// El nombre como se dice en la tienda: EB05, Winner, TP, Nami. El completo queda en el inventario.
export function nombreCorto(premio) {
  const nombre = String(premio?.nombre || '').replace(/\s*\([^)]*Kits[^)]*\)/i, '').trim();
  if (esPremioSobre(premio)) {
    const codigo = nombre.match(/\b(OP|EB|ST|PRB)-?(\d{2})\b/i);
    if (codigo) return `${codigo[1].toUpperCase()}${codigo[2]}`;
  }
  if (/\bwinner\b/i.test(nombre)) return 'Winner';
  if (/^tournament pack\b/i.test(nombre)) return 'TP';
  if (/^caja mini case\b/i.test(nombre)) return 'Mini Case';
  const protectores = nombre.match(/^(\d+) protectores\b/i);
  if (protectores) return `${protectores[1]} protectores`;
  return nombre
    .replace(/\s+(?:(?:OP|EB|ST|PRB)\d{2}|P)-\d{3}$/, '')
    .replace(/, Heroines$/, '')
    .replace(/^Monkey\.D\.\s*/, '')
    .replace(/\s*\([^)]*\)$/, '');
}

// Lo que se lleva un puesto, sobres primero y sin repetir: los EB05 sueltos y los que trae un divisible son "EB05".
export function resumirPremios(premios) {
  const resumen = new Map();
  // Un paquete de 10 protectores se lee "10 protectores", no "1 paquete".
  const unidades = (corto, cantidad) => {
    const paquete = corto.match(/^(\d+) (protectores)$/);
    return paquete ? { corto: paquete[2], cantidad: Number(paquete[1]) * cantidad, fotos: cantidad } : { corto, cantidad };
  };
  for (const premio of sobresPrimero(premios)) {
    const corto = premio.corto || nombreCorto(premio);
    const clave = esPremioSobre(premio) ? corto : premio.id;
    const previo = resumen.get(clave);
    if (previo) previo.cantidad += premio.cantidad;
    else resumen.set(clave, { ...premio, corto });
  }
  return [...resumen.values()].map((p) => ({ ...p, ...unidades(p.corto, p.cantidad) }));
}

// Los sobres que trae un divisible. Se entregan al top como cualquier otro sobre, pero ya están
// pagos con el producto y salen de él, no del inventario de sobres.
export function sobresIncluidos(producto, cantidad = 1) {
  const sobres = new Map();
  for (const pieza of producto?.piezas || []) {
    if (!pieza.sobre) continue;
    const id = `${producto.id}:${pieza.nombre}`;
    const previo = sobres.get(id);
    sobres.set(id, {
      id, nombre: pieza.nombre, categoria: 'Sobres', imagen: pieza.imagen || producto.imagen,
      valorCop: Math.max(0, Number(pieza.valorCop) || 0), stock: (previo?.stock || 0) + cantidad, producto: producto.nombre,
    });
  }
  return [...sobres.values()];
}
export const valorSobresIncluidos = (producto) => sobresIncluidos(producto).reduce((total, x) => total + x.valorCop * x.stock, 0);

// Las demás piezas de un divisible, de la más cara a la más barata; con 2 unidades sale cada una dos veces.
// Sus precios se ajustan para que, con los sobres, sumen el del producto. Sin piezas escritas devuelve [].
export function piezasPorPrecio(producto, cantidad = 1) {
  const piezas = (producto?.piezas || []).filter((pieza) => !pieza.sobre);
  const valor = (pieza) => Math.max(0, Number(pieza.valorCop) || 0);
  const total = piezas.reduce((suma, pieza) => suma + valor(pieza), 0);
  const precio = Math.max(0, (Number(producto?.valorCop) || 0) - valorSobresIncluidos(producto));
  return [...piezas]
    .sort((a, b) => valor(b) - valor(a))
    .map((pieza) => ({ ...pieza, precio: valor(pieza), valorCop: total > 0 ? (valor(pieza) * precio) / total : precio / piezas.length }))
    .flatMap((pieza) => Array(cantidad).fill(pieza));
}

const enteroPositivo = (valor) => Math.max(0, Math.floor(Number(valor) || 0));
const precioDe = (producto) => Math.max(0, Number(producto?.valorCop) || 0);
const stockDe = (producto) => (producto?.stock == null ? Infinity : enteroPositivo(producto.stock));

// Reparte el pozo (recaudo menos CC Coins) entre los premiados.
// - sobres: expansiones elegidas; se alternan hasta gastar el pozo. La primera da el sobre de rifa.
// - productos: [{ producto, cantidad }] adicionales. Las piezas de las carpetas (divisibles) se reparten
//   entre todos los jugadores; los sobres y productos enteros, solo entre los premiados.
// - asignaciones: { idJugador: { idProducto: cantidad } } si el reparto se ajustó a mano; si es
//   null se calcula solo.
export function calcularReparto({
  participantes = [],
  costoInscripcion = 0,
  sobres = [],
  productos = [],
  asignaciones = null,
}) {
  const jugadores = Array.isArray(participantes) ? participantes : [];
  const numJugadores = jugadores.length;
  const totalInscripcionCOP = numJugadores * Math.max(0, Number(costoInscripcion) || 0);
  const totalWins = jugadores.reduce((total, jugador) => total + winsDe(jugador), 0);
  const montoCcCoinsCOP = totalWins * VALOR_CC_COIN;
  const poolRestanteCOP = Math.max(0, totalInscripcionCOP - montoCcCoinsCOP);

  const puestosPremiados = puestosQuePremia(numJugadores);
  const premiados = jugadoresPremiados(jugadores);
  const pesos = (PORCENTAJES_POR_TOP[premiados.length] || []);
  const ocupados = new Set(premiados.map((jugador) => numeroPuesto(jugador.puesto)));
  const puestosSinJugador = Array.from({ length: puestosPremiados }, (_, i) => i + 1)
    .filter((puesto) => !ocupados.has(puesto));

  const premiosPorParticipante = new Map(jugadores.map((jugador) => [jugador.id, []]));
  const productosConfigurados = [];
  const productosSinAsignar = [];
  const usados = new Map();
  // Las piezas les tocan a todos, así que no cuentan para decidir los sobres de cada puesto.
  const valores = premiados.map(() => 0);
  const valorPiezas = new Map();
  let gastado = 0;
  let costoSobresCOP = 0;
  let costoProductosCOP = 0;

  const usar = (producto, cantidad) => {
    const previo = usados.get(producto.id);
    usados.set(producto.id, { producto, cantidad: (previo?.cantidad || 0) + cantidad });
  };
  const libres = (producto) => stockDe(producto) - (usados.get(producto.id)?.cantidad || 0);
  const datosDe = (producto) => ({
    catalogoId: producto.id,
    nombre: producto.nombre,
    categoria: producto.categoria,
    imagen: producto.imagen,
    valorCop: precioDe(producto),
  });
  const sumarA = (lista, datos, cantidad) => {
    const existente = lista.find((x) => x.catalogoId === datos.catalogoId && x.puesto === datos.puesto && !x.divisible);
    if (existente) existente.cantidad += cantidad;
    else lista.push({ ...datos, cantidad });
  };

  const sobresElegidos = sobres.filter((producto) => precioDe(producto) > 0);
  const idsSobres = new Set(sobresElegidos.map((producto) => producto.id));

  const sobreRifa = sobresElegidos[0] || null;
  const precioSobre = precioDe(sobreRifa);
  const sobresRifa = numJugadores >= JUGADORES_MINIMOS_RIFA && sobreRifa
    && poolRestanteCOP >= precioSobre && stockDe(sobreRifa) >= 1 ? 1 : 0;
  if (sobresRifa) {
    usar(sobreRifa, 1);
    gastado += precioSobre;
  }

  const sobresPorPuesto = {};
  const entregar = (indice, producto, cantidad) => {
    const jugador = premiados[indice];
    const puesto = String(numeroPuesto(jugador.puesto));
    const costo = precioDe(producto) * cantidad;
    sumarA(premiosPorParticipante.get(jugador.id), { ...datosDe(producto), id: `${producto.id}-${puesto}`, puesto }, cantidad);
    // Los sobres de un divisible ya salen del inventario con él.
    if (!idsIncluidos.has(producto.id)) {
      sumarA(productosConfigurados, { ...datosDe(producto), id: `reparto-${producto.id}-${puesto}`, puesto }, cantidad);
    }
    if (idsSobres.has(producto.id) || idsIncluidos.has(producto.id)) sobresPorPuesto[puesto] = (sobresPorPuesto[puesto] || 0) + cantidad;
    usar(producto, cantidad);
    valores[indice] += costo;
    gastado += costo;
    if (idsSobres.has(producto.id)) costoSobresCOP += costo;
    else costoProductosCOP += costo;
  };

  let objetivos = [];
  // Al que más le falte para su parte, sin que nadie supere al puesto de arriba.
  const siguientePuesto = (precio) => {
    let mejor = -1;
    objetivos.forEach((objetivo, i) => {
      if (i > 0 && valores[i] + precio > valores[i - 1]) return;
      // Entre el 1° y el 2° siempre queda diferencia.
      if (i === 1 && valores[0] - (valores[1] + precio) < precio / 2) return;
      if (mejor === -1 || objetivo - valores[i] > objetivos[mejor] - valores[mejor]) mejor = i;
    });
    return mejor;
  };

  const elegidos = productos
    .map(({ producto, cantidad }) => ({ producto, cantidad: enteroPositivo(cantidad) }))
    .filter(({ producto, cantidad }) => producto && cantidad > 0 && precioDe(producto) > 0);

  const incluidos = [];
  const piezasElegidas = [];
  const enOrden = ordenarParticipantesPorPuesto(jugadores);
  const darPiezas = (piezas, alJugador) => repartirPiezas(enOrden.length, piezas).forEach((picks, i) => {
    if (picks.length === 0) return;
    const jugador = enOrden[i];
    const puesto = numeroPuesto(jugador.puesto);
    const valor = alJugador(premiosPorParticipante.get(jugador.id), picks, puesto ? String(puesto) : 'participante');
    valorPiezas.set(jugador.id, (valorPiezas.get(jugador.id) || 0) + valor);
  });

  for (const { producto, cantidad } of elegidos.filter((x) => x.producto.divisible === true)) {
    const conNombre = producto.piezas?.length > 0;
    const partes = conNombre ? producto.piezas.length : Number(producto.partes);
    if (!Number.isInteger(partes) || partes < 2) {
      throw new Error(`El producto divisible "${producto.nombre}" debe tener al menos 2 partes.`);
    }
    const costo = precioDe(producto) * cantidad;
    if (premiados.length === 0 || (!asignaciones && gastado + costo > poolRestanteCOP)) {
      productosSinAsignar.push({ id: producto.id, nombre: producto.nombre, cantidad });
      continue;
    }
    const sobresDentro = sobresIncluidos(producto, cantidad);
    incluidos.push(...sobresDentro);
    if (conNombre) {
      piezasElegidas.push(...piezasPorPrecio(producto, cantidad).map((pieza) => ({ producto, partes, pieza })));
    } else {
      darPiezas(partes * cantidad, (premios, picks, puesto) => {
        premios.push({ ...datosDe(producto), id: `${producto.id}-piezas`, cantidad: picks.length, puesto, divisible: true, partes, picks });
        return (precioDe(producto) / partes) * picks.length;
      });
    }
    productosConfigurados.push({
      ...datosDe(producto),
      id: `reparto-${producto.id}`,
      cantidad,
      puesto: 'divisible',
      divisible: true,
      partes,
      // Con los precios del momento, para que un reparto guardado no cambie después.
      ...(conNombre ? { piezas: producto.piezas } : {}),
    });
    usar(producto, cantidad);
    // Los sobres que trae se suman al entregarlos.
    const costoSobres = sobresDentro.reduce((total, x) => total + x.valorCop * x.stock, 0);
    gastado += costo - costoSobres;
    costoProductosCOP += costo - costoSobres;
  }

  // Las piezas de todos los divisibles van en una sola fila, de la más cara a la más barata.
  piezasElegidas.sort((a, b) => b.pieza.precio - a.pieza.precio);
  darPiezas(piezasElegidas.length, (premios, picks, puesto) => picks.reduce((total, pick) => {
    const { producto, partes, pieza } = piezasElegidas[pick - 1];
    const igual = premios.find((x) => x.pieza && x.catalogoId === producto.id && x.nombre === pieza.nombre);
    if (igual) {
      igual.cantidad += 1;
      igual.picks.push(pick);
    } else {
      premios.push({
        ...datosDe(producto),
        id: `${producto.id}-pieza-${pick}`,
        nombre: pieza.nombre,
        imagen: pieza.imagen || producto.imagen,
        valorCop: Math.round(pieza.valorCop),
        cantidad: 1,
        puesto,
        divisible: true,
        partes,
        picks: [pick],
        pieza: true,
        producto: producto.nombre,
      });
    }
    return total + pieza.valorCop;
  }, 0));
  const idsIncluidos = new Set(incluidos.map((x) => x.id));

  objetivos = pesos.map((peso) => ((poolRestanteCOP - gastado) * peso) / 100);
  const enteros = elegidos.filter((x) => x.producto.divisible !== true && !idsSobres.has(x.producto.id));
  if (asignaciones) {
    const disponibles = [...incluidos, ...sobresElegidos, ...enteros.map((x) => x.producto)];
    premiados.forEach((jugador, i) => {
      for (const producto of disponibles) {
        const cantidad = enteroPositivo(asignaciones[jugador.id]?.[producto.id]);
        if (cantidad > 0) entregar(i, producto, cantidad);
      }
    });
  } else {
    for (const sobre of incluidos) for (let i = 0; i < sobre.stock; i += 1) entregar(siguientePuesto(precioDe(sobre)), sobre, 1);
    enteros.sort((a, b) => precioDe(b.producto) - precioDe(a.producto));
    for (const { producto, cantidad } of enteros) {
      for (let unidad = 0; unidad < cantidad; unidad += 1) {
        const indice = gastado + precioDe(producto) <= poolRestanteCOP ? siguientePuesto(precioDe(producto)) : -1;
        if (indice === -1) {
          productosSinAsignar.push({ id: producto.id, nombre: producto.nombre, cantidad: cantidad - unidad });
          break;
        }
        entregar(indice, producto, 1);
      }
    }
    // Se aparta un sobre (el más barato) para cada premiado que siga sin nada, siempre que
    // alcance para eso y además el primero quede por encima.
    const disponibles = () => sobresElegidos
      .filter((p) => gastado + precioDe(p) <= poolRestanteCOP && libres(p) >= 1)
      .sort((a, b) => precioDe(a) - precioDe(b));
    const unidadesRestantes = () => {
      const baratos = disponibles();
      if (baratos.length === 0) return 0;
      return Math.min(
        Math.floor((poolRestanteCOP - gastado) / precioDe(baratos[0])),
        baratos.reduce((total, p) => total + libres(p), 0)
      );
    };
    const sinPremio = () => valores.flatMap((valor, i) => (valor === 0 ? [i] : []));
    const alcanzaParaTodos = unidadesRestantes() > sinPremio().length;

    let turno = 0;
    let fallidos = 0;
    while (premiados.length > 0 && fallidos < sobresElegidos.length) {
      const vacios = sinPremio();
      if (alcanzaParaTodos && vacios.length > 0 && unidadesRestantes() <= vacios.length && disponibles().length > 0) {
        entregar(vacios[0], disponibles()[0], 1);
        continue;
      }
      const producto = sobresElegidos[turno % sobresElegidos.length];
      turno += 1;
      if (gastado + precioDe(producto) > poolRestanteCOP || libres(producto) < 1) {
        fallidos += 1;
        continue;
      }
      fallidos = 0;
      entregar(siguientePuesto(precioDe(producto)), producto, 1);
    }
  }

  if (sobresRifa) {
    productosConfigurados.push({
      ...datosDe(sobreRifa),
      id: `reparto-rifa-${sobreRifa.id}`,
      nombre: `${sobreRifa.nombre} (Rifa)`,
      cantidad: 1,
      puesto: 'rifa',
    });
  }

  const diferencia = Math.round(poolRestanteCOP - gastado);
  return {
    numJugadores,
    totalInscripcionCOP,
    totalWins,
    montoCcCoinsCOP,
    poolRestanteCOP,
    puestosPremiados,
    puestosSinJugador,
    premiados,
    valorPorPremiado: premiados.map((jugador, i) => valores[i] + (valorPiezas.get(jugador.id) || 0)),
    precioSobre,
    sobresRifa,
    sobresPorPuesto,
    totalSobresTienda: Object.values(sobresPorPuesto).reduce((total, cantidad) => total + cantidad, 0) + sobresRifa,
    costoProductosCOP,
    costoSobresCOP,
    saldoRestanteCOP: Math.max(0, diferencia),
    faltanteCOP: Math.max(0, -diferencia),
    sinStock: [...usados.values()]
      .filter(({ producto, cantidad }) => cantidad > stockDe(producto))
      .map(({ producto, cantidad }) => ({ id: producto.id, nombre: producto.nombre, necesarios: cantidad, stock: stockDe(producto) })),
    productosConfigurados,
    productosSinAsignar,
    sobresIncluidos: incluidos,
    premiosPorParticipante,
  };
}

// Cantidades de sobres y productos enteros por jugador, para ajustar a mano un reparto existente.
export function asignacionesDesdePremios(premiosPorJugador) {
  const asignaciones = {};
  for (const [jugadorId, premios] of premiosPorJugador) {
    for (const premio of premios || []) {
      if (premio.divisible === true || premio.puesto === 'rifa' || !(Number(premio.valorCop) > 0)) continue;
      const id = premio.catalogoId || premio.id;
      asignaciones[jugadorId] ??= {};
      asignaciones[jugadorId][id] = (asignaciones[jugadorId][id] || 0) + enteroPositivo(premio.cantidad);
    }
  }
  return asignaciones;
}
