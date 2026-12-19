import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, UserPlus, Trophy, Wallet, Search } from 'lucide-react';
import Cargando from '../components/Cargando.jsx';
import {
  listarJugadoresConSaldo,
  crearJugador,
  movimientosDe,
  registrarMovimiento,
  anularMovimiento,
  prestamosDe,
  crearPrestamo,
  actualizarPrestamo,
  buscarItemsInventario,
  descontarStock,
  listarTorneosCobro,
  cargosDeTorneo,
  cobrarParticipante,
} from '../lib/cuentas.js';

const SUAVE = 'var(--texto-suave, #a1a1aa)';
const BORDE = '1px solid var(--borde, rgba(255, 255, 255, 0.1))';
const cop = (n) => `$${Number(n || 0).toLocaleString('es-CO')} COP`;
const CAMPO = {
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid var(--borde, rgba(255, 255, 255, 0.15))',
  background: 'var(--fondo, #18181b)',
  color: 'var(--texto, #fff)',
  fontSize: '13px',
  minWidth: 0,
};
const boton = (color) => ({
  padding: '8px 12px',
  borderRadius: '8px',
  border: color ? 'none' : BORDE,
  background: color || 'transparent',
  color: color ? '#000' : 'var(--texto, #fff)',
  fontWeight: 700,
  fontSize: '13px',
  cursor: 'pointer',
});
const TARJETA = { border: BORDE, borderRadius: '14px', padding: '16px', background: 'var(--fondo-tarjeta, rgba(255, 255, 255, 0.03))' };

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

function CuentaJugador({ jugador, onCambio }) {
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
      if (item) await descontarStock(item, 1);
      await registrarMovimiento({
        jugador_id: jugador.id,
        tipo: 'cargo_venta',
        monto,
        descripcion: cargo.descripcion.trim(),
        item_tipo: item ? item.tipo : 'otro',
        item_id: item ? String(item.id) : null,
        cantidad: item ? 1 : null,
        fecha_promesa: cargo.promesa || null,
      });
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
    if (!window.confirm('¿Anular este movimiento? Queda en el historial como anulado.')) return;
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
    const texto = window.prompt(`¿En cuánto se cobra "${p.descripcion}"? (valor en pesos)`);
    const monto = Number(texto);
    if (!(monto > 0)) return;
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ ...TARJETA, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '10px' }}>
        <div>
          <strong style={{ fontSize: '17px' }}>{jugador.nombre}</strong>
          <div style={{ color: SUAVE, fontSize: '12.5px' }}>
            {jugador.nickname ? `@${jugador.nickname}` : ''} {jugador.bandai_id ? `· Bandai ${jugador.bandai_id}` : ''}
            {jugador.telefono ? ` · ${jugador.telefono}` : ''}
          </div>
          {jugador.user_id && <div style={{ color: '#4ade80', fontSize: '12px' }}>Con cuenta en la web</div>}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ color: SUAVE, fontSize: '12px' }}>Saldo</div>
          <strong style={{ fontSize: '20px', color: jugador.saldo > 0 ? '#f87171' : '#22c55e' }}>
            {jugador.saldo > 0 ? `Debe ${cop(jugador.saldo)}` : jugador.saldo < 0 ? `A favor ${cop(-jugador.saldo)}` : 'Al día'}
          </strong>
          {wa && (
            <div style={{ marginTop: '6px' }}>
              <a href={wa} target='_blank' rel='noreferrer' style={{ ...boton('#25D366'), textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <MessageCircle size={14} /> Recordar por WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>

      {error && <p style={{ color: '#f87171', fontSize: '13px', margin: 0 }}>{error}</p>}

      <form onSubmit={guardarAbono} style={{ ...TARJETA, display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <strong style={{ fontSize: '14px', width: '100%' }}>Registrar pago (abono)</strong>
        <input type='number' min='1' placeholder='Valor' value={abono.monto} onChange={(e) => setAbono({ ...abono, monto: e.target.value })} style={{ ...CAMPO, width: '120px' }} />
        <select value={abono.metodo} onChange={(e) => setAbono({ ...abono, metodo: e.target.value })} style={CAMPO}>
          <option value='efectivo'>Efectivo</option>
          <option value='bre_b'>Bre-B</option>
          <option value='otro'>Otro</option>
        </select>
        <input type='text' placeholder='Nota (opcional)' value={abono.nota} onChange={(e) => setAbono({ ...abono, nota: e.target.value })} style={{ ...CAMPO, flex: 1, minWidth: '140px' }} />
        <button type='submit' disabled={ocupado} style={boton('#22c55e')}>Guardar pago</button>
      </form>

      <form onSubmit={guardarCargo} style={{ ...TARJETA, display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <strong style={{ fontSize: '14px', width: '100%' }}>Venta fiada</strong>
        <div style={{ width: '100%', position: 'relative' }}>
          <input type='text' placeholder='Buscar carta o accesorio del inventario (opcional)' value={busqueda} onChange={(e) => buscar(e.target.value)} style={{ ...CAMPO, width: '100%', boxSizing: 'border-box' }} />
          {resultados.length > 0 && (
            <div style={{ position: 'absolute', zIndex: 5, left: 0, right: 0, background: 'var(--fondo, #18181b)', border: BORDE, borderRadius: '8px', maxHeight: '200px', overflowY: 'auto' }}>
              {resultados.map((r) => (
                <button key={`${r.tipo}-${r.id}`} type='button' onClick={() => elegirItem(r)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 10px', background: 'transparent', border: 'none', color: 'var(--texto, #fff)', cursor: 'pointer', fontSize: '13px' }}>
                  {r.nombre} · {cop(r.precio)} · stock {r.stock}
                </button>
              ))}
            </div>
          )}
        </div>
        {item && <div style={{ width: '100%', fontSize: '12.5px', color: '#4ade80' }}>Del inventario: {item.nombre}. Se descuenta 1 de stock al guardar.</div>}
        <input type='text' placeholder='Qué se vendió' value={cargo.descripcion} onChange={(e) => setCargo({ ...cargo, descripcion: e.target.value })} style={{ ...CAMPO, flex: 1, minWidth: '160px' }} />
        <input type='number' min='1' placeholder='Valor' value={cargo.monto} onChange={(e) => setCargo({ ...cargo, monto: e.target.value })} style={{ ...CAMPO, width: '120px' }} />
        <label style={{ fontSize: '12px', color: SUAVE }}>
          Promete pagar
          <input type='date' value={cargo.promesa} onChange={(e) => setCargo({ ...cargo, promesa: e.target.value })} style={{ ...CAMPO, marginLeft: '6px' }} />
        </label>
        <button type='submit' disabled={ocupado} style={boton('#fbbf24')}>Fiar</button>
      </form>

      <form onSubmit={guardarPrestamo} style={{ ...TARJETA, display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        <strong style={{ fontSize: '14px', width: '100%' }}>Préstamo de carta (no es venta)</strong>
        <input type='text' placeholder='Qué carta se presta' value={prestamo.descripcion} onChange={(e) => setPrestamo({ ...prestamo, descripcion: e.target.value })} style={{ ...CAMPO, flex: 1, minWidth: '160px' }} />
        <label style={{ fontSize: '12px', color: SUAVE }}>
          Devuelve el
          <input type='date' value={prestamo.devolucion} onChange={(e) => setPrestamo({ ...prestamo, devolucion: e.target.value })} style={{ ...CAMPO, marginLeft: '6px' }} />
        </label>
        <button type='submit' disabled={ocupado} style={boton('#38bdf8')}>Prestar</button>
      </form>

      {prest.length > 0 && (
        <div style={TARJETA}>
          <strong style={{ fontSize: '14px' }}>Préstamos ({abiertos.length} pendientes de devolver)</strong>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
            {prest.map((p) => (
              <div key={p.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', fontSize: '13px' }}>
                <span>
                  {p.descripcion} · prestada el {p.fecha_prestamo}
                  {p.estado === 'prestada' && p.fecha_devolucion ? ` · debe volver el ${p.fecha_devolucion}` : ''}
                  {' '}· <strong style={{ color: p.estado === 'prestada' ? '#fbbf24' : p.estado === 'devuelta' ? '#22c55e' : '#f87171' }}>{p.estado === 'no_devuelta' ? 'no devuelta' : p.estado}</strong>
                </span>
                {p.estado === 'prestada' && (
                  <span style={{ display: 'flex', gap: '6px' }}>
                    <button type='button' onClick={() => marcarPrestamo(p, 'devuelta')} style={boton()}>Devuelta</button>
                    <button type='button' onClick={() => cobrarPrestamo(p)} style={boton()}>No devolvió: cobrar</button>
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={TARJETA}>
        <strong style={{ fontSize: '14px' }}>Historial</strong>
        {movs.length === 0 ? (
          <p style={{ color: SUAVE, fontSize: '13px' }}>Sin movimientos todavía.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
            {movs.map((m) => (
              <div key={m.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', fontSize: '13px', opacity: m.anulado ? 0.45 : 1 }}>
                <span>
                  {new Date(m.creado_en).toLocaleDateString('es-CO')} · {m.descripcion || m.tipo}
                  {m.metodo ? ` (${m.metodo === 'bre_b' ? 'Bre-B' : m.metodo})` : ''}
                  {m.fecha_promesa && !m.anulado ? ` · promete pagar el ${m.fecha_promesa}` : ''}
                  {m.anulado ? ' · ANULADO' : ''}
                </span>
                <span style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <strong style={{ color: m.tipo === 'abono' ? '#22c55e' : '#f87171' }}>
                    {m.tipo === 'abono' ? '-' : '+'}{cop(m.monto)}
                  </strong>
                  {!m.anulado && (
                    <button type='button' onClick={() => anular(m)} style={{ ...boton(), padding: '4px 8px', fontSize: '11px' }}>Anular</button>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CobroTorneo({ onCambio }) {
  const [torneos, setTorneos] = useState(null);
  const [torneoId, setTorneoId] = useState('');
  const [cobrados, setCobrados] = useState([]);
  const [promesa, setPromesa] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    listarTorneosCobro()
      .then((t) => {
        setTorneos(t);
        if (t.length > 0) setTorneoId(t[0].id);
      })
      .catch((e) => {
        setError(e.message);
        setTorneos([]);
      });
  }, []);

  const torneo = (torneos || []).find((t) => t.id === torneoId) || null;

  const cargarCobrados = useCallback(async () => {
    if (!torneoId) return;
    try {
      setCobrados(await cargosDeTorneo(torneoId));
    } catch (e) {
      setError(e.message);
    }
  }, [torneoId]);

  useEffect(() => {
    cargarCobrados();
  }, [cargarCobrados]);

  if (torneos === null) return <Cargando texto='Cargando torneos…' />;
  if (torneos.length === 0) {
    return (
      <div style={{ ...TARJETA, color: SUAVE }}>
        <p>Todavía no hay torneos. Crea uno en <Link to='/admin/torneos'>Gestión de Torneos</Link>, registra a los jugadores y vuelve aquí para cobrar.</p>
        {error && <p style={{ color: '#f87171' }}>{error}</p>}
      </div>
    );
  }

  const participantes = Array.isArray(torneo?.participantes) ? torneo.participantes : [];
  const yaCargado = (p) =>
    cobrados.some(
      (c) =>
        (p.bandaiId && c.jugadores?.bandai_id === p.bandaiId) ||
        (c.jugadores?.nickname && c.jugadores.nickname === (p.nickname || p.nombre))
    );
  const pendientes = participantes.filter((p) => !yaCargado(p));

  async function cobrar(p, pagaAhora, metodo) {
    setError('');
    setMensaje('');
    setOcupado(true);
    try {
      await cobrarParticipante({ torneo, participante: p, pagaAhora, metodo, fechaPromesa: promesa });
      await cargarCobrados();
      await onCambio();
    } catch (e) {
      setError(`${p.nickname || p.nombre}: ${e.message}`);
    }
    setOcupado(false);
  }

  async function cargarTodosComoDeuda() {
    if (!window.confirm(`¿Cargar la inscripción como deuda a los ${pendientes.length} jugadores pendientes?`)) return;
    setError('');
    setOcupado(true);
    let ok = 0;
    for (const p of pendientes) {
      try {
        await cobrarParticipante({ torneo, participante: p, pagaAhora: false, fechaPromesa: promesa });
        ok += 1;
      } catch (e) {
        setError(`${p.nickname || p.nombre}: ${e.message}`);
      }
    }
    setMensaje(`${ok} jugadores cargados como deuda.`);
    await cargarCobrados();
    await onCambio();
    setOcupado(false);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ ...TARJETA, display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <select value={torneoId} onChange={(e) => setTorneoId(e.target.value)} style={{ ...CAMPO, flex: 1, minWidth: '200px' }}>
          {torneos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nombre} · {new Date(t.fecha).toLocaleDateString('es-CO')}
            </option>
          ))}
        </select>
        <span style={{ fontSize: '13px', color: SUAVE }}>Inscripción: {cop(torneo?.costo_inscripcion)}</span>
        <label style={{ fontSize: '12px', color: SUAVE }}>
          Fecha prometida (si queda debiendo)
          <input type='date' value={promesa} onChange={(e) => setPromesa(e.target.value)} style={{ ...CAMPO, marginLeft: '6px' }} />
        </label>
      </div>

      {error && <p style={{ color: '#f87171', fontSize: '13px', margin: 0 }}>{error}</p>}
      {mensaje && <p style={{ color: '#22c55e', fontSize: '13px', margin: 0 }}>{mensaje}</p>}

      {participantes.length === 0 ? (
        <p style={{ color: SUAVE }}>Este torneo no tiene jugadores registrados.</p>
      ) : (
        <>
          {pendientes.length > 0 && (
            <button type='button' disabled={ocupado} onClick={cargarTodosComoDeuda} style={{ ...boton('#fbbf24'), alignSelf: 'flex-start' }}>
              Cargar a todos los pendientes como deuda ({pendientes.length})
            </button>
          )}
          {participantes.map((p, idx) => (
            <div key={p.id || idx} style={{ ...TARJETA, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '12px 16px' }}>
              <span style={{ fontSize: '14px' }}>
                <strong>{p.nickname || p.nombre}</strong>
                {p.puesto ? <span style={{ color: SUAVE }}> · puesto {p.puesto}</span> : null}
              </span>
              {yaCargado(p) ? (
                <span style={{ color: '#22c55e', fontSize: '13px', fontWeight: 700 }}>Ya cargado a su cuenta</span>
              ) : (
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  <button type='button' disabled={ocupado} onClick={() => cobrar(p, true, 'efectivo')} style={boton('#22c55e')}>Pagó efectivo</button>
                  <button type='button' disabled={ocupado} onClick={() => cobrar(p, true, 'bre_b')} style={boton('#22c55e')}>Pagó Bre-B</button>
                  <button type='button' disabled={ocupado} onClick={() => cobrar(p, false)} style={boton('#fbbf24')}>Queda debiendo</button>
                </span>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export default function Cobros() {
  const [vista, setVista] = useState('cuentas');
  const [jugadores, setJugadores] = useState(null);
  const [selId, setSelId] = useState(null);
  const [texto, setTexto] = useState('');
  const [soloDeben, setSoloDeben] = useState(true);
  const [error, setError] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const [fNuevo, setFNuevo] = useState({ nombre: '', nickname: '', bandai_id: '', telefono: '', email: '' });

  const cargar = useCallback(async () => {
    try {
      setJugadores(await listarJugadoresConSaldo());
    } catch (e) {
      setError(e.message);
      setJugadores([]);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function guardarNuevo(e) {
    e.preventDefault();
    setError('');
    try {
      const j = await crearJugador(fNuevo);
      setFNuevo({ nombre: '', nickname: '', bandai_id: '', telefono: '', email: '' });
      setNuevo(false);
      setSoloDeben(false);
      await cargar();
      setSelId(j.id);
    } catch (err) {
      setError(err.message);
    }
  }

  if (jugadores === null) return <Cargando texto='Cargando cuentas…' />;

  const deudores = jugadores.filter((j) => j.saldo > 0);
  const totalDeuda = deudores.reduce((s, j) => s + j.saldo, 0);
  const q = texto.trim().toLowerCase();
  const lista = jugadores
    .filter((j) => (soloDeben ? j.saldo > 0 : true))
    .filter((j) => !q || [j.nombre, j.nickname, j.bandai_id, j.telefono].some((v) => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => b.saldo - a.saldo);
  const seleccionado = jugadores.find((j) => j.id === selId) || null;

  return (
    <section className='juegos'>
      <div className='contenedor' style={{ maxWidth: '1100px', margin: '24px auto', padding: '0 16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
          <h1 style={{ fontSize: '26px', fontWeight: 800, margin: 0 }}>Cobros y cuentas</h1>
          <div style={{ ...TARJETA, padding: '10px 16px' }}>
            <span style={{ color: SUAVE, fontSize: '12px' }}>Te deben ({deudores.length} jugadores)</span>
            <strong style={{ display: 'block', fontSize: '20px', color: '#f87171' }}>{cop(totalDeuda)}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
          <button type='button' onClick={() => setVista('cuentas')} style={{ ...boton(vista === 'cuentas' ? '#a855f7' : null), display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Wallet size={15} /> Cuentas
          </button>
          <button type='button' onClick={() => setVista('torneo')} style={{ ...boton(vista === 'torneo' ? '#a855f7' : null), display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <Trophy size={15} /> Cobrar torneo
          </button>
        </div>

        {error && <p style={{ color: '#f87171', fontSize: '13px' }}>{error}</p>}

        {vista === 'torneo' ? (
          <CobroTorneo onCambio={cargar} />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: SUAVE }} />
                  <input type='text' placeholder='Buscar jugador' value={texto} onChange={(e) => setTexto(e.target.value)} style={{ ...CAMPO, width: '100%', boxSizing: 'border-box', paddingLeft: '30px' }} />
                </div>
                <button type='button' onClick={() => setNuevo((v) => !v)} style={{ ...boton(), display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <UserPlus size={15} /> Nuevo
                </button>
              </div>
              <label style={{ fontSize: '13px', color: SUAVE }}>
                <input type='checkbox' checked={soloDeben} onChange={(e) => setSoloDeben(e.target.checked)} /> Solo los que deben
              </label>

              {nuevo && (
                <form onSubmit={guardarNuevo} style={{ ...TARJETA, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <input type='text' required placeholder='Nombre *' value={fNuevo.nombre} onChange={(e) => setFNuevo({ ...fNuevo, nombre: e.target.value })} style={CAMPO} />
                  <input type='text' placeholder='Nickname' value={fNuevo.nickname} onChange={(e) => setFNuevo({ ...fNuevo, nickname: e.target.value })} style={CAMPO} />
                  <input type='text' placeholder='Bandai ID' value={fNuevo.bandai_id} onChange={(e) => setFNuevo({ ...fNuevo, bandai_id: e.target.value })} style={CAMPO} />
                  <input type='tel' placeholder='Teléfono / WhatsApp' value={fNuevo.telefono} onChange={(e) => setFNuevo({ ...fNuevo, telefono: e.target.value })} style={CAMPO} />
                  <input type='email' placeholder='Correo (para enlazar con su cuenta web)' value={fNuevo.email} onChange={(e) => setFNuevo({ ...fNuevo, email: e.target.value })} style={CAMPO} />
                  <button type='submit' style={boton('#a855f7')}>Crear jugador</button>
                </form>
              )}

              {lista.length === 0 ? (
                <p style={{ color: SUAVE, fontSize: '13px' }}>
                  {jugadores.length === 0
                    ? 'Todavía no hay jugadores. Cobra un torneo o crea uno con Nuevo.'
                    : 'Nadie coincide con el filtro.'}
                </p>
              ) : (
                lista.map((j) => (
                  <button
                    key={j.id}
                    type='button'
                    onClick={() => setSelId(j.id)}
                    style={{
                      ...TARJETA,
                      padding: '10px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: 'var(--texto, #fff)',
                      border: j.id === selId ? '2px solid var(--acento, #a855f7)' : BORDE,
                    }}
                  >
                    <span style={{ fontSize: '14px' }}>
                      <strong>{j.nombre}</strong>
                      <span style={{ display: 'block', color: SUAVE, fontSize: '12px' }}>{j.nickname ? `@${j.nickname}` : ''}</span>
                    </span>
                    <strong style={{ color: j.saldo > 0 ? '#f87171' : '#22c55e', fontSize: '13px' }}>
                      {j.saldo > 0 ? cop(j.saldo) : j.saldo < 0 ? `+${cop(-j.saldo)}` : 'Al día'}
                    </strong>
                  </button>
                ))
              )}
            </div>

            <div>
              {seleccionado ? (
                <CuentaJugador key={seleccionado.id} jugador={seleccionado} onCambio={cargar} />
              ) : (
                <div style={{ ...TARJETA, color: SUAVE, fontSize: '14px' }}>Elige un jugador para ver su cuenta, registrar pagos, fiar una carta o anotar un préstamo.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
