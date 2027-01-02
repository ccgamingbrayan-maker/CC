import { useState } from 'react';
import { PESOS_ENVIO } from '../../lib/inventario.js';
import CampoDinero from '../ui/CampoDinero.jsx';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Modal from '../ui/Modal.jsx';
import CampoFoto from './CampoFoto.jsx';

// Solo para crear. Después se edita con EditorCarta, como lo demás de la tienda.
export default function FormularioPreventa({ juegos, encabezado, error, ocupado, onGuardar, onCerrar }) {
  const [f, setF] = useState({ nombre: '', juego: juegos[0]?.nombre ?? '', entrega: '', cantidad: '', precio: null, kilos: String(PESOS_ENVIO['Caja sellada']), imagen: '' });
  const poner = (campo) => (valor) => setF({ ...f, [campo]: valor });
  const texto = (campo) => ({ value: f[campo], onChange: (e) => poner(campo)(e.target.value) });

  async function enviar(e) {
    e.preventDefault();
    if (!f.nombre.trim()) return;
    if (await onGuardar({ ...f, cantidad: Number(f.cantidad), kilos: Number(f.kilos) })) onCerrar();
  }

  return (
    <Modal
      titulo='Agregar preventa'
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='preventa' disabled={ocupado}>{ocupado ? 'Publicando…' : 'Publicar preventa'}</Boton>
        </>
      }
    >
      <form id='preventa' className='exi-formulario' onSubmit={enviar}>
        {encabezado}
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <Campo etiqueta='Nombre' required maxLength={200} data-foco placeholder='Preventa caja sellada OP19' {...texto('nombre')} />
        <div className='ui-dos'>
          <Campo etiqueta='Juego' como='select' {...texto('juego')}>
            {juegos.map((j) => <option key={j.id}>{j.nombre}</option>)}
          </Campo>
          <Campo etiqueta='Entrega' required maxLength={80} placeholder='Entrega el 15 de enero' {...texto('entrega')} />
        </div>
        <div className='ui-dos'>
          <Campo etiqueta='Cuántas puedes vender' type='number' min='1' max='100000' step='1' required {...texto('cantidad')} />
          <CampoDinero etiqueta='Precio' required valor={f.precio} onCambiar={poner('precio')} />
        </div>
        <Campo etiqueta='Peso para el envío (kg)' type='number' min='0.01' max='50' step='0.01' required ayuda='Ya empacado. Con esto se cobra el envío.' {...texto('kilos')} />
        <CampoFoto valor={f.imagen} onCambiar={poner('imagen')} />
      </form>
    </Modal>
  );
}
