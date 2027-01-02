import { Package } from 'lucide-react';
import { pesos } from '../../lib/pesos.js';
import { contarParte, faltanTorneo } from '../../lib/inventario.js';

// Un producto con su foto. En Torneo y Prize wall muestra la cantidad y el precio de allá.
export default function FichaInventario({ producto: p, lugar, onAbrir }) {
  const torneo = p.tipo === 'premio' ? p : p.torneo;
  const muro = p.tipo === 'muro' ? p : p.muro;
  const parte = (lugar === 'torneo' && torneo) || (lugar === 'muro' && muro) || p;
  const enCoins = parte === muro;
  // De una caja se apartan sobres: se ve el sobre, no la caja de donde sale.
  const nombre = parte.nombre;
  const imagen = parte.imagen || (parte.unidades > 1 ? '' : p.imagen);
  const precio = parte.precio == null ? 'Sin precio' : enCoins ? `${parte.precio} coins` : pesos(parte.precio);
  const faltan = faltanTorneo(p);
  const notas = [
    p.tipo === 'preventa' && p.entrega,
    p.tipo === 'propio' && 'Sin publicar',
    parte !== p && parte.unidades > 1 && 'Sobres sueltos',
    parte !== torneo && torneo && `${contarParte(torneo)} en torneo`,
    parte !== muro && muro && `${contarParte(muro)} en prize wall`,
  ].filter(Boolean);
  const avisos = [!p.contado && 'Por contar', faltan > 0 && `Faltan ${faltan} para torneo`].filter(Boolean);

  return (
    <li>
      <button type='button' className={parte.cantidad > 0 ? 'exi-ficha' : 'exi-ficha exi-agotada'} onClick={() => onAbrir(p)}>
        <span className='exi-foto'>{imagen ? <img src={imagen} alt='' loading='lazy' /> : <Package size={32} aria-hidden='true' />}</span>
        <span className='exi-linea'>
          <strong aria-label={`${parte.cantidad} unidades`}>{parte.cantidad}</strong>
          <span>{precio}</span>
        </span>
        <span className='exi-nombre'>{nombre}</span>
        {notas.length > 0 && <span className='exi-nota'>{notas.join(', ')}</span>}
        {avisos.length > 0 && <span className='exi-pendiente'>{avisos.join('. ')}</span>}
      </button>
    </li>
  );
}
