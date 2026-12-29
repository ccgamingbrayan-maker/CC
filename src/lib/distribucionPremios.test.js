import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calcularReparticionPersonalizada,
  formatearPicks,
  ordenarParticipantesPorPuesto,
  repartirPicksDivisibles,
  seleccionarSobreBase,
} from './distribucionPremios.js';

test('ordena por puesto, desempata por wins y deja puestos vacíos al final', () => {
  const jugadores = [
    { id: 'sin-puesto-ganador', puesto: 'Participante', wins: 9 },
    { id: 'segundo', puesto: '2', wins: 2 },
    { id: 'primero-menos-wins', puesto: '1', wins: 1 },
    { id: 'primero-mas-wins', puesto: '1', wins: 3 },
    { id: 'sin-puesto', puesto: '', wins: 0 },
  ];

  const picks = repartirPicksDivisibles(jugadores, 5);

  assert.deepEqual([...picks.entries()], [
    ['primero-mas-wins', [1]],
    ['primero-menos-wins', [2]],
    ['segundo', [3]],
    ['sin-puesto-ganador', [4]],
    ['sin-puesto', [5]],
  ]);
});

test('reparte en round-robin y reinicia al llegar al último jugador', () => {
  const jugadores = [
    { id: 'primero', puesto: '1', wins: 4 },
    { id: 'segundo', puesto: '2', wins: 3 },
    { id: 'tercero', puesto: '3', wins: 2 },
  ];

  const picks = repartirPicksDivisibles(jugadores, 8);

  assert.deepEqual([...picks.entries()], [
    ['primero', [1, 4, 7]],
    ['segundo', [2, 5, 8]],
    ['tercero', [3, 6]],
  ]);
  assert.equal(formatearPicks(picks.get('segundo')), '2, 5 y 8');
});

test('rechaza número de partes inválido', () => {
  assert.throws(() => repartirPicksDivisibles([{ id: 'p1', puesto: '1' }], 1), /al menos 2 partes enteras/);
});

test('elige el sobre de precio unitario más cercano cuando no hay base seleccionada', () => {
  const catalogo = [
    { id: 'box', categoria: 'Sobres', juego: 'One Piece TCG', valorCop: 120000, divisible: true },
    { id: 'premium-box', categoria: 'Sobres', juego: 'One Piece TCG', valorCop: 120000 },
    { id: 'eb05', categoria: ' sobres ', juego: 'One Piece TCG', valorCop: 22000 },
    { id: 'riftbound', categoria: 'Sobres', juego: 'Riftbound TCG', valorCop: 21000 },
  ];

  assert.equal(seleccionarSobreBase(catalogo, null, 'One Piece TCG').id, 'eb05');
  assert.equal(seleccionarSobreBase(catalogo, 'premium-box', 'One Piece TCG').id, 'eb05');
  assert.equal(seleccionarSobreBase(catalogo, 'box', 'One Piece TCG').id, 'eb05');
});

test('reserva la rifa desde cinco jugadores y deja el efectivo incompleto en saldo', () => {
  const participantes = Array.from({ length: 12 }, (_, indice) => ({
    id: `p${indice + 1}`,
    puesto: String(indice + 1),
    wins: 2,
  }));
  const reparto = calcularReparticionPersonalizada({
    participantes,
    costoInscripcion: 27000,
    productoSobre: { id: 'eb05', nombre: 'Sobre EB05', categoria: 'Sobres', valorCop: 22000 },
    productosSeleccionados: [
      { producto: { id: 'binder', nombre: 'Carpeta', categoria: 'Accesorios', valorCop: 100000 }, cantidad: 1 },
    ],
  });

  assert.equal(reparto.totalInscripcionCOP, 324000);
  assert.equal(reparto.montoCcCoinsCOP, 48000);
  assert.equal(reparto.poolRestanteCOP, 276000);
  assert.equal(reparto.sobresRifa, 1);
  assert.equal(reparto.costoProductosCOP, 100000);
  assert.equal(reparto.saldoRestanteCOP, 0);
  assert.equal(reparto.productosConfigurados.find((producto) => producto.puesto === 'rifa').cantidad, 1);
  assert.ok(reparto.premiosPorParticipante.get('p1').some((premio) => premio.catalogoId === 'binder'));
});

test('no reserva rifa en torneos de cuatro participantes y no fuerza premios sobre el presupuesto', () => {
  const participantes = Array.from({ length: 4 }, (_, indice) => ({
    id: `p${indice + 1}`,
    puesto: String(indice + 1),
    wins: 1,
  }));
  const reparto = calcularReparticionPersonalizada({
    participantes,
    costoInscripcion: 27000,
    productoSobre: { id: 'eb05', nombre: 'Sobre EB05', categoria: 'Sobres', valorCop: 22000 },
    productosSeleccionados: [
      { producto: { id: 'box', nombre: 'Caja', categoria: 'Cajas', valorCop: 200000 }, cantidad: 1 },
    ],
  });

  assert.equal(reparto.sobresRifa, 0);
  assert.equal(reparto.productosSinAsignar.length, 1);
  assert.equal(reparto.costoProductosCOP, 0);
  assert.equal(reparto.saldoRestanteCOP, 12000);
});

test('divide un producto entre participantes y cuenta una unidad de stock', () => {
  const participantes = Array.from({ length: 4 }, (_, indice) => ({
    id: `p${indice + 1}`,
    puesto: String(indice + 1),
    wins: 0,
  }));
  const reparto = calcularReparticionPersonalizada({
    participantes,
    costoInscripcion: 25000,
    productoSobre: { id: 'eb05', nombre: 'Sobre EB05', categoria: 'Sobres', valorCop: 20000 },
    productosSeleccionados: [
      {
        producto: { id: 'carpeta', nombre: 'Carpeta', categoria: 'Accesorios', valorCop: 40000, divisible: true, partes: 4 },
        cantidad: 1,
      },
    ],
  });

  assert.equal(reparto.productosConfigurados.find((producto) => producto.catalogoId === 'carpeta').cantidad, 1);
  assert.equal(
    [...reparto.premiosPorParticipante.values()].flat()
      .filter((premio) => premio.catalogoId === 'carpeta')
      .reduce((total, premio) => total + premio.cantidad, 0),
    4
  );
  assert.deepEqual(
    [...reparto.premiosPorParticipante.values()].map((premios) => (
      premios.find((premio) => premio.catalogoId === 'carpeta')?.cantidad || 0
    )),
    [1, 1, 1, 1]
  );
  assert.equal(reparto.costoProductosCOP, 40000);
});

test('distribuye las partes divisibles a todos por puesto y solo repite al completar la ronda', () => {
  const participantes = Array.from({ length: 12 }, (_, indice) => ({
    id: `p${indice + 1}`,
    nombre: `Jugador ${indice + 1}`,
    puesto: String(indice + 1),
    wins: 1,
  }));
  const reparto = calcularReparticionPersonalizada({
    participantes,
    costoInscripcion: 27000,
    productoSobre: { id: 'eb05', nombre: 'Sobre EB05', categoria: 'Sobres', valorCop: 21000 },
    productosSeleccionados: [
      {
        producto: { id: 'box', nombre: 'Premium Collection', categoria: 'Sobres', valorCop: 140000, divisible: true, partes: 14 },
        cantidad: 1,
      },
    ],
  });

  const cantidades = participantes.map((jugador) => (
    reparto.premiosPorParticipante.get(jugador.id)
      .filter((premio) => premio.catalogoId === 'box')
      .reduce((total, premio) => total + premio.cantidad, 0)
  ));
  assert.deepEqual(cantidades, [2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(
    reparto.premiosPorParticipante.get('p1').find((premio) => premio.catalogoId === 'box').picks,
    [1, 13]
  );
  assert.deepEqual(
    ordenarParticipantesPorPuesto(participantes).map((jugador) => jugador.id),
    participantes.map((jugador) => jugador.id)
  );
  assert.deepEqual(
    reparto.productosConfigurados.find((producto) => producto.catalogoId === 'box').repartoPorPuesto,
    { 1: 2, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1 }
  );
});

test('usa el saldo combinado de los puestos para asignar otro sobre antes de dejarlo en caja', () => {
  const participantes = Array.from({ length: 12 }, (_, indice) => ({
    id: `p${indice + 1}`,
    puesto: String(indice + 1),
    wins: 2,
  }));
  const reparto = calcularReparticionPersonalizada({
    participantes,
    costoInscripcion: 26000,
    productoSobre: { id: 'eb05', nombre: 'Sobre EB05', categoria: 'Sobres', valorCop: 21000 },
    productosSeleccionados: [
      {
        producto: { id: 'box', nombre: 'Premium Collection', categoria: 'Sobres', valorCop: 120000, divisible: true, partes: 12 },
        cantidad: 1,
      },
    ],
  });

  assert.equal(reparto.poolRestanteCOP, 264000);
  assert.equal(reparto.montoCcCoinsCOP, 48000);
  assert.equal(Object.values(reparto.sobresPorPuesto).reduce((total, cantidad) => total + cantidad, 0), 5);
  assert.equal(reparto.costoSobresCOP, 105000);
  assert.equal(reparto.saldoRestanteCOP, 18000);
});

test('asigna sobres manuales con el saldo combinado aunque ningún puesto alcance el precio individual', () => {
  const participantes = Array.from({ length: 12 }, (_, indice) => ({
    id: `p${indice + 1}`,
    puesto: String(indice + 1),
    wins: 2,
  }));
  const reparto = calcularReparticionPersonalizada({
    participantes,
    costoInscripcion: 26000,
    productosSeleccionados: [
      {
        producto: { id: 'box', nombre: 'Premium Collection', categoria: 'Sobres', valorCop: 120000, divisible: true, partes: 12 },
        cantidad: 1,
      },
      {
        producto: { id: 'eb05', nombre: 'Sobre EB05', categoria: 'Sobres', valorCop: 21000 },
        cantidad: 6,
      },
    ],
  });

  assert.equal(reparto.costoProductosCOP, 246000);
  assert.equal(reparto.productosSinAsignar.length, 0);
  assert.equal(reparto.saldoRestanteCOP, 18000);
  assert.equal(
    reparto.productosConfigurados.filter((producto) => producto.catalogoId === 'eb05').length,
    6
  );
});

test('no asigna ni gasta un sobre extra si la selección excede el pozo total', () => {
  const participantes = Array.from({ length: 12 }, (_, indice) => ({
    id: `p${indice + 1}`,
    puesto: String(indice + 1),
    wins: 2,
  }));
  const reparto = calcularReparticionPersonalizada({
    participantes,
    costoInscripcion: 26000,
    productosSeleccionados: [
      {
        producto: { id: 'box', nombre: 'Premium Collection', categoria: 'Sobres', valorCop: 120000, divisible: true, partes: 12 },
        cantidad: 1,
      },
      {
        producto: { id: 'eb05', nombre: 'Sobre EB05', categoria: 'Sobres', valorCop: 21000 },
        cantidad: 7,
      },
    ],
  });

  assert.equal(reparto.costoProductosCOP, 246000);
  assert.equal(reparto.productosSinAsignar.reduce((total, producto) => total + producto.cantidad, 0), 1);
  assert.equal(reparto.saldoRestanteCOP, 18000);
  assert.ok(reparto.costoProductosCOP <= reparto.poolRestanteCOP);
});
