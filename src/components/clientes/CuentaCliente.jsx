import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import {
  actualizarPrestamo,
  anularMovimiento,
  crearPrestamo,
  movimientosDe,
  prestamosDe,
  registrarMovimiento,
  registrarPago,
  venderItemACuenta,
} from '../../lib/cuentas.js';
import BuscadorItem from './BuscadorItem.jsx';
import { hoy } from '../../lib/fechas.js';
import { pesos } from '../../lib/pesos.js';
import { enlaceWhatsapp } from '../../lib/whatsapp.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Etiqueta from '../ui/Etiqueta.jsx';
import Modal from '../ui/Modal.jsx';
import Pestanas from '../ui/Pestanas.jsx';

const METODOS = { efectivo: 'efectivo', bre_b: 'Bre-B', otro: 'otro medio', carta: 'con una carta o producto' };
const PRESTAMOS = { prestada: ['Prestada', 'aviso'], devuelta: ['Devuelta', 'ok'], no_devuelta: ['No devuelta', 'mal'] };

const textoRecordatorio = ({ nombre, saldo }) =>
  `¡Hola ${nombre}! Te escribimos de CCGamingStore. Tienes un saldo pendiente de ${pesos(saldo)}. Puedes pagar por Bre-B a la llave 1192799729 (Brayan Arenas) y enviarnos el comprobante por aquí. ¡Gracias!`;

export default function CuentaCliente({ cliente, onCambio }) {
  const [movs, setMovs] = useState(null); // null mientras cargan
  const [prest, setPrest] = useState([]);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [abono, setAbono] = useState({ monto: '', metodo: 'efectivo', nota: '' });
  const [cargo, setCargo] = useState({ descripcion: '', monto: '', promesa: '' });
  const [item, setItem] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [prestamo, setPrestamo] = useState({ descripcion: '', devolucion: '' });
  const [itemPrestado, setItemPrestado] = useState(null);
  const [cantidadPrestada, setCantidadPrestada] = useState(1);
  const [accion, setAccion] = useState('pago');
  const [porAnular, setPorAnular] = useState(null);
  const [porCobrar, setPorCobrar] = useState(null);
  const [valor, setValor] = useState('');

  const recargar = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([movimientosDe(cliente.id), prestamosDe(cliente.id)]);
      setMovs(m);
      setPrest(p);
    } catch (e) {
      setError(e.message);
    }
  }, [cliente.id]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  async function ejecutar(fn) {
    setError('');
    setOcupado(true);
    try {
      await fn();
      await recargar();
      await onCambio();
    } catch (e) {
      setError(e.message);
    }
    setOcupado(false);
  }

  function guardarAbono(e) {
    e.preventDefault();
    const monto = Number(abono.monto);
    if (!(monto > 0)) return setError('Escribe el valor del abono.');
    ejecutar(async () => {
      await registrarPago({ jugadorId: cliente.id, monto, metodo: abono.metodo, nota: abono.nota.trim() });
      setAbono({ monto: '', metodo: 'efectivo', nota: '' });
    });
  }

  function guardarCargo(e) {
    e.preventDefault();
    const monto = Number(cargo.monto);
    if (!(monto > 0) || (!item && !cargo.descripcion.trim())) return setError('Escribe qué se vendió y su valor.');
    ejecutar(async () => {
      const descripcion = cargo.descripcion.trim();
      if (item) {
        await venderItemACuenta({
          jugadorId: cliente.id,
          item,
          cantidad,
          monto: monto * cantidad,
          descripcion: cantidad > 1 ? `${cantidad} × ${item.nombre} a ${pesos(monto)} cada una` : item.nombre,
          fechaPromesa: cargo.promesa,
        });
      } else {
        await registrarMovimiento({
          jugador_id: cliente.id,
          tipo: 'cargo_venta',
          monto,
          descripcion,
          item_tipo: 'otro',
          fecha_promesa: cargo.promesa || null,
        });
      }
      setCargo({ descripcion: '', monto: '', promesa: '' });
      setItem(null);
    });
  }

  function elegirItem(it) {
    setItem(it);
    setCantidad(1);
    setCargo({ ...cargo, descripcion: it?.nombre ?? '', monto: it?.precio ? String(it.precio) : '' });
  }

  function guardarPrestamo(e) {
    e.preventDefault();
    if (!itemPrestado && !prestamo.descripcion.trim()) return setError('Elige o escribe qué se presta.');
    ejecutar(async () => {
      await crearPrestamo({
        jugador_id: cliente.id,
        descripcion: itemPrestado ? `${cantidadPrestada > 1 ? `${cantidadPrestada} × ` : ''}${itemPrestado.nombre}` : prestamo.descripcion.trim(),
        item_tipo: itemPrestado?.tipo ?? 'otro',
        item_id: itemPrestado ? String(itemPrestado.id) : null,
        cantidad: itemPrestado ? cantidadPrestada : 1,
        fecha_devolucion: prestamo.devolucion || null,
      });
      setPrestamo({ descripcion: '', devolucion: '' });
      setItemPrestado(null);
    });
  }

  function anular(m) {
    setPorAnular(null);
    ejecutar(() => anularMovimiento(m.id));
  }

  function marcarPrestamo(p, estado) {
    ejecutar(() =>
      actualizarPrestamo(p.id, {
        estado,
        fecha_devolucion: estado === 'devuelta' ? hoy() : p.fecha_devolucion,
      })
    );
  }

  function cobrarPrestamo(p) {
    const monto = Number(valor);
    if (!(monto > 0)) return;
    setPorCobrar(null);
    ejecutar(async () => {
      await registrarMovimiento({
        jugador_id: cliente.id,
        tipo: 'cargo_venta',
        monto,
        descripcion: `No devolvió: ${p.descripcion}`,
      });
      await actualizarPrestamo(p.id, { estado: 'no_devuelta' });
    });
  }

  const wa = cliente.saldo > 0 ? enlaceWhatsapp(cliente.telefono, textoRecordatorio(cliente)) : null;
  const abiertos = prest.filter((p) => p.estado === 'prestada');

  return (
    <div className='cuenta-cliente'>
      <section className='cuenta-cliente-saldo'>
        <div>
          <p className='cuenta-nota'>{cliente.saldo > 0 ? 'Debe' : cliente.saldo < 0 ? 'A favor' : 'Saldo'}</p>
          <strong className={cliente.saldo > 0 ? 'cobros-debe' : 'cobros-bien'}>{cliente.saldo === 0 ? 'Al día' : pesos(Math.abs(cliente.saldo))}</strong>
        </div>
        {wa && (
          <Boton como='a' variante='secundario' href={wa} target='_blank' rel='noreferrer'>
            <MessageCircle size={18} aria-hidden='true' /> Recordar por WhatsApp
          </Boton>
        )}
      </section>

      {error && <p className='ui-mensaje-mal admin-aviso' role='alert'>{error}</p>}

      <section>
        <Pestanas
          etiqueta='Qué quieres anotar'
          activa={accion}
          onCambiar={setAccion}
          opciones={[{ id: 'pago', texto: 'Registrar pago' }, { id: 'fiar', texto: 'Fiar' }, { id: 'prestar', texto: 'Prestar' }]}
        />

        {accion === 'pago' && (
          <form onSubmit={guardarAbono} className='cobros-formulario'>
            <Campo etiqueta='Valor (COP)' type='number' min='1' value={abono.monto} onChange={(e) => setAbono({ ...abono, monto: e.target.value })} />
            <Campo etiqueta='Pagó con' como='select' value={abono.metodo} onChange={(e) => setAbono({ ...abono, metodo: e.target.value })}>
              <option value='efectivo'>Efectivo</option>
              <option value='bre_b'>Bre-B</option>
              <option value='carta'>Una carta o producto</option>
              <option value='otro'>Otro</option>
            </Campo>
            {abono.metodo === 'carta' && <p className='cobros-ancho cuenta-nota'>Baja la deuda, pero no suma al dinero de la tienda. Escribe en la nota qué recibiste.</p>}
            <Campo className='cobros-ancho' etiqueta='Nota (opcional)' value={abono.nota} onChange={(e) => setAbono({ ...abono, nota: e.target.value })} />
            <Boton type='submit' disabled={ocupado}>Guardar pago</Boton>
          </form>
        )}

        {accion === 'fiar' && (
          <form onSubmit={guardarCargo} className='cobros-formulario'>
            <BuscadorItem item={item} cantidad={cantidad} onElegir={elegirItem} onCantidad={setCantidad} />
            {!item && <Campo className='cobros-ancho' etiqueta='O escribe qué se vendió' value={cargo.descripcion} onChange={(e) => setCargo({ ...cargo, descripcion: e.target.value })} />}
            <Campo etiqueta={item ? 'Precio de cada una (COP)' : 'Valor (COP)'} type='number' min='1' value={cargo.monto} onChange={(e) => setCargo({ ...cargo, monto: e.target.value })} />
            <Campo etiqueta='Promete pagar el (opcional)' type='date' value={cargo.promesa} onChange={(e) => setCargo({ ...cargo, promesa: e.target.value })} />
            {item && (
              <p className='cobros-ancho cuenta-nota'>
                Queda debiendo {pesos(Number(cargo.monto) * cantidad)} y se {cantidad === 1 ? 'descuenta 1 unidad' : `descuentan ${cantidad} unidades`} de la tienda.
              </p>
            )}
            <Boton type='submit' disabled={ocupado}>Guardar venta fiada</Boton>
          </form>
        )}

        {accion === 'prestar' && (
          <form onSubmit={guardarPrestamo} className='cobros-formulario'>
            <BuscadorItem
              coleccion
              item={itemPrestado}
              cantidad={cantidadPrestada}
              onElegir={(it) => {
                setItemPrestado(it);
                setCantidadPrestada(1);
              }}
              onCantidad={setCantidadPrestada}
            />
            {!itemPrestado && <Campo etiqueta='O escribe qué se presta' value={prestamo.descripcion} onChange={(e) => setPrestamo({ ...prestamo, descripcion: e.target.value })} />}
            <Campo etiqueta='La devuelve el (opcional)' type='date' value={prestamo.devolucion} onChange={(e) => setPrestamo({ ...prestamo, devolucion: e.target.value })} />
            {itemPrestado && itemPrestado.tipo !== 'coleccion' && <p className='cobros-ancho cuenta-nota'>Sale de las unidades de la tienda y vuelve cuando la devuelva.</p>}
            <Boton type='submit' disabled={ocupado}>Guardar préstamo</Boton>
          </form>
        )}
      </section>

      {prest.length > 0 && (
        <section>
          <h3>Préstamos ({abiertos.length} por devolver)</h3>
          <ul className='cobros-lista'>
            {prest.map((p) => {
              const [estado, tono] = PRESTAMOS[p.estado] ?? [p.estado];
              return (
                <li key={p.id}>
                  <div>
                    <strong>{p.descripcion}</strong>
                    <p className='cuenta-nota'>
                      Prestada el {p.fecha_prestamo}{p.estado === 'prestada' && p.fecha_devolucion ? `, debe volver el ${p.fecha_devolucion}` : ''}
                    </p>
                  </div>
                  <Etiqueta tono={tono}>{estado}</Etiqueta>
                  {p.estado === 'prestada' && (
                    <div className='cobros-botones'>
                      <Boton variante='secundario' disabled={ocupado} onClick={() => marcarPrestamo(p, 'devuelta')}>La devolvió</Boton>
                      <Boton variante='secundario' disabled={ocupado} onClick={() => { setValor(''); setPorCobrar(p); }}>Cobrarla</Boton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h3>Historial</h3>
        {!movs || movs.length === 0 ? (
          <p className='cuenta-nota'>{movs ? 'Todavía no hay movimientos.' : error ? 'No se pudo cargar el historial.' : 'Cargando…'}</p>
        ) : (
          <ul className='cobros-lista'>
            {movs.map((m) => (
              <li key={m.id} className={m.anulado ? 'cobros-anulado' : undefined}>
                <div>
                  <strong>{m.descripcion || m.tipo}</strong>
                  <p className='cuenta-nota'>
                    {new Date(m.creado_en).toLocaleDateString('es-CO')}
                    {m.metodo ? `, ${METODOS[m.metodo] ?? m.metodo}` : ''}
                    {m.fecha_promesa && !m.anulado ? `, promete pagar el ${m.fecha_promesa}` : ''}
                  </p>
                </div>
                <strong className={m.anulado ? undefined : m.tipo === 'abono' ? 'cobros-bien' : 'cobros-debe'}>
                  {m.tipo === 'abono' ? '−' : '+'}{pesos(m.monto)}
                </strong>
                {m.anulado ? <Etiqueta>Anulado</Etiqueta> : <Boton variante='texto' disabled={ocupado} onClick={() => setPorAnular(m)}>Anular</Boton>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {porAnular && (
        <Modal
          titulo='Anular movimiento'
          onCerrar={() => setPorAnular(null)}
          pie={
            <>
              <Boton variante='secundario' onClick={() => setPorAnular(null)}>No anular</Boton>
              <Boton variante='peligro' onClick={() => anular(porAnular)}>Anular</Boton>
            </>
          }
        >
          <p>“{porAnular.descripcion || porAnular.tipo}” por {pesos(porAnular.monto)} deja de contar en el saldo. Sigue en el historial como anulado.{porAnular.item_id && ' Sus unidades vuelven a la tienda.'}</p>
        </Modal>
      )}

      {porCobrar && (
        <Modal
          titulo='Cobrar carta no devuelta'
          onCerrar={() => setPorCobrar(null)}
          pie={
            <>
              <Boton variante='secundario' onClick={() => setPorCobrar(null)}>Cancelar</Boton>
              <Boton disabled={!(Number(valor) > 0)} onClick={() => cobrarPrestamo(porCobrar)}>Cobrar</Boton>
            </>
          }
        >
          <Campo etiqueta={`Valor de “${porCobrar.descripcion}” (COP)`} type='number' min='1' data-foco value={valor} onChange={(e) => setValor(e.target.value)} />
          {porCobrar.item_tipo === 'coleccion' && <p className='cuenta-nota'>La carta sigue en tu colección. Quítala allá si ya no la tienes.</p>}
        </Modal>
      )}
    </div>
  );
}
