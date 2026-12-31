import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  alcanzaParaCarpeta,
  asignacionesDesdePremios,
  calcularReparto,
  describirPremio,
  formatearPicks,
  kitsParaTorneo,
  ordenarParticipantesPorPuesto,
  puestosQuePremia,
  repartirPiezas,
  repartoDesactualizado,
  resumirKits,
  seleccionarSobreBase,
} from './distribucionPremios.js';

const EB05 = { id: 'eb05', nombre: 'EB05', categoria: 'Sobres', valorCop: 21000, stock: 144 };
const OP18 = { id: 'op18', nombre: 'OP18', categoria: 'Sobres', valorCop: 20000, stock: 288 };
const CAJA = { id: 'caja', nombre: 'Caja', categoria: 'Sobres', valorCop: 120000, stock: 4, divisible: true, partes: 12 };
const PLAYMAT = { id: 'pm', nombre: 'Playmat', categoria: 'Accesorios', valorCop: 60000, stock: 2 };

const jugadoresDe = (cantidad, wins = [4, 3, 3, 3, 2, 2, 2, 2, 1, 1, 1]) => Array.from({ length: cantidad }, (_, i) => ({
  id: `j${i + 1}`, nombre: `J${i + 1}`, puesto: String(i + 1), wins: wins[i] ?? 0,
}));
const unidades = (r, id) => r.premiados.map((j) => r.premiosPorParticipante.get(j.id)
  .filter((x) => !id || x.catalogoId === id).reduce((n, x) => n + x.cantidad, 0));

test('ordena por puesto, desempata por wins y deja puestos vacíos al final', () => {
  const ids = ordenarParticipantesPorPuesto([
    { id: 'sin-puesto', puesto: 'Participante', wins: 9 },
    { id: 'segundo', puesto: '2', wins: 2 },
    { id: 'primero-menos', puesto: '1', wins: 1 },
    { id: 'primero-mas', puesto: '1', wins: 3 },
  ]).map((j) => j.id);
  assert.deepEqual(ids, ['primero-mas', 'primero-menos', 'segundo', 'sin-puesto']);
});

test('premia top 2, 3, 4 o 5 según los jugadores', () => {
  assert.deepEqual([5, 7, 8, 12, 13, 14, 30].map(puestosQuePremia), [3, 3, 4, 4, 4, 5, 5]);
  assert.deepEqual([0, 1, 2, 3, 4].map(puestosQuePremia), [0, 1, 2, 2, 2]);
});

test('siempre reserva un sobre de rifa desde 5 jugadores y nunca con 4', () => {
  for (let n = 1; n <= 30; n += 1) {
    const r = calcularReparto({ participantes: jugadoresDe(n), costoInscripcion: 26000, sobres: [EB05] });
    assert.equal(r.sobresRifa, n >= 5 ? 1 : 0, `${n} jugadores`);
  }
});

test('ganar vale más: el primero supera al último, nadie supera al de arriba y todo el top recibe', () => {
  const combinaciones = [
    { sobres: [EB05] },
    { sobres: [OP18] },
    { sobres: [EB05, OP18] },
    { sobres: [OP18], productos: [{ producto: CAJA, cantidad: 1 }] },
    { sobres: [EB05, OP18], productos: [{ producto: CAJA, cantidad: 1 }, { producto: PLAYMAT, cantidad: 1 }] },
  ];
  for (let n = 5; n <= 40; n += 1) {
    for (const combinacion of combinaciones) {
      const r = calcularReparto({ participantes: jugadoresDe(n), costoInscripcion: 26000, ...combinacion });
      const valores = r.valorPorPremiado;
      const caso = `${n} jugadores: ${valores}`;
      assert.equal(r.premiados.length, puestosQuePremia(n), caso);
      if (r.productosSinAsignar.length > 0) continue;
      for (let i = 1; i < valores.length; i += 1) assert.ok(valores[i] <= valores[i - 1] + 1e-6, caso);
      // Si las cajas se llevan todo el pozo no quedan sobres con qué diferenciar al primero.
      const quedaronSobres = r.totalSobresTienda > r.sobresRifa;
      if (!combinacion.productos || quedaronSobres) assert.ok(valores[0] > valores[1], caso);
      // Las piezas son parejas: la diferencia por ganar la dan los sobres.
      if (!combinacion.productos) assert.ok(valores[0] >= valores.at(-1) * 2, caso);
      if (!combinacion.productos && r.totalSobresTienda - r.sobresRifa > r.premiados.length) assert.ok(valores.at(-1) > 0, caso);
      const entregado = r.productosConfigurados.reduce((t, x) => t + x.valorCop * x.cantidad, 0);
      assert.equal(r.montoCcCoinsCOP + entregado + r.saldoRestanteCOP, r.totalInscripcionCOP, caso);
    }
  }
});

test('las piezas de una caja van una por jugador y la ronda vuelve al primero', () => {
  assert.deepEqual(repartirPiezas(5, 12), [[1, 6, 11], [2, 7, 12], [3, 8], [4, 9], [5, 10]]);
  assert.equal(formatearPicks([2, 7, 12]), '2, 7 y 12');
  const piezasCon = (n, cantidad = 1) => {
    const r = calcularReparto({
      participantes: jugadoresDe(n), costoInscripcion: 40000, sobres: [OP18], productos: [{ producto: CAJA, cantidad }],
    });
    return jugadoresDe(n).map((j) => r.premiosPorParticipante.get(j.id)
      .filter((x) => x.divisible).reduce((t, x) => t + x.cantidad, 0));
  };
  assert.deepEqual(piezasCon(12), Array(12).fill(1));
  assert.deepEqual(piezasCon(10), [2, 2, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(piezasCon(14), [...Array(12).fill(1), 0, 0]);
  assert.deepEqual(piezasCon(14, 2), [...Array(10).fill(2), ...Array(4).fill(1)].sort((a, b) => b - a));
  const r = calcularReparto({
    participantes: jugadoresDe(12), costoInscripcion: 26000, sobres: [OP18], productos: [{ producto: CAJA, cantidad: 1 }],
  });
  const conSobres = Object.keys(r.sobresPorPuesto).map(Number);
  assert.ok(conSobres.every((puesto) => puesto <= 4));
  assert.ok(r.sobresPorPuesto[1] > r.sobresPorPuesto[2]);
  assert.equal(r.productosConfigurados.find((x) => x.catalogoId === 'caja').cantidad, 1);
});

test('con varias expansiones alterna los sobres', () => {
  const r = calcularReparto({ participantes: jugadoresDe(12), costoInscripcion: 26000, sobres: [EB05, OP18] });
  const total = (id) => unidades(r, id).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total('eb05') - total('op18')) <= 1);
  assert.equal(r.productosConfigurados.find((x) => x.puesto === 'rifa').catalogoId, 'eb05');
});

test('no entrega más de lo que hay ni más de lo que alcanza el pozo', () => {
  const poco = calcularReparto({
    participantes: jugadoresDe(12), costoInscripcion: 26000, sobres: [{ ...EB05, stock: 5 }],
  });
  assert.equal(poco.totalSobresTienda, 5);
  const caro = calcularReparto({
    participantes: jugadoresDe(5), costoInscripcion: 26000, sobres: [EB05], productos: [{ producto: CAJA, cantidad: 1 }],
  });
  assert.equal(caro.productosSinAsignar.length, 1);
  assert.equal(caro.costoProductosCOP, 0);
});

test('sin puestos no reparte nada y lo informa', () => {
  const r = calcularReparto({
    participantes: jugadoresDe(8).map((j) => ({ ...j, puesto: '' })), costoInscripcion: 26000, sobres: [EB05],
  });
  assert.equal(r.premiados.length, 0);
  assert.equal(r.puestosSinJugador.length, 4);
  assert.equal(r.costoSobresCOP, 0);
});

test('pasar del automático a mano conserva los premios, el saldo y no queda desactualizado', () => {
  const participantes = jugadoresDe(14);
  const comun = {
    participantes, costoInscripcion: 26000, sobres: [EB05, OP18],
    productos: [{ producto: PLAYMAT, cantidad: 1 }, { producto: CAJA, cantidad: 1 }],
  };
  const auto = calcularReparto(comun);
  const manual = calcularReparto({ ...comun, asignaciones: asignacionesDesdePremios(auto.premiosPorParticipante) });
  const textos = (r) => participantes.map((p) => r.premiosPorParticipante.get(p.id).map(describirPremio).sort());
  assert.deepEqual(textos(manual), textos(auto));
  assert.equal(manual.saldoRestanteCOP, auto.saldoRestanteCOP);
  const torneo = {
    costoInscripcion: 26000,
    productosPremios: manual.productosConfigurados,
    participantes: participantes.map((p) => ({ ...p, productosPremios: manual.premiosPorParticipante.get(p.id) })),
  };
  assert.equal(repartoDesactualizado(torneo, manual.saldoRestanteCOP), false);
  assert.equal(repartoDesactualizado({ ...torneo, costoInscripcion: 30000 }, manual.saldoRestanteCOP), true);
  const cambiado = torneo.participantes.map((p, i) => (i < 2 ? { ...p, puesto: String(2 - i) } : p));
  assert.equal(repartoDesactualizado({ ...torneo, participantes: cambiado }, manual.saldoRestanteCOP), true);
});

test('a mano avisa si se pasa del pozo o del inventario', () => {
  const r = calcularReparto({
    participantes: jugadoresDe(5, []), costoInscripcion: 20000, sobres: [{ ...EB05, stock: 4 }], asignaciones: { j1: { eb05: 5 } },
  });
  assert.equal(r.faltanteCOP, 26000);
  assert.deepEqual(r.sinStock.map((x) => [x.necesarios, x.stock]), [[6, 4]]);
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

test('describe piezas en vez de la caja completa', () => {
  assert.equal(describirPremio({ nombre: 'Caja', cantidad: 1, divisible: true, picks: [3] }), '1 pieza de Caja (pick 3)');
  assert.equal(describirPremio({ nombre: 'Caja', cantidad: 2, divisible: true, picks: [1, 13] }), '2 piezas de Caja (picks 1 y 13)');
  assert.equal(describirPremio({ nombre: 'Sobre', cantidad: 3 }), '3x Sobre');
});

const KITS = (stock, winner = 1) => [
  { id: 'w', nombre: 'Winner', categoria: 'Kits de Torneo', juego: 'One Piece TCG', stock: winner },
  { id: 't', nombre: 'Tournament Pack', categoria: 'Sobres de Torneo', juego: 'One Piece TCG', stock },
];
const puestosDe = (r, id) => r.productos.filter((k) => k.catalogoId === id).map((k) => Number(k.puesto));

test('Winner para el 1° y un Tournament Pack del 2° al 9°; el resto no recibe', () => {
  for (const [jugadores, packs] of [[1, 0], [4, 3], [8, 7], [9, 8], [10, 8], [24, 8]]) {
    const r = kitsParaTorneo(KITS(48), 'One Piece TCG', jugadoresDe(jugadores));
    assert.deepEqual(puestosDe(r, 'w'), [1], `${jugadores} jugadores`);
    assert.deepEqual(puestosDe(r, 't'), Array.from({ length: packs }, (_, i) => i + 2), `${jugadores} jugadores`);
    assert.ok(r.productos.every((k) => k.cantidad === 1 && k.valorCop === 0));
  }
  assert.deepEqual(resumirKits(kitsParaTorneo(KITS(48), 'One Piece TCG', jugadoresDe(16)).productos).map((k) => k.puestos), ['1°', '2° al 9°']);
});

test('sin puesto no hay kit, y con puestos repetidos se cuenta uno por jugador', () => {
  const r = kitsParaTorneo(KITS(48), 'One Piece TCG', [{ id: 'a', puesto: '' }, { id: 'b', puesto: '3' }, { id: 'c', puesto: '3' }]);
  assert.deepEqual(r.productos.map((k) => k.jugadorId), ['b', 'c']);
});

test('los kits gratuitos solo se incluyen si alcanza el stock', () => {
  const corto = kitsParaTorneo(KITS(7), 'One Piece TCG', jugadoresDe(12));
  assert.deepEqual([puestosDe(corto, 'w'), puestosDe(corto, 't')], [[1], []]);
  assert.equal(corto.avisos.length, 1);
  assert.equal(kitsParaTorneo(KITS(8, 0), 'One Piece TCG', jugadoresDe(12)).productos.length, 8);
  assert.equal(kitsParaTorneo(KITS(8), 'Riftbound TCG', jugadoresDe(8)).productos.length, 0);
});

test('la carpeta solo cabe cuando la asistencia deja sobres para todo el top', () => {
  const cabe = (n) => {
    const r = calcularReparto({ participantes: jugadoresDe(n), costoInscripcion: 26000, sobres: [OP18] });
    const si = alcanzaParaCarpeta({
      numJugadores: n, disponibleCOP: r.saldoRestanteCOP + r.costoSobresCOP, precioCarpeta: 120000, precioSobre: 20000,
    });
    if (si) {
      const con = calcularReparto({
        participantes: jugadoresDe(n), costoInscripcion: 26000, sobres: [OP18], productos: [{ producto: CAJA, cantidad: 1 }],
      });
      assert.equal(Object.keys(con.sobresPorPuesto).length, puestosQuePremia(n), `${n} jugadores`);
      assert.ok(con.sobresPorPuesto[1] > con.sobresPorPuesto[2], `${n} jugadores`);
    }
    return si;
  };
  for (const n of [2, 4, 5, 6, 7, 8, 9]) assert.equal(cabe(n), false, `${n} jugadores`);
  for (const n of [12, 14, 16, 24]) assert.equal(cabe(n), true, `${n} jugadores`);
});
