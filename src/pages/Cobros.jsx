import { useCallback, useEffect, useRef, useState } from 'react';
import { UserPlus, Wallet } from 'lucide-react';
import { crearJugador, listarJugadoresConSaldo } from '../lib/cuentas.js';
import Cargando from '../components/Cargando.jsx';
import CobroTorneo from '../components/cobros/CobroTorneo.jsx';
import CuentaJugador from '../components/cobros/CuentaJugador.jsx';
import Boton from '../components/ui/Boton.jsx';
import Campo from '../components/ui/Campo.jsx';
import Modal from '../components/ui/Modal.jsx';
import Pestanas from '../components/ui/Pestanas.jsx';
import '../estilos/perfil.css';
import '../estilos/admin.css';
import '../estilos/cobros.css';

const cop = (n) => `$${Number(n || 0).toLocaleString('es-CO')} COP`;

export default function Cobros() {
  const [vista, setVista] = useState('cuentas');
  const [jugadores, setJugadores] = useState(null);
  const [selId, setSelId] = useState(null);
  const [texto, setTexto] = useState('');
  const [soloDeben, setSoloDeben] = useState(true);
  const [error, setError] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const cuenta = useRef(null);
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

  const deNuevo = (campo) => ({ value: fNuevo[campo], onChange: (e) => setFNuevo({ ...fNuevo, [campo]: e.target.value }) });

  function abrir(id) {
    setSelId(id);
    // En celular la cuenta queda debajo de la lista.
    if (window.innerWidth <= 960) requestAnimationFrame(() => cuenta.current?.scrollIntoView({ behavior: 'smooth' }));
  }

  return (
    <section className='admin'>
      <header className='admin-cabeza'>
        <h1>Cobros</h1>
        <dl className='admin-cifras'>
          <div><dt>Te deben {deudores.length} {deudores.length === 1 ? 'jugador' : 'jugadores'}</dt><dd>{cop(totalDeuda)}</dd></div>
        </dl>
      </header>
      <Pestanas
        etiqueta='Cobros'
        activa={vista}
        onCambiar={setVista}
        opciones={[{ id: 'cuentas', texto: 'Cuentas' }, { id: 'torneo', texto: 'Cobrar torneo' }]}
      />

      {error && !nuevo && <p className='ui-mensaje-mal admin-aviso' role='alert'>{error}</p>}

      {vista === 'torneo' ? (
        <CobroTorneo onCambio={cargar} />
      ) : (
        <div className='cobros'>
          <div>
            <div className='cobros-buscar'>
              <input type='search' className='ui-control' aria-label='Buscar jugador' placeholder='Busca un jugador' value={texto} onChange={(e) => setTexto(e.target.value)} />
              <Boton variante='secundario' onClick={() => { setError(''); setNuevo(true); }}><UserPlus size={18} aria-hidden='true' /> Nuevo</Boton>
            </div>
            <label className='cobros-solo'>
              <input type='checkbox' checked={soloDeben} onChange={(e) => setSoloDeben(e.target.checked)} /> Solo los que deben
            </label>
            {lista.length === 0 ? (
              <p className='cuenta-nota'>
                {jugadores.length === 0 ? 'Todavía no hay jugadores. Cobra un torneo o crea uno con Nuevo.' : 'Ningún jugador coincide.'}
              </p>
            ) : (
              <ul className='cobros-jugadores'>
                {lista.map((j) => (
                  <li key={j.id}>
                    <button type='button' aria-pressed={j.id === selId} onClick={() => abrir(j.id)}>
                      <span>
                        <strong>{j.nombre}</strong>
                        {j.nickname && <span className='cuenta-nota'>@{j.nickname}</span>}
                      </span>
                      <strong className={j.saldo > 0 ? 'cobros-debe' : 'cobros-bien'}>
                        {j.saldo > 0 ? cop(j.saldo) : j.saldo < 0 ? `+${cop(-j.saldo)}` : 'Al día'}
                      </strong>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className='cobros-cuenta' ref={cuenta}>
            {seleccionado ? (
              <CuentaJugador key={seleccionado.id} jugador={seleccionado} onCambio={cargar} />
            ) : (
              <div className='admin-vacio'>
                <Wallet size={40} aria-hidden='true' />
                <h2>Elige un jugador para ver su cuenta</h2>
              </div>
            )}
          </div>
        </div>
      )}

      {nuevo && (
        <Modal
          titulo='Nuevo jugador'
          onCerrar={() => setNuevo(false)}
          pie={
            <>
              <Boton variante='secundario' onClick={() => setNuevo(false)}>Cancelar</Boton>
              <Boton type='submit' form='nuevo-jugador'>Crear jugador</Boton>
            </>
          }
        >
          <form id='nuevo-jugador' className='ui-formulario' onSubmit={guardarNuevo}>
            {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
            <Campo etiqueta='Nombre' required data-foco {...deNuevo('nombre')} />
            <div className='ui-dos'>
              <Campo etiqueta='Nickname (opcional)' {...deNuevo('nickname')} />
              <Campo etiqueta='Bandai ID (opcional)' {...deNuevo('bandai_id')} />
            </div>
            <Campo etiqueta='Teléfono (opcional)' type='tel' {...deNuevo('telefono')} />
            <Campo etiqueta='Correo (opcional)' type='email' ayuda='Sirve para enlazarlo con su cuenta de la página.' {...deNuevo('email')} />
          </form>
        </Modal>
      )}
    </section>
  );
}
