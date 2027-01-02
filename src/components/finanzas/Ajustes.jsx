import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { hoy, leerRespaldo } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Pregunta from '../ui/Pregunta.jsx';
import CampoDinero from '../ui/CampoDinero.jsx';

const numero = (t) => Math.max(0, Number(String(t).replace(',', '.')) || 0);

export default function Ajustes({ datos, jugadores = [], guardando, onCambiar }) {
  const [f, setF] = useState(() => ({ ...datos.ajustes, desde: datos.ajustes.desde || hoy() }));
  const [aviso, setAviso] = useState(null);
  const [porRestaurar, setPorRestaurar] = useState(null);
  const archivo = useRef(null);

  const poner = (campo) => (valor) => { setAviso(null); setF({ ...f, [campo]: valor }); };
  const dinero = (campo) => ({ valor: f[campo] || null, onCambiar: poner(campo) });
  const texto = (campo) => ({ value: f[campo] || '', onChange: (e) => poner(campo)(e.target.value) });

  async function guardar(e) {
    e.preventDefault();
    const ajustes = { ...f };
    for (const c of ['tienda', 'personal', 'cdt', 'tope', 'tasa']) ajustes[c] = f[c] || 0;
    ajustes.coleccionUsd = numero(f.coleccionUsd);
    ajustes.interes = Math.min(100, numero(f.interes));
    ajustes.pctSueldo = Math.min(100, numero(f.pctSueldo));
    if (await onCambiar({ ...datos, ajustes })) setAviso({ bien: true, texto: 'Ajustes guardados.' });
  }

  function descargar() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `finanzas-${hoy()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function elegirArchivo(e) {
    const elegido = e.target.files[0];
    e.target.value = '';
    if (!elegido) return;
    try {
      setPorRestaurar(leerRespaldo(await elegido.text()));
      setAviso(null);
    } catch (err) {
      setAviso({ texto: err.message });
    }
  }

  async function responderRestaurar(si) {
    setPorRestaurar(null);
    if (si && (await onCambiar(porRestaurar))) {
      setF(porRestaurar.ajustes);
      setAviso({ bien: true, texto: 'Respaldo restaurado.' });
    }
  }

  return (
    <div className='fin-ajustes'>
      {aviso && <p className={aviso.bien ? 'ui-mensaje-ok' : 'ui-mensaje-mal'} role='status'>{aviso.texto}</p>}
      <form className='fin-panel fin-formulario' onSubmit={guardar}>
        <h2>Lo que tenías al empezar</h2>
        <div className='fin-campos'>
          <Campo etiqueta='Fecha de estos saldos' type='date' required ayuda='Lo que tenías al empezar ese día. Las ventas desde entonces se suman solas.' {...texto('desde')} />
          <CampoDinero etiqueta='Dinero de la tienda' {...dinero('tienda')} />
          <CampoDinero etiqueta='Dinero personal' {...dinero('personal')} />
          <CampoDinero etiqueta='Ahorros' {...dinero('cdt')} />
          <Campo etiqueta='Interés anual de los ahorros (%)' type='number' min='0' max='100' step='0.01' {...texto('interes')} />
          <Campo etiqueta='Colección en USD (opcional)' inputMode='decimal' {...texto('coleccionUsd')} />
          <CampoDinero etiqueta='Dólar en pesos' ayuda='Para la cuenta del socio y la colección.' {...dinero('tasa')} />
        </div>
        <h2>Tus reglas</h2>
        <div className='fin-campos'>
          <CampoDinero etiqueta='Tope de gasto personal al mes' {...dinero('tope')} />
          <Campo etiqueta='Parte de la ganancia para tu sueldo (%)' type='number' min='0' max='100' {...texto('pctSueldo')} />
          <Campo etiqueta='Tu jugador en los torneos' como='select' ayuda='Juegas gratis: tu inscripción no suma a lo que entra ni queda debiendo.' {...texto('jugador')}>
            <option value=''>Ninguno</option>
            {[...jugadores].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
          </Campo>
        </div>
        <Boton type='submit' className='fin-izquierda' disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar ajustes'}</Boton>
      </form>

      <section className='fin-panel fin-formulario'>
        <h2>Respaldo</h2>
        <p>Tus datos se guardan en tu cuenta y solo tú puedes verlos. Descarga una copia de vez en cuando por si borras algo sin querer.</p>
        <div className='cobros-botones'>
          <Boton variante='secundario' onClick={descargar}><Download size={18} aria-hidden='true' /> Descargar respaldo</Boton>
          <Boton variante='secundario' onClick={() => archivo.current.click()}><Upload size={18} aria-hidden='true' /> Restaurar respaldo</Boton>
          <input ref={archivo} type='file' accept='application/json,.json' hidden onChange={elegirArchivo} />
        </div>
      </section>

      {porRestaurar && (
        <Pregunta
          titulo='¿Reemplazar tus datos?'
          texto={`El respaldo tiene ${porRestaurar.movimientos.length} movimientos y ${porRestaurar.facturas.length} facturas. Reemplaza todo lo que tienes ahora en Finanzas.`}
          boton='Reemplazar'
          peligro
          onResponder={responderRestaurar}
        />
      )}
    </div>
  );
}
