import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { hoy, movimientosDeTienda, moverMes, nombreMes, sinDueno, torneosDelMes } from '../lib/finanzas.js';
import { Conflicto, cargarFinanzas, cargarTienda, guardarFinanzas } from '../lib/finanzasNube.js';
import Cargando from '../components/Cargando.jsx';
import Ajustes from '../components/finanzas/Ajustes.jsx';
import FormularioCosto from '../components/finanzas/FormularioCosto.jsx';
import FormularioMovimiento from '../components/finanzas/FormularioMovimiento.jsx';
import Movimientos from '../components/finanzas/Movimientos.jsx';
import PlataAparte from '../components/finanzas/PlataAparte.jsx';
import Registrar from '../components/finanzas/Registrar.jsx';
import Resumen from '../components/finanzas/Resumen.jsx';
import Socio from '../components/finanzas/Socio.jsx';
import Boton from '../components/ui/Boton.jsx';
import Pestanas from '../components/ui/Pestanas.jsx';
import '../estilos/admin.css';
import '../estilos/cobros.css';
import '../estilos/finanzas.css';

const VISTAS = [
  { id: 'resumen', texto: 'Resumen' },
  { id: 'movimientos', texto: 'Movimientos' },
  { id: 'socio', texto: 'Socio' },
  { id: 'ajustes', texto: 'Ajustes' },
];

export default function Finanzas() {
  const [datos, setDatos] = useState(null);
  const [leida, setLeida] = useState(null); // lo que ya registró la tienda
  const [errorTienda, setErrorTienda] = useState('');
  const [guardando, setGuardando] = useState(false);
  const revision = useRef(0);
  const ocupado = useRef(false); // evita cargar o guardar dos veces a la vez
  const [vista, setVista] = useState('resumen');
  const [mes, setMes] = useState(() => hoy().slice(0, 7));
  const [movimiento, setMovimiento] = useState(null);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    cargarTienda().then((t) => { setLeida(t); setErrorTienda(''); }, (e) => setErrorTienda(e.message));
    try {
      const r = await cargarFinanzas();
      revision.current = r.revision;
      setDatos(r.datos);
      setError('');
    } catch (e) {
      setError(e instanceof Conflicto ? 'Tus datos cambiaron en otro equipo. Inténtalo de nuevo.' : e.message);
    } finally {
      ocupado.current = false;
    }
  }, []);

  // Al volver a la página se trae lo que se haya anotado en otro equipo.
  useEffect(() => {
    cargar();
    const alVolver = () => document.visibilityState === 'visible' && cargar();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [cargar]);

  // Responde true si quedó guardado. Si no, la ventana sigue abierta con lo escrito.
  async function cambiar(nuevos) {
    if (ocupado.current) {
      setError('Estábamos actualizando tus datos. Inténtalo de nuevo.');
      return false;
    }
    ocupado.current = true;
    setGuardando(true);
    setError('');
    let choque = false;
    try {
      revision.current = await guardarFinanzas(nuevos, revision.current);
      setDatos(nuevos);
      return true;
    } catch (e) {
      choque = e instanceof Conflicto;
      if (!choque) setError(e.message);
      return false;
    } finally {
      ocupado.current = false;
      if (choque) {
        await cargar();
        setError('Habías hecho cambios en otro equipo y ya los cargamos. Revisa y guarda de nuevo.');
      }
      setGuardando(false);
    }
  }

  async function guardarMovimiento(m) {
    const existe = datos.movimientos.some((x) => x.id === m.id);
    const movimientos = existe ? datos.movimientos.map((x) => (x.id === m.id ? m : x)) : [...datos.movimientos, m];
    if (await cambiar({ ...datos, movimientos })) setMovimiento(null);
  }

  async function guardarCosto(costo) {
    const costosTienda = { ...datos.costosTienda };
    if (costo == null) delete costosTienda[movimiento.id];
    else costosTienda[movimiento.id] = costo;
    if (await cambiar({ ...datos, costosTienda })) setMovimiento(null);
  }

  const anotados = datos?.costosTienda;
  const desde = datos?.ajustes.desde;
  const jugador = datos?.ajustes.jugador;
  const tienda = useMemo(() => leida && sinDueno(leida, jugador), [leida, jugador]);
  const deTienda = useMemo(() => (tienda ? movimientosDeTienda(tienda, anotados, desde) : []), [tienda, anotados, desde]);

  if (!datos || (!tienda && !errorTienda)) {
    if (!error) return <Cargando texto='Cargando finanzas…' />;
    return (
      <section className='admin'>
        <div className='admin-vacio'>
          <h1>Finanzas</h1>
          <p role='alert'>{error}</p>
          <Boton onClick={cargar}>Reintentar</Boton>
        </div>
      </section>
    );
  }

  function irA(id) {
    setVista(id);
    window.scrollTo({ top: 0 });
  }

  const agregar = (m) => cambiar({ ...datos, movimientos: [...datos.movimientos, m] });
  const borrar = (id) => cambiar({ ...datos, movimientos: datos.movimientos.filter((m) => m.id !== id) });
  const selectorMes = (
    <div className='fin-mes'>
      <Boton variante='texto' icono aria-label='Mes anterior' onClick={() => setMes(moverMes(mes, -1))}><ChevronLeft size={20} /></Boton>
      <h2 aria-live='polite'>{nombreMes(mes)}</h2>
      <Boton variante='texto' icono aria-label='Mes siguiente' onClick={() => setMes(moverMes(mes, 1))}><ChevronRight size={20} /></Boton>
    </div>
  );
  const completos = { ...datos, movimientos: [...datos.movimientos, ...deTienda] };

  return (
    <section className='admin finanzas'>
      <header className='admin-cabeza'>
        <h1>Finanzas</h1>
        {vista !== 'resumen' && <Boton variante='secundario' onClick={() => setMovimiento({})}><Plus size={18} aria-hidden='true' /> Registrar</Boton>}
      </header>
      <Pestanas etiqueta='Finanzas' activa={vista} onCambiar={setVista} opciones={VISTAS} />
      {error && <p className='ui-mensaje-mal admin-aviso' role='alert'>{error}</p>}
      {errorTienda && <p className='ui-mensaje-aviso admin-aviso' role='alert'>{errorTienda}</p>}

      {vista === 'socio' && <Socio datos={datos} error={error} guardando={guardando} onCambiar={cambiar} onPago={setMovimiento} />}
      {vista === 'resumen' && (
        <Resumen
          datos={completos}
          deudas={tienda?.deudas}
          torneos={tienda ? torneosDelMes(tienda, mes) : []}
          mes={mes}
          registrar={<Registrar tasa={datos.ajustes.tasa} guardando={guardando} onGuardar={agregar} onDeshacer={borrar} />}
          selectorMes={selectorMes}
          inversiones={<PlataAparte clave='inversiones' datos={datos} error={error} guardando={guardando} onCambiar={cambiar} />}
          meDeben={<PlataAparte clave='deudas' datos={datos} error={error} guardando={guardando} onCambiar={cambiar} />}
          onVista={irA}
          onMes={setMes}
          onSueldo={(monto) => setMovimiento({ tipo: 'sueldo', monto })}
        />
      )}
      {vista === 'movimientos' && <>{selectorMes}<Movimientos lista={completos.movimientos} mes={mes} onBorrar={borrar} onEditar={setMovimiento} /></>}
      {vista === 'ajustes' && <Ajustes datos={datos} jugadores={tienda?.jugadores} guardando={guardando} onCambiar={cambiar} />}

      {movimiento?.auto && <FormularioCosto movimiento={movimiento} error={error} guardando={guardando} onGuardar={guardarCosto} onCerrar={() => setMovimiento(null)} />}
      {movimiento && !movimiento.auto && <FormularioMovimiento inicial={movimiento} tasa={datos.ajustes.tasa} error={error} guardando={guardando} onGuardar={guardarMovimiento} onCerrar={() => setMovimiento(null)} />}
    </section>
  );
}
