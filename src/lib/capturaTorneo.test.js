import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agruparPalabras, buscarConocido, leerPosiciones, ubicarPuntos } from './capturaTorneo.js';

const CONOCIDOS = [
  { nickname: '[AB] Arenal', bandaiId: '0000111111' }, { nickname: '[AB] JackPot', bandaiId: '0000222222' },
  { nickname: 'Jotas2042', bandaiId: '0000333333' }, { nickname: 'Kl77', bandaiId: '0000444444' }, { nickname: 'Juan Pablo', bandaiId: '' },
];
const filas = (texto) => texto.trim().split('\n').map((l) => l.trim().split(/\s+/));
const resumen = (r) => r.map((p) => [p.puesto, p.bandaiId, p.nickname, p.puntos, p.wins].join('|'));

test('tabla de Bandai con encabezado', () => {
  assert.deepEqual(resumen(leerPosiciones(filas(`
    Posición Membership number Usuario name Puntos de victoria OMW%
    1 0000111111 [AB] Arenal 12 52% 63.5%
    2 0000333333 Jotas2042 9 50.5% 60%
    3 0000999999 Nuevo Jugador 77 9 48% 51%`), CONOCIDOS)), [
    '1|0000111111|[AB] Arenal|12|4', '2|0000333333|Jotas2042|9|3', '3|0000999999|Nuevo Jugador 77|9|3',
  ]);
});

test('corrige letras y números mal leídos de jugadores registrados', () => {
  assert.deepEqual(resumen(leerPosiciones(filas(`
    1 OO00111l11 [A8] Arena1 12
    2 0000222223 JackPat 9
    7 0000333333 J0tas2042 6
    4 0000444444 KI77 6`), CONOCIDOS)), [
    '1|0000111111|[AB] Arenal|12|4', '2|0000222222|[AB] JackPot|9|3', '3|0000333333|Jotas2042|6|2', '4|0000444444|Kl77|6|2',
  ]);
});

test('en el celular, nombre y número van en dos renglones y el podio no tiene número de puesto', () => {
  assert.deepEqual(resumen(leerPosiciones(filas(`
    [AB] Arenal 12
    0000111111 65.2%
    2 Jotas2042 9
    0000333333 60%
    3 0000222222
    [AB] JackPot 9`), CONOCIDOS)), [
    '1|0000111111|[AB] Arenal|12|4', '2|0000333333|Jotas2042|9|3', '3|0000222222|[AB] JackPot|9|3',
  ]);
});

test('récord de Riftbound sin número de Bandai: ganadas, perdidas y empates', () => {
  assert.deepEqual(resumen(leerPosiciones(filas(`
    Rank Player Record Points
    1 Juan Pablo 3-0-1 10
    2 Otra Persona 2-2-0 6`), CONOCIDOS)), ['1||Juan Pablo|10|3', '2||Otra Persona|6|2']);
});

test('dos capturas con un jugador repetido y que siguen la numeración', () => {
  assert.deepEqual(leerPosiciones(filas(`
    8 0000111111 [AB] Arenal 6
    9 0000333333 Jotas2042 3
    9 0000333333 Jotas2042 3
    10 0000444444 Kl77 0`), CONOCIDOS).map((p) => p.puesto), ['8', '9', '10']);
});

test('ignora textos que no son jugadores y no adivina entre dos parecidos', () => {
  assert.deepEqual(leerPosiciones(filas('Resultados del torneo\nRonda 4\n10:35 LTE 80%\nVer más'), CONOCIDOS), []);
  assert.equal(buscarConocido([{ nickname: 'Carlos1' }, { nickname: 'Carlos2' }], { nickname: 'Carlos' }), null);
});

const palabra = (texto, x0, y0, ancho = 10) => ({ texto, x0, x1: x0 + ancho, y0, y1: y0 + 20 });
const textos = (grupos) => grupos.map((g) => g.map((p) => p.texto));

test('junta en una fila las palabras a la misma altura', () => {
  assert.deepEqual(textos(agruparPalabras([
    palabra('12', 90, 3), palabra('1', 0, 0), palabra('2', 0, 40), palabra('Ana', 30, 2), palabra('Leo', 30, 41),
  ])), [['1', 'Ana', '12'], ['2', 'Leo']]);
});

test('en el celular junta la tarjeta de cada jugador y ubica los puntos que faltan', () => {
  const grupos = agruparPalabras([
    palabra('Resultados', 0, 0), palabra('Ana', 30, 60), palabra('1', 0, 72), palabra('12', 200, 72), palabra('0000111111', 31, 90, 80),
    palabra('Leo', 30, 180), palabra('2', 0, 192), palabra('0000222222', 31, 210, 80),
  ]);
  assert.deepEqual(textos(grupos), [['Resultados'], ['1', 'Ana', '0000111111', '12'], ['2', 'Leo', '0000222222']]);
  const [falta, ...resto] = ubicarPuntos(grupos, 300, 400);
  assert.equal(resto.length, 0);
  assert.ok(falta.zona.left < 200 && falta.zona.left + falta.zona.width > 210 && falta.zona.top < 192 && falta.zona.top + falta.zona.height > 212);
  falta.poner('9');
  assert.deepEqual(textos(grupos)[2], ['2', 'Leo', '0000222222', '9']);
});

test('un porcentaje partido no se confunde con los puntos', () => {
  assert.equal(leerPosiciones(filas('7 0000444444 Kl77 6 54.6% 49 .5%'), CONOCIDOS)[0].puntos, 6);
});

test('un OMW sin su signo no se toma como puntos', () => {
  const grupos = agruparPalabras([
    palabra('0000111111', 0, 0, 80), palabra('Ana', 100, 0), palabra('12', 200, 0), palabra('60.0%', 300, 0),
    palabra('0000222222', 0, 60, 80), palabra('Leo', 100, 60), palabra('40', 300, 60),
  ]);
  assert.equal(ubicarPuntos(grupos, 400, 100).length, 1);
  assert.deepEqual(leerPosiciones(textos(grupos)).map((p) => [p.puntos, p.dudoso]), [[12, false], [0, true]]);
});

test('puntos que no cuadran: se deducen de los vecinos o se marcan', () => {
  const r = leerPosiciones(filas(`
    1 0000111111 Ana 9
    2 0000222222 Leo
    3 0000333333 Eva 9
    4 0000444444 Luz 1
    5 0000555555 Sol 6
    6 0000666666 Paz`));
  assert.deepEqual(r.map((p) => [p.puntos, p.dudoso]), [[9, false], [9, false], [9, false], [1, true], [6, true], [0, true]]);
});
