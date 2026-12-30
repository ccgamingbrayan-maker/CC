import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Users } from 'lucide-react';
import { cobrarParticipante, listarTorneosCobro } from '../../lib/cuentas.js';
import Cargando from '../Cargando.jsx';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Etiqueta from '../ui/Etiqueta.jsx';
import Modal from '../ui/Modal.jsx';

const cop = (n) => `$${Number(n || 0).toLocaleString('es-CO')} COP`;

export default function CobroTorneo({ onCambio }) {
  const [torneos, setTorneos] = useState(null);
  const [torneoId, setTorneoId] = useState('');
  const [promesa, setPromesa] = useState('');
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  const cargarTorneos = useCallback(async () => {
    try {
      const t = await listarTorneosCobro();
      setTorneos(t);
      setTorneoId((actual) => actual || t[0]?.id || '');
    } catch (e) {
      setError(e.message);
      setTorneos((actuales) => actuales || []);
    }
  }, []);

  useEffect(() => {
    cargarTorneos();
  }, [cargarTorneos]);

  const torneo = (torneos || []).find((t) => t.id === torneoId) || null;

  if (torneos === null) return <Cargando texto='Cargando torneos…' />;
  if (torneos.length === 0) {
    return (
      <div className='admin-vacio'>
        <Trophy size={40} aria-hidden='true' />
        <h2>Todavía no hay torneos</h2>
        <p>Crea uno, registra a los jugadores y vuelve aquí para cobrar.</p>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <Boton como={Link} to='/admin/torneos'>Ir a torneos</Boton>
      </div>
    );
  }

  const participantes = torneo?.participantes || [];
  const pendientes = torneo?.costoInscripcion > 0 ? participantes.filter((p) => !p.tieneCargo) : [];

  async function cobrar(p, pagaAhora, metodo) {
    setError('');
    setMensaje('');
    setOcupado(true);
    try {
      await cobrarParticipante({ torneo, participante: p, pagaAhora, metodo, fechaPromesa: promesa });
      await cargarTorneos();
      await onCambio();
    } catch (e) {
      setError(`${p.nickname || p.nombre}: ${e.message}`);
    }
    setOcupado(false);
  }

  async function cargarTodosComoDeuda() {
    setConfirmar(false);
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
    setMensaje(`Deuda anotada a ${ok} jugadores.`);
    await cargarTorneos();
    await onCambio();
    setOcupado(false);
  }

  return (
    <div className='cobro-torneo'>
      <div className='cobros-panel cobro-torneo-datos'>
        <Campo etiqueta='Torneo' como='select' value={torneoId} onChange={(e) => setTorneoId(e.target.value)}>
          {torneos.map((t) => (
            <option key={t.id} value={t.id}>{t.nombre}, {new Date(t.fecha).toLocaleDateString('es-CO')}</option>
          ))}
        </Campo>
        <Campo etiqueta='Si queda debiendo, promete pagar el' type='date' value={promesa} onChange={(e) => setPromesa(e.target.value)} />
        <p><span className='cuenta-nota'>Inscripción</span><strong>{cop(torneo?.costoInscripcion)}</strong></p>
      </div>

      {error && <p className='ui-mensaje-mal admin-aviso' role='alert'>{error}</p>}
      {mensaje && <p className='ui-mensaje-ok admin-aviso' role='status'>{mensaje}</p>}

      {participantes.length === 0 ? (
        <div className='admin-vacio'>
          <Users size={40} aria-hidden='true' />
          <h2>Este torneo no tiene jugadores</h2>
        </div>
      ) : (
        <section className='cobros-panel'>
          <header className='cuenta-cabeza'>
            <h2>Jugadores ({participantes.length})</h2>
            {pendientes.length > 0 && (
              <Boton variante='secundario' disabled={ocupado} onClick={() => setConfirmar(true)}>
                Anotar deuda a los {pendientes.length} pendientes
              </Boton>
            )}
          </header>
          <ul className='cobros-lista'>
            {participantes.map((p) => (
              <li key={p.id}>
                <div>
                  <strong>{p.nickname || p.nombre}</strong>
                  {p.puesto ? <p className='cuenta-nota'>Puesto {p.puesto}</p> : null}
                </div>
                {p.estadoPago === 'pagado' ? (
                  <Etiqueta tono='ok'>{torneo.costoInscripcion > 0 ? 'Pagado' : 'Torneo gratis'}</Etiqueta>
                ) : (
                  <>
                    {p.tieneCargo && <strong className='cobros-debe'>Debe {cop(torneo.costoInscripcion - p.montoPagado)}</strong>}
                    <div className='cobros-botones'>
                      <Boton disabled={ocupado} onClick={() => cobrar(p, true, 'efectivo')}>Pagó en efectivo</Boton>
                      <Boton disabled={ocupado} onClick={() => cobrar(p, true, 'bre_b')}>Pagó por Bre-B</Boton>
                      <Boton variante='secundario' disabled={ocupado} onClick={() => cobrar(p, false)}>{p.tieneCargo ? 'Guardar fecha prometida' : 'Queda debiendo'}</Boton>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {confirmar && (
        <Modal
          titulo='Anotar deuda'
          onCerrar={() => setConfirmar(false)}
          pie={
            <>
              <Boton variante='secundario' onClick={() => setConfirmar(false)}>Cancelar</Boton>
              <Boton onClick={cargarTodosComoDeuda}>Anotar deuda</Boton>
            </>
          }
        >
          <p>La inscripción de {cop(torneo?.costoInscripcion)} queda como deuda de los {pendientes.length} jugadores pendientes.</p>
        </Modal>
      )}
    </div>
  );
}
