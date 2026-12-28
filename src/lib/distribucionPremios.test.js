import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatearPicks, repartirPicksDivisibles } from './distribucionPremios.js';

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
