import { useState } from 'react';
import { nombreSinPreventa } from '../../lib/inventario.js';
import CampoDinero from '../ui/CampoDinero.jsx';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Modal from '../ui/Modal.jsx';

// La preventa llegó: pasa a venderse en la sección de su juego.
export default function LlegoPreventa({ producto: p, juegos, error, ocupado, onGuardar, onCerrar }) {
  const [f, setF] = useState({
    nombre: nombreSinPreventa(p.nombre), juego: String(juegos.find((j) => j.nombre === p.juego)?.id ?? juegos[0]?.id ?? ''),
    expansion: '', cantidad: '', precio: p.precio, costo: null,
  });
  const poner = (campo) => (valor) => setF({ ...f, [campo]: valor });
  const texto = (campo) => ({ value: f[campo], onChange: (e) => poner(campo)(e.target.value) });

  function enviar(e) {
    e.preventDefault();
    if (f.nombre.trim()) onGuardar({ ...f, juego: Number(f.juego), cantidad: Number(f.cantidad) });
  }

  return (
    <Modal
      titulo='Ya llegó la preventa'
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='llego' disabled={ocupado}>{ocupado ? 'Guardando…' : 'Pasar a venta'}</Boton>
        </>
      }
    >
      <form id='llego' className='exi-formulario' onSubmit={enviar}>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <p>Sale de Preventas y queda a la venta en la sección de su juego.</p>
        <Campo etiqueta='Nombre' required maxLength={200} {...texto('nombre')} />
        <Campo etiqueta='Cuántas quedan para vender' type='number' min='0' max='100000' step='1' required data-foco ayuda='Sin contar las que ya te reservaron.' {...texto('cantidad')} />
        <div className='ui-dos'>
          <Campo etiqueta='Juego' como='select' {...texto('juego')}>
            {juegos.map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
          </Campo>
          <Campo etiqueta='Set (opcional)' {...texto('expansion')} />
        </div>
        <div className='ui-dos'>
          <CampoDinero etiqueta='Lo que te costó' ayuda='Cada uno. Solo lo ves tú.' placeholder='Falta' valor={f.costo} onCambiar={poner('costo')} />
          <CampoDinero etiqueta='Precio de venta' required valor={f.precio} onCambiar={poner('precio')} />
        </div>
      </form>
    </Modal>
  );
}
