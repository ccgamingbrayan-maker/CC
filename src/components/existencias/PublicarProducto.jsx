import { useState } from 'react';
import { pesos } from '../../lib/pesos.js';
import { PESOS_ENVIO } from '../../lib/inventario.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Modal from '../ui/Modal.jsx';

export default function PublicarProducto({ producto: p, juegos, error, ocupado, onPublicar, onCerrar }) {
  const [juego, setJuego] = useState(p.detalle === 'Accesorio' ? '' : String(juegos[0]?.id ?? ''));
  const [expansion, setExpansion] = useState('');
  const [kilos, setKilos] = useState(String(PESOS_ENVIO[p.detalle] ?? 0.5));

  function enviar(e) {
    e.preventDefault();
    onPublicar({ juego: juego ? Number(juego) : null, expansion: juego ? expansion : null, kilos: Number(kilos) });
  }

  return (
    <Modal
      titulo='Publicar en la tienda'
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='publicar-propio' disabled={ocupado || !p.precio}>{ocupado ? 'Publicando…' : 'Publicar'}</Boton>
        </>
      }
    >
      <form id='publicar-propio' className='exi-formulario' onSubmit={enviar}>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <p><strong>{p.nombre}</strong>: {p.cantidad} {p.cantidad === 1 ? 'unidad' : 'unidades'} a {pesos(p.precio)}. Tus clientes lo verán enseguida; el costo sigue privado.</p>
        {!p.precio && <p className='ui-mensaje-aviso'>Ponle precio antes de publicarlo.</p>}
        {!p.imagen && <p className='ui-mensaje-aviso'>No tiene foto. Puedes ponérsela ahora desde Editar, o después en la tienda.</p>}
        <Campo etiqueta='Dónde se publica' como='select' value={juego} onChange={(e) => setJuego(e.target.value)}>
          {juegos.map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
          <option value=''>Accesorios</option>
        </Campo>
        {juego && <Campo etiqueta='Set o expansión (opcional)' value={expansion} onChange={(e) => setExpansion(e.target.value)} />}
        <Campo etiqueta='Peso para el envío (kg)' type='number' min='0.01' max='50' step='0.01' required ayuda='Ya empacado. Con esto se cobra el envío.' value={kilos} onChange={(e) => setKilos(e.target.value)} />
      </form>
    </Modal>
  );
}
