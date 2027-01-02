import { Package } from 'lucide-react';
import Campo from '../ui/Campo.jsx';

// Enlace de la foto, con la foto a la vista para saber si quedó bien.
export default function CampoFoto({ valor, onCambiar }) {
  return (
    <div className='tor-subir'>
      <span className='tor-foto'>{valor ? <img src={valor} alt='' /> : <Package size={22} aria-hidden='true' />}</span>
      <Campo etiqueta='Enlace de la foto (opcional)' type='url' placeholder='https://' value={valor} onChange={(e) => onCambiar(e.target.value)} />
    </div>
  );
}
