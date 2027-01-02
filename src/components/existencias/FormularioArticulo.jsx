import { useState } from 'react';
import { VALOR_COIN } from '../torneos/util.js';
import { pesos } from '../../lib/pesos.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Modal from '../ui/Modal.jsx';
import CampoFoto from './CampoFoto.jsx';

const CATEGORIAS = ['Sobres', 'Cartas', 'Cartas Promo', 'Accesorios', 'Playmats', 'Fundas / Sleeves', 'Deck Boxes'];

// Artículo que solo está en el prize wall. onGuardar(datos) responde true si quedó guardado.
export default function FormularioArticulo({ articulo, encabezado, error, ocupado, onGuardar, onCerrar }) {
  const [f, setF] = useState({
    nombre: articulo?.nombre ?? '', categoria: articulo?.categoria ?? 'Accesorios', costoCcCoins: String(articulo?.costoCcCoins ?? 10),
    stock: String(articulo?.stock ?? 1), imagen: articulo?.imagen ?? '', descripcion: articulo?.descripcion ?? '', coleccion: articulo?.coleccion ?? '',
  });
  const campo = (id) => ({ value: f[id], onChange: (e) => setF({ ...f, [id]: e.target.value }) });

  async function enviar(e) {
    e.preventDefault();
    if (!f.nombre.trim()) return;
    const coins = Number(f.costoCcCoins);
    if (await onGuardar({ ...f, id: articulo?.id, costoCcCoins: coins, equivalenteCop: coins * VALOR_COIN })) onCerrar();
  }

  return (
    <Modal
      titulo={articulo ? 'Editar artículo del prize wall' : 'Agregar al prize wall'}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='form-articulo' disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
        </>
      }
    >
      <form id='form-articulo' className='exi-formulario' onSubmit={enviar}>
        {encabezado}
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <Campo etiqueta='Nombre' required maxLength={200} data-foco {...campo('nombre')} />
        <div className='ui-dos'>
          <Campo etiqueta='Precio en CC Coins' type='number' min='1' step='1' required ayuda={`Equivale a ${pesos((Number(f.costoCcCoins) || 0) * VALOR_COIN)}`} {...campo('costoCcCoins')} />
          <Campo etiqueta='Cantidad' type='number' min='0' max='100000' step='1' required {...campo('stock')} />
        </div>
        <Campo etiqueta='Categoría' como='select' {...campo('categoria')}>
          {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
        </Campo>
        <Campo etiqueta='Colección (opcional)' maxLength={60} ayuda='Los premios de la misma colección salen juntos en el prize wall.' {...campo('coleccion')} />
        <Campo etiqueta='Descripción (opcional)' {...campo('descripcion')} />
        <CampoFoto valor={f.imagen} onCambiar={(imagen) => setF({ ...f, imagen })} />
      </form>
    </Modal>
  );
}
