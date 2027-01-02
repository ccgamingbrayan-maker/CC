import test from 'node:test';
import assert from 'node:assert/strict';
import { agruparMuro } from './muro.js';

const x = (nombre, costoCcCoins, categoria, coleccion = '', stock = 1) => ({ nombre, costoCcCoins, categoria, coleccion, stock });

test('ordena secciones y premios: sobres, colecciones por su premio más caro, accesorios y agotados', () => {
  const grupos = agruparMuro([
    x('Funda', 32, 'Accesorios'), x('Hina', 1, 'Cartas', 'Heroines'), x('Nami', 8, 'Cartas', 'Heroines'), x('Crocodile', 5, 'Cartas', 'Live Action'),
    x('Robin', 27, 'Cartas', 'Live Action'), x('Suelta', 50, 'Cartas Promo'), x('OP18', 10, 'Sobres'), x('EB05', 11, 'Sobres'), x('Caja', 28, 'Sobres', '', 0), x('Luffy', 9, 'Cartas', 'Heroines', 0),
  ]);
  assert.deepEqual(grupos.map((g) => [g.nombre, ...g.productos.map((p) => p.nombre)]), [
    ['Sobres', 'EB05', 'OP18'], ['Live Action', 'Robin', 'Crocodile'], ['Heroines', 'Nami', 'Hina'], ['Otras cartas', 'Suelta'], ['Accesorios', 'Funda'], ['Agotados', 'Caja', 'Luffy'],
  ]);
});
