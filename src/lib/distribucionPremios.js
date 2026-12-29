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

export function repartirPicksDivisibles(participantes, partes) {
  if (!Number.isInteger(partes) || partes < 2) {
    throw new Error('Un producto divisible debe tener al menos 2 partes enteras.');
  }
  if (!Array.isArray(participantes) || participantes.length === 0) return new Map();

  const jugadoresOrdenados = ordenarParticipantesPorPuesto(participantes);

  const picksPorJugador = new Map();
  for (let indicePick = 0; indicePick < partes; indicePick += 1) {
    const jugador = jugadoresOrdenados[indicePick % jugadoresOrdenados.length];
    const picks = picksPorJugador.get(jugador.id) || [];
    picks.push(indicePick + 1);
    picksPorJugador.set(jugador.id, picks);
  }
  return picksPorJugador;
}

export function formatearPicks(picks) {
  if (picks.length === 0) return '';
  if (picks.length === 1) return String(picks[0]);
  return `${picks.slice(0, -1).join(', ')} y ${picks[picks.length - 1]}`;
}

// Texto de un premio. De una caja divisible cada jugador recibe piezas, no la caja completa.
export function describirPremio(premio) {
  const nombre = premio?.nombre || 'Premio';
  const cantidad = Math.max(1, Number(premio?.cantidad) || 1);
  if (premio?.divisible !== true) return `${cantidad}x ${nombre}`;

  const picks = Array.isArray(premio.picks) ? premio.picks : [];
  const piezas = picks.length || cantidad;
  const detalle = picks.length > 0 ? ` (${picks.length === 1 ? 'pick' : 'picks'} ${formatearPicks(picks)})` : '';
  return `${piezas} ${piezas === 1 ? 'pieza' : 'piezas'} de ${nombre}${detalle}`;
}

export function etiquetaPuesto(puesto) {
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

// Kits de Bandai: 1 sobre Winner para el primer lugar y 1 Tournament Pack para cada jugador.
// No consumen el pozo. Si no alcanza el stock, el kit no se incluye y se avisa.
export function kitsParaTorneo(catalogo, juego, participantes) {
  const numJugadores = participantes?.length || 0;
  const productos = [];
  const avisos = [];
  const buscar = (categoria) => (catalogo || []).find(
    (producto) => normalizar(producto.categoria) === categoria && normalizar(producto.juego) === normalizar(juego)
  );
  const agregar = (producto, puesto, necesarios) => {
    if (!producto || necesarios === 0) return;
    if (Number(producto.stock) < necesarios) {
      avisos.push(`${producto.nombre}: se necesitan ${necesarios} y hay ${Number(producto.stock) || 0}`);
      return;
    }
    productos.push({
      id: `kit-${producto.id}`,
      catalogoId: producto.id,
      nombre: producto.nombre,
      categoria: producto.categoria,
      imagen: producto.imagen,
      cantidad: 1,
      puesto,
      valorCop: 0,
    });
  };
  agregar(buscar('kits de torneo'), '1', (participantes || []).filter((p) => numeroPuesto(p.puesto) === 1).length);
  agregar(buscar('sobres de torneo'), 'todos', numJugadores);
  return { productos, avisos };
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

const PORCENTAJES_PREMIO = {
  top4: [45, 28, 18, 9],
  top5: [40, 25, 16, 12, 7],
  top6: [38, 22, 15, 12, 8, 5],
};

function puestoMaximoPremiado(numJugadores) {
  if (numJugadores > 12) return numJugadores >= 16 ? 6 : 5;
  return Math.min(4, numJugadores);
}

function porcentajesParaTorneo(numJugadores) {
  if (numJugadores >= 16) return PORCENTAJES_PREMIO.top6;
  if (numJugadores > 12) return PORCENTAJES_PREMIO.top5;
  return PORCENTAJES_PREMIO.top4;
}

export function calcularReparticionPersonalizada({
  participantes = [],
  productosSeleccionados = [],
  productoSobre = null,
  costoInscripcion = 0,
  valorPorWinCcCoin = 2000,
}) {
  const jugadores = Array.isArray(participantes) ? participantes : [];
  const numJugadores = jugadores.length;
  const jugadoresOrdenados = ordenarParticipantesPorPuesto(jugadores);
  const costo = Math.max(0, Number(costoInscripcion) || 0);
  const totalInscripcionCOP = numJugadores * costo;
  const totalWins = jugadores.reduce((total, jugador) => total + winsDe(jugador), 0);
  const montoCcCoinsCOP = totalWins * valorPorWinCcCoin;
  const poolRestanteCOP = Math.max(0, totalInscripcionCOP - montoCcCoinsCOP);
  const precioSobre = Math.max(0, Number(productoSobre?.valorCop) || 0);
  // Si se conoce el stock del sobre, nunca se reparten más de los que hay.
  const stockSobre = productoSobre?.stock == null ? Infinity : Math.max(0, Math.floor(Number(productoSobre.stock) || 0));
  const sobresRifa = numJugadores >= 5 && precioSobre > 0 && poolRestanteCOP >= precioSobre && stockSobre >= 1 ? 1 : 0;
  let sobresDisponibles = stockSobre - sobresRifa;
  const presupuestoPremios = poolRestanteCOP - sobresRifa * precioSobre;
  const puestosPremiados = puestoMaximoPremiado(numJugadores);
  const pesos = porcentajesParaTorneo(numJugadores).slice(0, puestosPremiados);
  const participantesPorPuesto = new Map();
  for (const jugador of jugadores) {
    const puesto = numeroPuesto(jugador.puesto);
    if (!puesto || puesto > puestosPremiados) continue;
    const grupo = participantesPorPuesto.get(puesto) || [];
    grupo.push(jugador);
    participantesPorPuesto.set(puesto, grupo);
  }
  for (const grupo of participantesPorPuesto.values()) {
    grupo.sort((a, b) => winsDe(b) - winsDe(a) || String(a.id).localeCompare(String(b.id)));
  }
  const puestosSinJugador = pesos.map((_, indice) => indice + 1).filter((puesto) => !participantesPorPuesto.has(puesto));
  const pesosActivos = pesos
    .map((peso, indice) => ({ puesto: indice + 1, peso }))
    .filter(({ puesto }) => participantesPorPuesto.has(puesto));
  const sumaPesos = pesosActivos.reduce((total, entrada) => total + entrada.peso, 0);
  const presupuestoPorPuesto = new Map(
    pesosActivos.map(({ puesto, peso }) => [
      puesto,
      sumaPesos > 0 ? (presupuestoPremios * peso) / sumaPesos : 0,
    ])
  );

  const premiosPorParticipante = new Map(jugadores.map((jugador) => [jugador.id, []]));
  const productosConfigurados = [];
  const productosSinAsignar = [];
  const presupuestoDisponible = new Map(presupuestoPorPuesto);
  const costoPorPuesto = new Map([...presupuestoPorPuesto.keys()].map((puesto) => [puesto, 0]));
  const cantidadPorPuesto = new Map([...presupuestoPorPuesto.keys()].map((puesto) => [puesto, 0]));
  let costoProductosCOP = 0;

  const agregarPremio = (jugador, producto, cantidad, puesto, extras = {}) => {
    if (!jugador || cantidad <= 0) return;
    const premios = premiosPorParticipante.get(jugador.id);
    const existente = premios.find(
      (premio) => premio.catalogoId === producto.id && premio.puesto === String(puesto)
    );
    if (existente) {
      existente.cantidad += cantidad;
      if (extras.picks) existente.picks = [...(existente.picks || []), ...extras.picks];
    } else {
      premios.push({
        id: `${producto.id}-${puesto}-${premios.length}`,
        catalogoId: producto.id,
        nombre: producto.nombre,
        categoria: producto.categoria,
        imagen: producto.imagen,
        cantidad,
        puesto: String(puesto),
        valorCop: Number(producto.valorCop) || 0,
        ...extras,
      });
    }
  };

  const jugadorParaPuesto = (puesto, indice) => {
    const grupo = participantesPorPuesto.get(puesto) || [];
    return grupo.length > 0 ? grupo[indice % grupo.length] : null;
  };
  const descontarCostoProporcional = (costo) => {
    if (costo <= 1e-7) return true;
    const totalDisponible = [...presupuestoDisponible.values()].reduce((total, disponible) => total + disponible, 0);
    if (totalDisponible + 1e-7 < costo) return false;

    let descontado = 0;
    const puestos = [...presupuestoDisponible.entries()];
    puestos.forEach(([puesto, disponible], indice) => {
      const esUltimo = indice === puestos.length - 1;
      const parte = esUltimo
        ? Math.min(disponible, costo - descontado)
        : Math.min(disponible, costo * (disponible / totalDisponible));
      presupuestoDisponible.set(puesto, Math.max(0, disponible - parte));
      costoPorPuesto.set(puesto, costoPorPuesto.get(puesto) + parte);
      descontado += parte;
    });

    let faltante = Math.max(0, costo - descontado);
    for (const [puesto, disponible] of presupuestoDisponible) {
      if (faltante <= 1e-7) break;
      const parte = Math.min(disponible, faltante);
      presupuestoDisponible.set(puesto, disponible - parte);
      costoPorPuesto.set(puesto, costoPorPuesto.get(puesto) + parte);
      faltante -= parte;
    }
    return faltante <= 1e-7;
  };
  // El puesto que recibe el premio lo paga primero con su propio saldo y los demás
  // completan lo que falte. Así un mismo puesto no se queda con todos los sobrantes.
  const cobrarAPuesto = (puesto, costo) => {
    const totalDisponible = [...presupuestoDisponible.values()].reduce((total, disponible) => total + disponible, 0);
    if (totalDisponible + 1e-7 < costo) return false;
    const propio = Math.min(presupuestoDisponible.get(puesto), costo);
    presupuestoDisponible.set(puesto, presupuestoDisponible.get(puesto) - propio);
    costoPorPuesto.set(puesto, costoPorPuesto.get(puesto) + propio);
    return descontarCostoProporcional(costo - propio);
  };

  for (const seleccionado of productosSeleccionados) {
    const producto = seleccionado.producto;
    const cantidad = Math.max(0, Math.floor(Number(seleccionado.cantidad) || 0));
    const precio = Math.max(0, Number(producto?.valorCop) || 0);
    if (!producto || cantidad === 0 || precio === 0) continue;

    for (let copia = 0; copia < cantidad; copia += 1) {
      if (producto.divisible === true) {
        const partes = Number(producto.partes);
        if (!Number.isInteger(partes) || partes < 2) {
          throw new Error(`El producto divisible "${producto.nombre}" debe tener al menos 2 partes.`);
        }
        if (!descontarCostoProporcional(precio)) {
          productosSinAsignar.push({ id: producto.id, nombre: producto.nombre, cantidad: 1 });
          continue;
        }

        const partesPorPuesto = new Map();
        for (let parte = 1; parte <= partes; parte += 1) {
          const indiceJugador = copia * partes + parte - 1;
          const jugador = jugadoresOrdenados[indiceJugador % jugadoresOrdenados.length];
          const puesto = numeroPuesto(jugador.puesto);
          const puestoPremio = puesto ? String(puesto) : "participante";
          agregarPremio(jugador, producto, 1, puestoPremio, {
            divisible: true,
            partes,
            picks: [indiceJugador + 1],
          });
          if (puesto && cantidadPorPuesto.has(puesto)) {
            cantidadPorPuesto.set(puesto, cantidadPorPuesto.get(puesto) + 1);
          }
          const llavePuesto = puesto ? String(puesto) : "sin puesto";
          partesPorPuesto.set(llavePuesto, (partesPorPuesto.get(llavePuesto) || 0) + 1);
        }
        costoProductosCOP += precio;
        productosConfigurados.push({
          id: `reparto-${producto.id}-${productosConfigurados.length}`,
          catalogoId: producto.id,
          nombre: producto.nombre,
          categoria: producto.categoria,
          imagen: producto.imagen,
          cantidad: 1,
          puesto: 'divisible',
          valorCop: precio,
          divisible: true,
          partes,
          repartoPorPuesto: Object.fromEntries(partesPorPuesto),
        });
        continue;
      }

      let puesto = [...presupuestoDisponible.keys()].find(
        (actual) => presupuestoDisponible.get(actual) + 1e-7 >= precio
      );
      let costoCompartido = false;
      if (!puesto) {
        const totalDisponible = [...presupuestoDisponible.values()]
          .reduce((total, disponible) => total + disponible, 0);
        const puestoConMayorSaldo = [...presupuestoDisponible.entries()]
          .sort((a, b) => b[1] - a[1])[0]?.[0];
        const jugadorCandidato = puestoConMayorSaldo
          ? jugadorParaPuesto(puestoConMayorSaldo, cantidadPorPuesto.get(puestoConMayorSaldo))
          : null;
        if (
          totalDisponible + 1e-7 >= precio
          && jugadorCandidato
          && cobrarAPuesto(puestoConMayorSaldo, precio)
        ) {
          puesto = puestoConMayorSaldo;
          costoCompartido = true;
        }
      }
      const jugador = puesto ? jugadorParaPuesto(puesto, cantidadPorPuesto.get(puesto)) : null;
      if (!puesto || !jugador) {
        productosSinAsignar.push({ id: producto.id, nombre: producto.nombre, cantidad: 1 });
        continue;
      }

      if (!costoCompartido) {
        presupuestoDisponible.set(puesto, presupuestoDisponible.get(puesto) - precio);
        costoPorPuesto.set(puesto, costoPorPuesto.get(puesto) + precio);
      }
      cantidadPorPuesto.set(puesto, cantidadPorPuesto.get(puesto) + 1);
      costoProductosCOP += precio;
      agregarPremio(jugador, producto, 1, puesto);
      productosConfigurados.push({
        id: `reparto-${producto.id}-${productosConfigurados.length}`,
        catalogoId: producto.id,
        nombre: producto.nombre,
        categoria: producto.categoria,
        imagen: producto.imagen,
        cantidad: 1,
        puesto: String(puesto),
        valorCop: precio,
      });
    }
  }

  const sobresPorPuesto = {};
  const sobresConfigurados = [];
  let costoSobresCOP = 0;
  if (productoSobre && precioSobre > 0) {
    for (const [puesto, presupuesto] of presupuestoDisponible) {
      const cantidad = Math.min(sobresDisponibles, Math.floor((presupuesto + 1e-7) / precioSobre));
      if (cantidad <= 0) continue;
      const indiceInicial = cantidadPorPuesto.get(puesto);
      if (!jugadorParaPuesto(puesto, indiceInicial)) continue;
      sobresPorPuesto[puesto] = cantidad;
      sobresDisponibles -= cantidad;
      for (let sobre = 0; sobre < cantidad; sobre += 1) {
        const indice = cantidadPorPuesto.get(puesto);
        const jugador = jugadorParaPuesto(puesto, indice);
        agregarPremio(jugador, productoSobre, 1, puesto);
        cantidadPorPuesto.set(puesto, indice + 1);
      }
      sobresConfigurados.push({
        id: `reparto-sobres-${productoSobre.id}-${puesto}`,
        catalogoId: productoSobre.id,
        nombre: productoSobre.nombre,
        categoria: productoSobre.categoria,
        imagen: productoSobre.imagen,
        cantidad,
        puesto: String(puesto),
        valorCop: precioSobre,
      });
      const costoPuesto = cantidad * precioSobre;
      presupuestoDisponible.set(puesto, presupuesto - costoPuesto);
      costoPorPuesto.set(puesto, costoPorPuesto.get(puesto) + costoPuesto);
      costoSobresCOP += costoPuesto;
    }

    const saldoPorPuestos = [...presupuestoDisponible.values()]
      .reduce((total, disponible) => total + disponible, 0);
    const sobresAdicionales = Math.min(sobresDisponibles, Math.floor((saldoPorPuestos + 1e-7) / precioSobre));
    for (let indice = 0; indice < sobresAdicionales; indice += 1) {
      const puesto = [...presupuestoDisponible.entries()]
        .sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!puesto || !cobrarAPuesto(puesto, precioSobre)) break;

      const jugador = jugadorParaPuesto(puesto, cantidadPorPuesto.get(puesto));
      if (!jugador) break;
      agregarPremio(jugador, productoSobre, 1, puesto);
      cantidadPorPuesto.set(puesto, cantidadPorPuesto.get(puesto) + 1);
      sobresPorPuesto[puesto] = (sobresPorPuesto[puesto] || 0) + 1;
      const configuracionExistente = sobresConfigurados.find(
        (producto) => producto.puesto === String(puesto)
      );
      if (configuracionExistente) {
        configuracionExistente.cantidad += 1;
      } else {
        sobresConfigurados.push({
          id: `reparto-sobres-${productoSobre.id}-${puesto}`,
          catalogoId: productoSobre.id,
          nombre: productoSobre.nombre,
          categoria: productoSobre.categoria,
          imagen: productoSobre.imagen,
          cantidad: 1,
          puesto: String(puesto),
          valorCop: precioSobre,
        });
      }
      costoSobresCOP += precioSobre;
    }
  }
  productosConfigurados.push(...sobresConfigurados);

  if (sobresRifa > 0 && productoSobre) {
    productosConfigurados.push({
      id: `reparto-rifa-${productoSobre.id}`,
      catalogoId: productoSobre.id,
      nombre: `${productoSobre.nombre} (Rifa)`,
      categoria: productoSobre.categoria,
      imagen: productoSobre.imagen,
      cantidad: sobresRifa,
      puesto: 'rifa',
      valorCop: precioSobre,
    });
  }

  const saldoRestanteCOP = Math.max(
    0,
    Math.round(poolRestanteCOP - costoProductosCOP - costoSobresCOP - sobresRifa * precioSobre)
  );

  return {
    numJugadores,
    totalInscripcionCOP,
    totalWins,
    montoCcCoinsCOP,
    poolRestanteCOP,
    presupuestoPremios,
    precioSobre,
    sobresRifa,
    sobresPorPuesto,
    totalSobresTienda: Object.values(sobresPorPuesto).reduce((total, cantidad) => total + cantidad, 0) + sobresRifa,
    puestosPremiados,
    puestosSinJugador,
    presupuestoPorPuesto: Object.fromEntries(presupuestoPorPuesto),
    costoPorPuesto: Object.fromEntries(costoPorPuesto),
    costoProductosCOP,
    costoSobresCOP,
    saldoRestanteCOP,
    productosConfigurados,
    productosSinAsignar,
    premiosPorParticipante,
  };
}
