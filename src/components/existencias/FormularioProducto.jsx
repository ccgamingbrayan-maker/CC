import { useRef, useState } from 'react';
import { PESOS_ENVIO } from '../../lib/inventario.js';
import CampoDinero from '../ui/CampoDinero.jsx';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Modal from '../ui/Modal.jsx';
import CampoFoto from './CampoFoto.jsx';

// onGuardar(datos) responde true si quedó guardado.
export default function FormularioProducto({ producto, encabezado, error, ocupado, onGuardar, onCerrar }) {
  const [f, setF] = useState({
    nombre: producto?.nombre ?? '', categoria: producto?.detalle ?? 'Caja sellada', cantidad: String(producto?.cantidad ?? 1),
    costo: producto?.costo ?? null, precio: producto?.precio ?? null, imagen: producto?.imagen ?? '',
  });
  const [agregado, setAgregado] = useState('');
  const formulario = useRef(null);
  const poner = (campo) => (valor) => setF({ ...f, [campo]: valor });
  const texto = (campo) => ({ value: f[campo], onChange: (e) => poner(campo)(e.target.value) });

  async function enviar(e) {
    e.preventDefault();
    const otro = e.nativeEvent.submitter?.value === 'otro';
    const nombre = f.nombre.trim();
    if (!nombre) return;
    setAgregado('');
    const bien = await onGuardar({ ...f, nombre, cantidad: Number(f.cantidad), imagen: f.imagen.trim() || null });
    if (!bien) return;
    if (!otro) return onCerrar();
    // Se deja la categoría para anotar varios parecidos seguidos.
    setF({ ...f, nombre: '', cantidad: '1', costo: null, precio: null, imagen: '' });
    setAgregado(nombre);
    formulario.current.querySelector('[data-foco]').focus();
  }

  return (
    <Modal
      titulo={producto ? 'Editar producto' : 'Agregar producto'}
      onCerrar={onCerrar}
      pie={
        <>
          {!producto && <Boton type='submit' form='producto-propio' value='otro' variante='secundario' disabled={ocupado}>Guardar y agregar otro</Boton>}
          <Boton type='submit' form='producto-propio' disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
        </>
      }
    >
      <form id='producto-propio' ref={formulario} className='exi-formulario' onSubmit={enviar}>
        {encabezado}
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        {agregado && !error && <p className='ui-mensaje-ok' role='status'>“{agregado}” quedó en el inventario.</p>}
        <Campo etiqueta='Nombre' required maxLength={200} data-foco {...texto('nombre')} />
        <div className='ui-dos'>
          <Campo etiqueta='Categoría' como='select' {...texto('categoria')}>
            {Object.keys(PESOS_ENVIO).map((c) => <option key={c}>{c}</option>)}
          </Campo>
          <Campo etiqueta='Cantidad' type='number' min='0' max='100000' step='1' required {...texto('cantidad')} />
        </div>
        <div className='ui-dos'>
          <CampoDinero etiqueta='Costo c/u' ayuda='Con casillero. Vacío si no lo sabes.' valor={f.costo} onCambiar={poner('costo')} />
          <CampoDinero etiqueta='Precio de venta' ayuda='Lo necesitas para publicar.' valor={f.precio} onCambiar={poner('precio')} />
        </div>
        <CampoFoto valor={f.imagen} onCambiar={poner('imagen')} />
      </form>
    </Modal>
  );
}
