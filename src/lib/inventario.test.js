import test from 'node:test';
import assert from 'node:assert/strict';
import { PENDIENTES, agruparInventario, contarParte, faltanTorneo, filtrarInventario, conMismoNombre, nombreSinPreventa, resumirInventario, unirInventario } from './inventario.js';

const lista = unirInventario(
  [{ id: 1, nombre: 'Caja Éxodo', juego_id: 1, expansion: 'OP01', stock: 2, precio: 500 }, { id: 2, nombre: 'Zoro', juego_id: 1, stock: 0, precio: 10 }],
  [{ id: 1, nombre: 'Fundas', color: 'Azul', stock: 3, precio: '20.5' }],
  [
    { id: 9, carta_id: 1, costo: '300', contado_en: '2027-01-01' },
    { id: 10, nombre: 'Álbum', categoria: 'Accesorio', cantidad: 4, costo: null, precio: null },
  ],
  [{ id: 1, nombre: 'One Piece' }],
);
const nombres = (l) => l.map((p) => p.nombre);

test('une lo publicado con su costo privado, sin mezclar cartas y accesorios de igual número', () => {
  assert.deepEqual(nombres(lista), ['Álbum', 'Caja Éxodo', 'Fundas', 'Zoro']);
  assert.equal(lista[1].costo, 300);
  assert.equal(lista[2].costo, null);
  assert.equal(lista[2].precio, 20.5);
});

test('filtra por estado y busca sin importar tildes', () => {
  assert.deepEqual(nombres(filtrarInventario(lista, { pendiente: 'contar' })), ['Fundas', 'Zoro']);
  assert.deepEqual(nombres(filtrarInventario(lista, { pendiente: 'costo' })), ['Álbum', 'Fundas']);
  assert.deepEqual(nombres(filtrarInventario(lista, { pendiente: 'agotados' })), ['Zoro']);
  assert.deepEqual(nombres(filtrarInventario(lista, { texto: 'exodo op01' })), ['Caja Éxodo']);
  assert.equal(lista.filter(PENDIENTES.propios.pasa).length, 1);
});

test('suma unidades, plata invertida y valor de venta', () => {
  assert.deepEqual(resumirInventario(lista), { unidades: 9, preventas: 0, torneo: 0, muro: 0, invertido: 600, venta: 1061.5 });
});

test('une la parte de torneo, reparte el costo de la caja y avisa lo que falta', () => {
  const playmat = { id: 'pw', nombre: 'Playmat', detalle: 'Prize wall', cantidad: 2, precio: 11 };
  const sobres = { id: 'pr', nombre: 'Sobre OP01', cantidad: 12, precio: 21 };
  const productos = unirInventario(
    [{ id: 1, nombre: 'Caja OP01', juego_id: 1, stock: 2, precio: 500 }, { id: 2, nombre: 'Zoro', juego_id: 1, stock: 1, precio: 10 }], [],
    [{ id: 9, carta_id: 1, costo: 240 }], [],
    { premios: [sobres, { id: 'kit', nombre: 'Kit', detalle: 'One Piece', cantidad: 5, precio: 0 }], vinculos: [{ premio_id: 'pr', inventario_id: 9, unidades: 24, fijo: 48 }], articulos: [playmat] },
  );
  const [caja, kit, pm, zoro] = productos;
  assert.deepEqual([kit.tipo, pm.tipo, pm.precio], ['premio', 'muro', 11]);
  assert.deepEqual(filtrarInventario(productos, { lugar: 'torneo' }).map((p) => p.nombre), ['Caja OP01', 'Kit']);
  assert.deepEqual(filtrarInventario(productos, { lugar: 'venta', pendiente: 'costo' }).map((p) => p.nombre), ['Zoro']);
  assert.deepEqual(filtrarInventario(productos, { lugar: 'torneo', pendiente: 'costo' }), []);
  assert.deepEqual(resumirInventario(productos), { unidades: 3, preventas: 0, torneo: 17, muro: 2, invertido: 600, venta: 1010 });
  assert.equal(caja.torneo.cantidad, 12);
  assert.equal(faltanTorneo(caja), 36);
  assert.equal(zoro.torneo, null);
  assert.deepEqual(resumirInventario([caja]), { unidades: 2, preventas: 0, torneo: 12, muro: 0, invertido: 600, venta: 1000 });
  assert.equal(conMismoNombre({ nombre: 'sobre op01 ' }, [sobres]), sobres);
});

test('un premio solo de torneo lleva su costo, sin sumarlo a la mercancía de venta', () => {
  const premios = [{ id: 'a', nombre: 'A', cantidad: 2, precio: 20, costo: 12 }, { id: 'b', nombre: 'B', cantidad: 2, precio: 20, costo: null }, { id: 'kit', nombre: 'Kit', cantidad: 2, precio: 0, costo: null }];
  const productos = unirInventario([], [], [], [], { premios });
  assert.equal(productos[0].costo, 12);
  assert.deepEqual(productos.filter(PENDIENTES.costo.pasa).map((p) => p.nombre), ['B']);
  assert.equal(resumirInventario(productos).invertido, 0);
});

test('las preventas van aparte: no suman al inventario ni quedan por contar', () => {
  const productos = unirInventario([{ id: 1, nombre: 'Preventa caja sellada OP18', juego_id: 5, expansion: 'One Piece', condicion: 'Entrega el 15 de enero', stock: 24, precio: 530000 }], [], [], []);
  assert.equal(productos[0].detalle, 'One Piece, Entrega el 15 de enero');
  assert.deepEqual(resumirInventario(productos), { unidades: 0, preventas: 24, torneo: 0, muro: 0, invertido: 0, venta: 0 });
  assert.equal(filtrarInventario(productos, { lugar: 'preventas' }).length, 1);
  assert.equal(filtrarInventario(productos, { lugar: 'venta' }).length, 0);
  assert.equal(filtrarInventario(productos, { pendiente: 'contar' }).length + filtrarInventario(productos, { pendiente: 'costo' }).length, 0);
  assert.equal(nombreSinPreventa(productos[0].nombre), 'Caja sellada OP18');
});

test('agrupa por juego, con lo demás y lo agotado al final', () => {
  const grupos = agruparInventario(unirInventario(
    [{ id: 1, nombre: 'Ahri', juego_id: 2, stock: 1 }, { id: 2, nombre: 'Ace', juego_id: 1, stock: 0 }, { id: 3, nombre: 'Zoro', juego_id: 1, stock: 2 }],
    [{ id: 1, nombre: 'Fundas', stock: 1 }, { id: 2, nombre: 'Playmat Ahri', stock: 1 }], [], [{ id: 1, nombre: 'One Piece' }, { id: 2, nombre: 'Riftbound' }],
  ));
  assert.deepEqual(grupos.map((g) => g.nombre), ['One Piece', 'Riftbound', 'Playmats', 'Accesorios']);
  assert.deepEqual(nombres(grupos[0].productos), ['Zoro', 'Ace']);
});

test('lo apartado de una caja se cuenta en sobres', () => {
  assert.deepEqual([{ cantidad: 20, unidades: 24 }, { cantidad: 1, unidades: 24 }, { cantidad: 2, unidades: 1 }].map(contarParte), ['20 sobres', '1 sobre', '2']);
});
