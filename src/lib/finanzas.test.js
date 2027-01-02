import test from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES_INICIALES, GRUPOS, TIPOS, VACIO, armarMovimiento, calcularFactura, calcularSueldo, cuentaSocio, conSaldo, flujoMes, interesMensual, leerRespaldo, movimientosDeTienda, moverMes, guardarAparte, premiosDeTorneo, resumenMes, revisarDatos, saldos, sinDueno, torneosDelMes } from './finanzas.js';

const factura = {
  id: 'f1', fecha: '2027-01-05', nombre: 'Prueba', pago: 'socio', envio: 20, tasa: 1000,
  productos: [
    { nombre: 'A', cantidad: 2, costo: 50, precio: 80, de: 'socio' },
    { nombre: 'B', cantidad: 1, costo: 100, precio: null, de: 'mio' },
  ],
};
const mov = (tipo, monto, fecha = '2027-01-10', mas = {}) => ({ id: tipo + monto + fecha, tipo, monto, fecha, ...mas });

test('lo tuyo que pagó el socio se resta de lo que él te debe', () => {
  const r = calcularFactura(factura);
  assert.equal(r.ganancia, 50); // 160 de venta menos 110 de costo con envío
  assert.equal(r.tuyo, 110);
  assert.equal(r.cuenta, -60);
});

test('si la factura la pagaste tú, el socio debe la venta completa', () => {
  const r = calcularFactura({ ...factura, pago: 'yo' });
  assert.equal(r.cuenta, 160);
  assert.equal(r.ganancia, 50);
});

test('un producto sin precio queda pendiente y no cambia la cuenta', () => {
  const r = calcularFactura({ ...factura, envio: 0, productos: [{ ...factura.productos[0], precio: null }] });
  assert.deepEqual([r.cuenta, r.ganancia, r.sinPrecio], [0, 0, 1]);
});

test('el saldo del socio junta facturas y resta pagos en dólares', () => {
  const ajustes = { ...AJUSTES_INICIALES, tasa: 1000 };
  const facturas = [factura, { ...factura, id: 'f2', pago: 'yo' }];
  const r = cuentaSocio({ ajustes, facturas, movimientos: [mov('socio', 30000), mov('socio', 99999, '2027-01-11', { usd: 20 })] });
  assert.deepEqual([r.acordado, r.pagado, r.saldo, r.tuyo], [100, 50, 50, 110]);
});

test('la tienda trae pedidos pagados, cobros y torneos sin repetir el costo', () => {
  const abono = (id, monto, creado_en, mas) => ({ id, monto, creado_en, anulado: false, descripcion: 'x', ...mas });
  const tienda = {
    costos: { 'carta-1': 600 },
    torneos: [{ id: 't1', nombre: 'Copa' }],
    pedidos: [
      { id: 1, estado: 'pagado', total: 2100, costo_envio: 100, creado_en: '2027-01-02T03:00:00Z', items: [{ tipo: 'carta', item_id: 1, cantidad: 2 }] },
      { id: 2, estado: 'enviado', total: 500, creado_en: '2027-01-02T20:00:00Z', items: [{ tipo: 'carta', item_id: 9, cantidad: 1 }] },
      { id: 3, estado: 'cancelado', total: 9, creado_en: '2027-01-02T20:00:00Z', items: [] },
      { id: 4, estado: 'pendiente', total: 9, creado_en: '2027-01-02T20:00:00Z', items: [] },
    ],
    abonos: [
      abono('a', 10, '2027-01-03T20:00:00Z', { torneo_id: 't1' }), abono('b', 10, '2027-01-03T21:00:00Z', { torneo_id: 't1' }),
      abono('c', 10, '2027-01-09T21:00:00Z', { torneo_id: 't1' }), abono('d', 7, '2027-01-03T21:00:00Z'),
      abono('e', 99, '2027-01-03T21:00:00Z', { anulado: true }), abono('f', 46, '2027-01-03T21:00:00Z', { metodo: 'carta' }),
    ],
  };
  const r = Object.fromEntries(movimientosDeTienda(tienda, { 'torneo-t1': 5 }).map((m) => [m.id, [m.fecha, m.monto, m.costo]]));
  assert.deepEqual(r, {
    'pedido-1': ['2027-01-01', 2100, 1300], // 10 p. m. en Colombia es el día anterior
    'pedido-2': ['2027-01-02', 500, null],
    'abono-d': ['2027-01-03', 7, null],
    'torneo-t1': ['2027-01-03', 20, 5],
    'torneo-t1-2027-01-09': ['2027-01-09', 10, 0],
  });
  const ids = (desde) => movimientosDeTienda(tienda, {}, desde).map((m) => m.id);
  assert.ok(ids('2027-01-03').includes('abono-d'));
  assert.ok(!ids('2027-01-04').includes('abono-d')); // deuda vieja: no es venta
  assert.ok(ids('2027-01-04').includes('torneo-t1'));
});

test('los pagos del socio no son ganancia: la ganancia sale de la factura', () => {
  const r = resumenMes([mov('socio', 999)], '2027-01', [factura]);
  assert.deepEqual([r.ganancia, r.socio, r.ingresos], [50000, 50000, 0]);
});

test('los saldos ignoran lo anterior a la fecha inicial y el sueldo mueve dos bolsillos', () => {
  const ajustes = { ...AJUSTES_INICIALES, desde: '2027-01-01', tienda: 1000, personal: 100, cdt: 500 };
  const movimientos = [mov('venta', 900, '2026-12-31'), mov('venta', 200), mov('sueldo', 300), mov('gastoPersonal', 50), mov('coleccion', 70)];
  assert.deepEqual(saldos({ ajustes, movimientos }), { tienda: 900, personal: 350, patrimonio: 570 });
});

test('guardar y sacar ahorros mueve plata sin crear ganancia', () => {
  const movimientos = [mov('ahorrar', 300), mov('retiro', 100), mov('intereses', 9)];
  const ajustes = { ...AJUSTES_INICIALES, tienda: 1000, cdt: 500 };
  assert.deepEqual(saldos({ ajustes, movimientos }), { tienda: 800, personal: 0, patrimonio: 709 });
  const r = resumenMes(movimientos, '2027-01');
  assert.deepEqual([r.ingresos, r.ganancia], [0, 0]);
});

test('el interés mensual compuesto da la tasa anual', () => {
  assert.equal(interesMensual(1000000, 12), 9489);
  assert.equal(interesMensual(-5, 12), 0);
});

test('la ganancia del mes resta costos y gastos, no inventario, y avisa ventas sin costo', () => {
  const r = resumenMes([
    mov('venta', 1000, '2027-01-02', { costo: 600 }), mov('venta', 5000, '2027-01-03', { costo: null }),
    mov('socio', 300), mov('gastoTienda', 100), mov('inventario', 9999), mov('venta', 7, '2027-02-01', { costo: 0 }),
  ], '2027-01');
  assert.equal(r.ganancia, 300);
  assert.equal(r.ingresos, 6000);
  assert.equal(r.sinCosto, 1);
});

test('el sueldo usa los 3 meses cerrados más flojos', () => {
  const m = [mov('otroIngreso', 900, '2026-09-01'), mov('otroIngreso', 300, '2026-10-01'), mov('otroIngreso', 600, '2026-11-01'), mov('otroIngreso', 1200, '2026-12-01'), mov('otroIngreso', 1, '2027-01-01')];
  assert.equal(calcularSueldo(m, '2027-01', 70).sueldo, 420);
  assert.equal(calcularSueldo(m.slice(0, 2), '2027-01', 70).faltan, 1);
  assert.equal(calcularSueldo(m.slice(0, 2), '2027-01', 70, [{ ...factura, fecha: '2026-12-05' }]).faltan, 1); // sin ventas no cuenta
});

test('cambia de mes al pasar de año y rechaza archivos ajenos', () => {
  assert.equal(moverMes('2027-01', -1), '2026-12');
  assert.equal(moverMes('2026-12', 1), '2027-01');
  assert.throws(() => leerRespaldo('hola'));
  assert.throws(() => leerRespaldo('{"version":2,"facturas":[],"movimientos":[{"id":"x","tipo":"raro"}]}'));
});

test('las inversiones se guardan y una dañada se rechaza', () => {
  const x = { id: 'i', nombre: 'Juego', con: '', monto: 5, fecha: '' };
  assert.deepEqual(revisarDatos({ ...VACIO, inversiones: [x] }).inversiones, [x]);
  const { inversiones: _sin, ...viejo } = VACIO; // un respaldo de antes de que existieran
  assert.deepEqual(revisarDatos(viejo).inversiones, []);
  assert.throws(() => revisarDatos({ ...VACIO, inversiones: [{ ...x, monto: -1 }] }));
});

test('cada tipo de movimiento se puede elegir una sola vez', () => {
  // Prestar y que te devuelvan se registra desde la deuda o inversión, no se elige de la lista.
  assert.deepEqual([...Object.values(GRUPOS).flat(), ...Object.keys(TIPOS).filter((t) => TIPOS[t].deuda)].sort(), Object.keys(TIPOS).sort());
});

test('el mes suma lo que entró y salió por día, sin contar los pases', () => {
  const r = flujoMes([mov('venta', 50), mov('gastoPersonal', 20), mov('inventario', 5, '2027-01-31'), mov('sueldo', 900), mov('venta', 7, '2027-02-01')], '2027-01');
  assert.deepEqual([r.entro, r.salio, r.dias.length], [50, 25, 31]);
  assert.deepEqual([r.dias[9], r.dias[30].salio], [{ dia: 10, entro: 50, salio: 20 }, 5]);
});

test('cada movimiento guarda solo lo que usa', () => {
  const f = { id: 'a', fecha: '2027-01-01', monto: 7000, nota: ' x ', categoria: 'Otros', costo: 3, usd: '' };
  const base = { id: 'a', fecha: '2027-01-01', monto: 7000, nota: 'x' };
  assert.deepEqual(armarMovimiento({ ...f, tipo: 'socio' }, 3500), { ...base, tipo: 'socio', usd: 2 });
  assert.deepEqual(armarMovimiento({ ...f, tipo: 'socio', usd: '0' }, 3500), { ...base, tipo: 'socio', usd: 0 });
  assert.deepEqual(armarMovimiento({ ...f, tipo: 'venta' }, 3500), { ...base, tipo: 'venta', costo: 3 });
  assert.deepEqual(armarMovimiento({ ...f, tipo: 'gastoTienda' }, 3500), { ...base, tipo: 'gastoTienda', categoria: 'Otros' });
});

test('el costo del torneo sale de los premios entregados, si se sabe cuánto costaron todos', () => {
  const t = { productos_premios: [{ id: 'sobre', valorCop: 20 }, { id: 'kit', valorCop: 0 }, { id: 'caja', valorCop: 100 }], stock_descontado_detalle: { sobre: 3, kit: 9, caja: 1 } };
  assert.deepEqual(premiosDeTorneo(t, { sobre: 12, caja: 70 }), { costo: 106, valor: 160 });
  assert.deepEqual(premiosDeTorneo(t, { sobre: 12 }), { costo: null, valor: 160 });
  assert.deepEqual(premiosDeTorneo(t, { sobre: 12, caja: 0 }), { costo: 36, valor: 160 }); // un regalo que no costó nada
  assert.deepEqual(premiosDeTorneo({ ...t, stock_descontado_detalle: null }, { sobre: 12 }), { costo: null, valor: 0 });
});

test('cada torneo del mes dice cuánto entró y cuánto quedaron debiendo', () => {
  const torneos = [{ id: 't', nombre: 'OPCC#1', fecha: '2027-01-10T23:00:00Z' }, { id: 'viejo', nombre: 'X', fecha: '2026-12-01T23:00:00Z' }];
  const cargos = ['a', 'b', 'c'].map((jugador_id) => ({ jugador_id, torneo_id: 't', monto: 27 }));
  const abonos = [{ jugador_id: 'a', torneo_id: 't', monto: 27 }, { jugador_id: 'b', torneo_id: 't', monto: 10 }, { jugador_id: 'b', torneo_id: null, monto: 99 }];
  assert.deepEqual(torneosDelMes({ torneos, cargos, abonos }, '2027-01'), [{ id: 't', nombre: 'OPCC#1', fecha: '2027-01-10', jugadores: 3, pagaron: 1, cobrado: 37, deben: 44 }]);
});

test('lo que prestas sale de tu bolsillo y vuelve sin contar como gasto ni venta', () => {
  const deuda = { id: 'd', nombre: 'X', monto: 100, fecha: '2027-01-05', nota: '' };
  const inicio = { ...VACIO, ajustes: { ...AJUSTES_INICIALES, tienda: 500 } };
  const prestado = guardarAparte(inicio, 'deudas', { ...deuda, de: 'tienda' });
  assert.equal(saldos(prestado).tienda, 400);
  assert.deepEqual(prestado.deudas, [deuda]); // de no se guarda: queda en el movimiento
  assert.equal(conSaldo(prestado.deudas, prestado.movimientos)[0].saldo, 100); // la salida no es un pago

  const corregido = guardarAparte(prestado, 'deudas', { ...deuda, monto: 150 });
  assert.equal(saldos(corregido).tienda, 350);

  const pago = armarMovimiento({ id: 'p', tipo: 'cobroPersonal', fecha: '2027-01-10', monto: 30, nota: '', deuda: 'd' }, 1);
  const final = { ...corregido, movimientos: [...corregido.movimientos, pago] };
  assert.deepEqual(saldos(final), { tienda: 350, personal: 30, patrimonio: 0 });
  assert.deepEqual(conSaldo(final.deudas, final.movimientos).map((d) => [d.pagado, d.saldo]), [[30, 120]]);
  const r = resumenMes(final.movimientos, '2027-01');
  assert.deepEqual([r.ingresos, r.ganancia, r.gastosTienda], [0, 0, 0]);

  const vieja = guardarAparte(inicio, 'inversiones', { ...deuda, de: 'antes' });
  assert.deepEqual([saldos(vieja).tienda, vieja.movimientos.length, vieja.inversiones.length], [500, 0, 1]);
});

test('lo que le pagas al socio baja lo que le debes y sale de la tienda', () => {
  const pago = armarMovimiento({ id: 'p', tipo: 'pagoSocio', fecha: '2027-01-10', monto: 35000, nota: '' }, 3500);
  const datos = { ...VACIO, facturas: [factura], movimientos: [pago] };
  assert.equal(cuentaSocio(datos).saldo, cuentaSocio({ ...datos, movimientos: [] }).saldo + 10);
  assert.equal(saldos(datos).tienda, -35000);
  assert.equal(resumenMes([pago], '2027-01').ganancia, 0);
});

test('un torneo pagado con una carta no suma plata, pero tampoco queda debiendo', () => {
  const torneos = [{ id: 't', nombre: 'X', fecha: '2027-01-10T23:00:00Z' }];
  const fila = { jugador_id: 'a', torneo_id: 't', monto: 27 };
  const [r] = torneosDelMes({ torneos, cargos: [fila], abonos: [{ ...fila, metodo: 'carta' }] }, '2027-01');
  assert.deepEqual([r.cobrado, r.deben, r.pagaron], [0, 0, 1]);
});

test('el dueño juega gratis: su inscripción no es un ingreso ni una deuda', () => {
  const fila = (jugador_id, torneo_id = 't') => ({ id: `${jugador_id}${torneo_id}`, jugador_id, torneo_id, monto: 27, creado_en: '2027-01-10T20:00:00Z' });
  const torneos = [{ id: 't', nombre: 'X', fecha: '2027-01-10T20:00:00Z', productos_premios: [{ id: 's', valorCop: 20 }], stock_descontado_detalle: { s: 2 } }];
  const tienda = { pedidos: [], torneos, costos: {}, costosPremio: { s: 12 }, cargos: [fila('yo'), fila('a')], abonos: [fila('yo'), fila('a'), fila('yo', null)], deudas: [{ id: 'yo', saldo: 27 }, { id: 'b', saldo: 5 }] };
  const r = sinDueno(tienda, 'yo');
  assert.deepEqual(r.deudas.map((d) => d.id), ['b']);
  const [t] = torneosDelMes(r, '2027-01');
  assert.deepEqual([t.jugadores, t.pagaron, t.cobrado], [1, 1, 27]);
  assert.deepEqual(movimientosDeTienda(r).filter((m) => m.tipo === 'torneo').map((m) => [m.monto, m.costo]), [[27, 24]]);
  assert.equal(r.abonos.length, 2); // lo que no es de torneos sigue igual
  assert.equal(sinDueno(tienda, ''), tienda);
});
