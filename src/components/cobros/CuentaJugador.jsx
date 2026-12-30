import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import {
  actualizarPrestamo,
  anularMovimiento,
  buscarItemsInventario,
  crearPrestamo,
  movimientosDe,
  prestamosDe,
  registrarMovimiento,
  venderItemACuenta,
} from '../../lib/cuentas.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Etiqueta from '../ui/Etiqueta.jsx';
import Modal from '../ui/Modal.jsx';
import Pestanas from '../ui/Pestanas.jsx';

const cop = (n) => `$${Number(n || 0).toLocaleString('es-CO')} COP`;
const METODOS = { efectivo: 'efectivo', bre_b: 'Bre-B', otro: 'otro medio' };
const PRESTAMOS = { prestada: ['Prestada', 'aviso'], devuelta: ['Devuelta', 'ok'], no_devuelta: ['No devuelta', 'mal'] };

function soloDigitos(t) {
  return String(t || '').split('').filter((c) => c >= '0' && c <= '9').join('');
}

function urlRecordatorio(j) {
  const d = soloDigitos(j.telefono);
  if (!d) return null;
  const numero = d.length === 10 ? `57${d}` : d;
  const texto = `¡Hola ${j.nombre}! Te escribimos de Capsule Corp Gaming. Tienes un saldo pendiente de ${cop(j.saldo)}. Puedes pagar por Bre-B a la llave 1192799729 (Brayan Arenas) y enviarnos el comprobante por aquí. ¡Gracias!`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export default function CuentaJugador({ jugador, onCambio }) {
  const [movs, setMovs] = useState([]);
  const [prest, setPrest] = useState([]);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [abono, setAbono] = useState({ monto: '', metodo: 'efectivo', nota: '' });
  const [cargo, setCargo] = useState({ descripcion: '', monto: '', promesa: '' });
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState([]);
  const [item, setItem] = useState(null);
  const [prestamo, setPrestamo] = useState({ descripcion: '', devolucion: '' });
  const [accion, setAccion] = useState('pago');
  const [porAnular, setPorAnular] = useState(null);
  const [porCobrar, setPorCobrar] = useState(null);
  const [valor, setValor] = useState('');

  const recargar = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([movimientosDe(jugador.id), prestamosDe(jugador.id)]);
      setMovs(m);
      setPrest(p);
    } catch (e) {
      setError(e.message);
    }
  }, [jugador.id]);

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
      await registrarMovimiento({
        jugador_id: jugador.id,
        tipo: 'abono',
        monto,
        metodo: abono.metodo,
        descripcion: abono.nota.trim() || 'Abono',
      });
      setAbono({ monto: '', metodo: 'efectivo', nota: '' });
    });
  }

  function guardarCargo(e) {
    e.preventDefault();
    const monto = Number(cargo.monto);
    if (!(monto > 0) || !cargo.descripcion.trim()) return setError('Escribe qué se vendió y su valor.');
    ejecutar(async () => {
      const descripcion = cargo.descripcion.trim();
      if (item) {
        await venderItemACuenta({ jugadorId: jugador.id, item, monto, descripcion, fechaPromesa: cargo.promesa });
      } else {
        await registrarMovimiento({
          jugador_id: jugador.id,
          tipo: 'cargo_venta',
          monto,
          descripcion,
          item_tipo: 'otro',
          fecha_promesa: cargo.promesa || null,
        });
      }
      setCargo({ descripcion: '', monto: '', promesa: '' });
      setItem(null);
      setBusqueda('');
      setResultados([]);
    });
  }

  async function buscar(texto) {
    setBusqueda(texto);
    try {
      setResultados(await buscarItemsInventario(texto));
    } catch (e) {
      setError(e.message);
    }
  }

  function elegirItem(it) {
    setItem(it);
    setCargo({ ...cargo, descripcion: it.nombre, monto: String(it.precio || '') });
    setResultados([]);
    setBusqueda('');
  }

  function guardarPrestamo(e) {
    e.preventDefault();
    if (!prestamo.descripcion.trim()) return setError('Escribe qué carta se presta.');
    ejecutar(async () => {
      await crearPrestamo({
        jugador_id: jugador.id,
        descripcion: prestamo.descripcion.trim(),
        item_tipo: 'carta',
        fecha_devolucion: prestamo.devolucion || null,
      });
      setPrestamo({ descripcion: '', devolucion: '' });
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
        fecha_devolucion: estado === 'devuelta' ? new Date().toISOString().slice(0, 10) : p.fecha_devolucion,
      })
    );
  }

  function cobrarPrestamo(p) {
    const monto = Number(valor);
    if (!(monto > 0)) return;
    setPorCobrar(null);
    ejecutar(async () => {
      await registrarMovimiento({
        jugador_id: jugador.id,
        tipo: 'cargo_venta',
        monto,
        descripcion: `No devolvió: ${p.descripcion}`,
      });
      await actualizarPrestamo(p.id, { estado: 'no_devuelta' });
    });
  }

  const wa = jugador.saldo > 0 ? urlRecordatorio(jugador) : null;
  const abiertos = prest.filter((p) => p.estado === 'prestada');

  return (
    <div className='cuenta-jugador'>
      <section className='cobros-panel cuenta-jugador-cabeza'>
        <div>
          <h2>{jugador.nombre}</h2>
          <p className='cuenta-nota'>
            {[jugador.nickname && `@${jugador.nickname}`, jugador.bandai_id && `Bandai ${jugador.bandai_id}`, jugador.telefono].filter(Boolean).join(', ')}
          </p>
          {jugador.user_id && <p className='cuenta-nota'>Tiene cuenta en la página</p>}
        </div>
        <div>
          <p className='cuenta-nota'>{jugador.saldo > 0 ? 'Debe' : jugador.saldo < 0 ? 'A favor' : 'Saldo'}</p>
          <strong className={jugador.saldo > 0 ? 'cobros-debe' : 'cobros-bien'}>{jugador.saldo === 0 ? 'Al día' : cop(Math.abs(jugador.saldo))}</strong>
        </div>
        {wa && (
          <Boton como='a' variante='secundario' href={wa} target='_blank' rel='noreferrer'>
            <MessageCircle size={18} aria-hidden='true' /> Recordar por WhatsApp
          </Boton>
        )}
      </section>

      {error && <p className='ui-mensaje-mal admin-aviso' role='alert'>{error}</p>}

      <section className='cobros-panel'>
        <Pestanas
          etiqueta='Qué quieres anotar'
          activa={accion}
          onCambiar={setAccion}
          opciones={[{ id: 'pago', texto: 'Registrar pago' }, { id: 'fiar', texto: 'Fiar' }, { id: 'prestar', texto: 'Prestar carta' }]}
        />

        {accion === 'pago' && (
          <form onSubmit={guardarAbono} className='cobros-formulario'>
            <Campo etiqueta='Valor (COP)' type='number' min='1' value={abono.monto} onChange={(e) => setAbono({ ...abono, monto: e.target.value })} />
            <Campo etiqueta='Pagó con' como='select' value={abono.metodo} onChange={(e) => setAbono({ ...abono, metodo: e.target.value })}>
              <option value='efectivo'>Efectivo</option>
              <option value='bre_b'>Bre-B</option>
              <option value='otro'>Otro</option>
            </Campo>
            <Campo className='cobros-ancho' etiqueta='Nota (opcional)' value={abono.nota} onChange={(e) => setAbono({ ...abono, nota: e.target.value })} />
            <Boton type='submit' disabled={ocupado}>Guardar pago</Boton>
          </form>
        )}

        {accion === 'fiar' && (
          <form onSubmit={guardarCargo} className='cobros-formulario'>
            <div className='cobros-ancho cobros-inventario'>
              <Campo etiqueta='Buscar en el inventario (opcional)' type='search' autoComplete='off' value={busqueda} onChange={(e) => buscar(e.target.value)} />
              {resultados.length > 0 && (
                <ul>
                  {resultados.map((r) => (
                    <li key={`${r.tipo}-${r.id}`}>
                      <button type='button' onClick={() => elegirItem(r)}>
                        <span>{r.nombre}</span>
                        <span className='cuenta-nota'>{cop(r.precio)}, quedan {r.stock}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {item && <p className='cobros-ancho cuenta-nota'>Al guardar se descuenta 1 unidad de {item.nombre}.</p>}
            <Campo className='cobros-ancho' etiqueta='Qué se vendió' value={cargo.descripcion} onChange={(e) => setCargo({ ...cargo, descripcion: e.target.value })} />
            <Campo etiqueta='Valor (COP)' type='number' min='1' value={cargo.monto} onChange={(e) => setCargo({ ...cargo, monto: e.target.value })} />
            <Campo etiqueta='Promete pagar el (opcional)' type='date' value={cargo.promesa} onChange={(e) => setCargo({ ...cargo, promesa: e.target.value })} />
            <Boton type='submit' disabled={ocupado}>Guardar venta fiada</Boton>
          </form>
        )}

        {accion === 'prestar' && (
          <form onSubmit={guardarPrestamo} className='cobros-formulario'>
            <Campo etiqueta='Qué carta se presta' value={prestamo.descripcion} onChange={(e) => setPrestamo({ ...prestamo, descripcion: e.target.value })} />
            <Campo etiqueta='La devuelve el (opcional)' type='date' value={prestamo.devolucion} onChange={(e) => setPrestamo({ ...prestamo, devolucion: e.target.value })} />
            <Boton type='submit' disabled={ocupado}>Guardar préstamo</Boton>
          </form>
        )}
      </section>

      {prest.length > 0 && (
        <section className='cobros-panel'>
          <h3>Cartas prestadas ({abiertos.length} por devolver)</h3>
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

      <section className='cobros-panel'>
        <h3>Historial</h3>
        {movs.length === 0 ? (
          <p className='cuenta-nota'>Todavía no hay movimientos.</p>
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
                  {m.tipo === 'abono' ? '−' : '+'}{cop(m.monto)}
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
          <p>“{porAnular.descripcion || porAnular.tipo}” por {cop(porAnular.monto)} deja de contar en el saldo. Sigue en el historial como anulado.</p>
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
        </Modal>
      )}
    </div>
  );
}
