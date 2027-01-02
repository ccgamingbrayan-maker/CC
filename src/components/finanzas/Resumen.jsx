import { Link } from 'react-router-dom';
import { ArrowRight, CircleAlert } from 'lucide-react';
import { TIPOS, calcularSueldo, conSaldo, cuentaSocio, fechaCorta, flujoMes, hoy, interesMensual, moverMes, nombreMes, pesos, resumenMes, saldos, sentido } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import DiaADia from './DiaADia.jsx';

const nombresDe = (lista) => lista.map((x) => x.nombre).join(', ');
const sumar = (lista, campo) => lista.reduce((t, x) => t + x[campo], 0);

// Dónde está toda la plata: un total, una barra con sus partes y el detalle de cada una.
function Total({ partes, children }) {
  const total = sumar(partes, 'monto');
  const positivo = partes.reduce((t, p) => t + Math.max(0, p.monto), 0);
  return (
    <section className='fin-panel fin-total'>
      <h2>Todo lo que tienes</h2>
      <p className='fin-total-cifra'>{pesos(total)}</p>
      <p className='fin-nota'>En la mano, en ahorros, lo que te deben y lo que invertiste. No incluye la mercancía que tienes en la tienda.</p>
      <div className='fin-total-barra' aria-hidden='true'>
        {partes.filter((p) => p.monto > 0).map((p) => <i key={p.id} className={`fin-parte-${p.id}`} style={{ flexGrow: p.monto / positivo }} />)}
      </div>
      <dl className='fin-partes-lista'>
        {partes.map((p) => (
          <div key={p.id}>
            <dt><i className={`fin-parte-${p.id}`} aria-hidden='true' />{p.nombre}</dt>
            <dd className={p.monto < 0 ? 'cobros-debe' : undefined}>{pesos(p.monto)}</dd>
            <dd className='fin-nota'>{p.nota}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}

// registrar, selectorMes, inversiones y meDeben llegan armados desde la página.
export default function Resumen({ datos, deudas = [], torneos = [], mes, registrar, selectorMes, inversiones, meDeben, onVista, onMes, onSueldo }) {
  const { ajustes, movimientos, facturas } = datos;
  const s = saldos(datos);
  const r = resumenMes(movimientos, mes, facturas);
  const anterior = resumenMes(movimientos, moverMes(mes, -1), facturas);
  const flujo = flujoMes(movimientos, mes);
  const socio = cuentaSocio(datos);
  const sueldo = calcularSueldo(movimientos, hoy().slice(0, 7), ajustes.pctSueldo, facturas);
  const categorias = Object.entries(r.categorias).sort((a, b) => b[1] - a[1]);
  const uso = ajustes.tope > 0 ? r.gastoPersonal / ajustes.tope : 0;
  const [prestado, invertido] = [datos.deudas, datos.inversiones].map((lista) => conSaldo(lista, movimientos).filter((x) => x.saldo > 0));
  const coleccion = ajustes.coleccionUsd * ajustes.tasa;
  const ultimos = movimientos.filter((m) => m.fecha.startsWith(mes)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id)).slice(0, 5);
  const sinCosto = movimientos.filter((m) => TIPOS[m.tipo].costo && m.costo == null).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const cambio = r.gastoPersonal - anterior.gastoPersonal;

  const partes = [
    { id: 'tienda', nombre: 'Tienda', monto: s.tienda, nota: 'Plata de la tienda hoy' },
    {
      id: 'personal', nombre: 'Personal', monto: s.personal,
      nota: s.personal < 0 ? <Boton variante='texto' onClick={() => onSueldo(-s.personal)}>Pasar de la tienda</Boton> : 'Lo que puedes gastar en ti',
    },
    {
      id: 'ahorros', nombre: 'Ahorros', monto: s.patrimonio,
      nota: ajustes.interes > 0 ? `Ganan unos ${pesos(interesMensual(s.patrimonio, ajustes.interes))} al mes, antes de impuestos` : 'Aparte del día a día',
    },
    { id: 'clientes', nombre: 'Clientes', monto: sumar(deudas, 'saldo'), nota: deudas.length === 1 ? '1 le debe a la tienda' : `${deudas.length} le deben a la tienda` },
    ...(prestado.length > 0 ? [{ id: 'prestado', nombre: 'Te deben a ti', monto: sumar(prestado, 'saldo'), nota: nombresDe(prestado) }] : []),
    { id: 'inversiones', nombre: 'Invertido', monto: sumar(invertido, 'saldo'), nota: nombresDe(invertido) || 'En otros negocios' },
    ...(coleccion > 0 ? [{ id: 'coleccion', nombre: 'Colección', monto: coleccion, nota: 'Valor estimado' }] : []),
  ];

  const pendientes = [
    !ajustes.desde && { texto: 'Escribe cuánto tienes hoy para que los saldos sean reales.', boton: 'Poner saldos', ir: () => onVista('ajustes') },
    socio.sinPrecio > 0 && {
      texto: `${socio.sinPrecio === 1 ? 'Falta 1 precio' : `Faltan ${socio.sinPrecio} precios`} de lo que se queda tu socio.`, boton: 'Poner precios', ir: () => onVista('socio'),
    },
    sinCosto.length > 0 && {
      texto: `${sinCosto.length === 1 ? 'Falta el costo de 1 venta o torneo' : `Falta el costo de ${sinCosto.length} ventas o torneos`}. No suma a la ganancia hasta que lo anotes.`,
      boton: 'Anotar costo', ir: () => { onMes(sinCosto[0].fecha.slice(0, 7)); onVista('movimientos'); },
    },
    ajustes.desde && s.personal === 0 && !datos.movimientos.some((m) => TIPOS[m.tipo].personal) && {
      texto: 'Tu dinero personal está en $0. Si tienes plata tuya aparte, anótala.', boton: 'Anotar', ir: () => onVista('ajustes'),
    },
    !(ajustes.tope > 0) && { texto: 'No tienes un límite de gasto personal al mes.', boton: 'Poner límite', ir: () => onVista('ajustes') },
  ].filter(Boolean);

  return (
    <div className='fin-tablero'>
      <div className='fin-lado'>{registrar}</div>

      <div className='fin-centro'>
        <Total partes={partes}>
          {socio.saldo !== 0 && (
            <p className='fin-total-socio'>
              <span>{socio.saldo < 0 ? 'Aparte, le debes a tu socio' : 'Aparte, tu socio te debe'} unos <strong>{pesos(Math.abs(socio.saldo) * ajustes.tasa)}</strong>{socio.sinPrecio > 0 && '. Cambiará cuando pongas los precios que faltan'}.</span>
              <Boton variante='texto' onClick={() => onVista('socio')}>Ver la cuenta</Boton>
            </p>
          )}
        </Total>

        <section className='fin-panel'>
          {selectorMes}
          <dl className='fin-cifras'>
            <div><dt>Entró</dt><dd>{pesos(flujo.entro)}</dd></div>
            <div><dt>Salió</dt><dd>{pesos(flujo.salio)}</dd></div>
            <div><dt>{flujo.entro < flujo.salio ? 'Te faltó' : 'Te quedó'}</dt><dd className={flujo.entro < flujo.salio ? 'cobros-debe' : undefined}>{pesos(Math.abs(flujo.entro - flujo.salio))}</dd></div>
          </dl>
          <DiaADia key={mes} dias={flujo.dias} mes={mes} />
          {ultimos.length > 0 && (
            <>
              <h3>Lo último</h3>
              <ul className='fin-ultimos'>
                {ultimos.map((m) => {
                  const suma = sentido(m.tipo);
                  return (
                    <li key={m.id}>
                      <time dateTime={m.fecha}>{fechaCorta(m.fecha)}</time>
                      <span>{m.categoria || TIPOS[m.tipo].texto}{m.nota && <small>{m.nota}</small>}</span>
                      <strong className={suma > 0 ? 'cobros-bien' : undefined}>{suma > 0 ? '+' : suma < 0 ? '-' : ''}{pesos(m.monto)}</strong>
                    </li>
                  );
                })}
              </ul>
              <Boton variante='texto' onClick={() => onVista('movimientos')}>Ver todos <ArrowRight size={16} aria-hidden='true' /></Boton>
            </>
          )}
          <div className='fin-mitades'>
            <div>
              <h3>Gastaste en lo personal</h3>
              <p className='fin-grande'>{pesos(r.gastoPersonal)}{ajustes.tope > 0 && <span> de {pesos(ajustes.tope)}</span>}</p>
              {ajustes.tope > 0 && (
                <>
                  <progress className={uso > 1 ? 'fin-mal' : uso >= 0.8 ? 'fin-aviso' : undefined} max='1' value={Math.min(1, uso)} aria-label='Parte del tope que ya gastaste' />
                  <p className={uso > 1 ? 'cobros-debe' : 'fin-nota'}>
                    {uso > 1 ? `Te pasaste por ${pesos(r.gastoPersonal - ajustes.tope)}.` : `Te quedan ${pesos(ajustes.tope - r.gastoPersonal)} este mes.`}
                  </p>
                </>
              )}
              {anterior.gastoPersonal > 0 && cambio !== 0 && (
                <p className='fin-nota'>{pesos(Math.abs(cambio))} {cambio > 0 ? 'más' : 'menos'} que en {nombreMes(moverMes(mes, -1))}.</p>
              )}
              {ajustes.tope > 0 && r.sueldo > ajustes.tope && (
                <p className='ui-mensaje-aviso'>Sacaste {pesos(r.sueldo)} de la tienda, más que tu tope.</p>
              )}
              {categorias.length > 0 ? (
                <ul className='fin-categorias-lista'>
                  {categorias.map(([nombre, monto]) => (
                    <li key={nombre}>
                      <span>{nombre}</span><strong>{pesos(monto)}</strong>
                      <i style={{ width: `${(monto / categorias[0][1]) * 100}%` }} aria-hidden='true' />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className='fin-nota'>Aquí verás en qué se te va la plata: mercado, transporte, gustos…</p>
              )}
            </div>
            <div>
              <h3>{r.ganancia < 0 ? 'Perdió la tienda' : 'Ganó la tienda'}</h3>
              <p className={r.ganancia < 0 ? 'fin-grande cobros-debe' : 'fin-grande'}>{pesos(Math.abs(r.ganancia))}</p>
              <dl className='fin-lineas'>
                <div><dt>Entró por ventas y torneos</dt><dd>{pesos(r.ingresos)}</dd></div>
                <div><dt>Ganaste en facturas del socio</dt><dd>{pesos(r.socio)}</dd></div>
                <div><dt>Gastos de la tienda</dt><dd>{pesos(r.gastosTienda)}</dd></div>
                <div><dt>Te pagaste de sueldo</dt><dd>{pesos(r.sueldo)}</dd></div>
              </dl>
              {r.sinCosto > 0 && (
                <p className='ui-mensaje-aviso'>{r.sinCosto === 1 ? 'Falta el costo de 1 ingreso' : `Falta el costo de ${r.sinCosto} ingresos`} de este mes.</p>
              )}
              {r.sinPrecio > 0 && (
                <p className='ui-mensaje-aviso'>{r.sinPrecio === 1 ? 'Falta el precio de 1 producto' : `Faltan los precios de ${r.sinPrecio} productos`} del socio este mes.</p>
              )}
            </div>
          </div>
        </section>

        {torneos.length > 0 && (
          <section className='fin-panel'>
            <div className='fin-pedido-cabeza fin-cabeza-boton'>
              <h2>Torneos de {nombreMes(mes)}</h2>
              <Boton como={Link} variante='texto' to='/admin/torneos'>Ir a torneos <ArrowRight size={16} aria-hidden='true' /></Boton>
            </div>
            <ul className='fin-torneos'>
              {torneos.map((t) => (
                <li key={t.id}>
                  <span><strong>{t.nombre}</strong><small>{fechaCorta(t.fecha)}, {t.jugadores === 0 ? 'sin pagos marcados' : `pagaron ${t.pagaron} de ${t.jugadores} clientes`}</small></span>
                  <span><strong>{pesos(t.cobrado)}</strong><small>{t.deben > 0 ? `deben ${pesos(t.deben)}` : 'nadie debe'}</small></span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {pendientes.length > 0 && (
          <section className='fin-panel'>
            <h2>Para que tus cuentas queden completas</h2>
            <ul className='fin-pendientes'>
              {pendientes.map((p) => (
                <li key={p.boton}>
                  <CircleAlert size={18} aria-hidden='true' />
                  <span>{p.texto}</span>
                  <Boton variante='secundario' onClick={p.ir}>{p.boton}</Boton>
                </li>
              ))}
            </ul>
          </section>
        )}

        {deudas.length > 0 && (
          <section className='fin-panel'>
            <h2>Quién le debe a la tienda</h2>
            <p className='fin-nota'>Toca un nombre para abrir su ficha y registrar un pago. Ahí entra al dinero de la tienda.</p>
            <ul className='fin-deudores'>
              {deudas.map((d) => (
                <li key={d.id}>
                  <Link to={`/admin/clientes?cliente=${d.id}`}>
                    <span>{d.nombre}</span><strong>{pesos(d.saldo)}</strong>
                    <i style={{ width: `${(d.saldo / deudas[0].saldo) * 100}%` }} aria-hidden='true' />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {meDeben}

        <div className='fin-dos'>
          {inversiones}
          <section className='fin-panel'>
            <h2>Sueldo que puedes pagarte</h2>
            {sueldo.faltan > 0 ? (
              <>
                <progress max='3' value={3 - sueldo.faltan} aria-label='Meses cerrados que ya tienes' />
                <p className='fin-nota'>
                  Tienes {3 - sueldo.faltan} de los 3 meses cerrados que hacen falta para calcularlo. Puedes anotar ingresos de meses pasados con su fecha.
                </p>
              </>
            ) : (
              <>
                <p className='fin-grande'>{pesos(sueldo.sueldo)}<span> al mes</span></p>
                <p className='fin-nota'>
                  Es el {ajustes.pctSueldo} % de lo que ganó la tienda en promedio en sus meses más flojos: {sueldo.flojos.map((m) => nombreMes(m.mes)).join(', ')}. Solo es confiable si esos meses están completos.
                </p>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
