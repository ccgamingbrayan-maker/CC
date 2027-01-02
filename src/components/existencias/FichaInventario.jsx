import { Package } from 'lucide-react';
import { pesos } from '../../lib/pesos.js';
import { faltanTorneo } from '../../lib/inventario.js';

// Un producto con su foto. En Torneo y Prize wall muestra la cantidad y el precio de allá.
export default function FichaInventario({ producto: p, lugar, onAbrir }) {
  const torneo = p.tipo === 'premio' ? p : p.torneo;
  const muro = p.tipo === 'muro' ? p : p.muro;
  const parte = (lugar === 'torneo' && torneo) || (lugar === 'muro' && muro) || p;
  const enCoins = parte === muro;
  const precio = parte.precio == null ? 'Sin precio' : enCoins ? `${parte.precio} coins` : pesos(parte.precio);
  const faltan = faltanTorneo(p);
  const notas = [
    p.tipo === 'preventa' && p.entrega,
    p.tipo === 'propio' && 'Sin publicar',
    parte !== torneo && torneo && `${torneo.cantidad} en torneo`,
    parte !== muro && muro && `${muro.cantidad} en prize wall`,
  ].filter(Boolean);
  const avisos = [!p.contado && 'Por contar', faltan > 0 && `Faltan ${faltan} para torneo`].filter(Boolean);

  return (
    <li>
      <button type='button' className={parte.cantidad > 0 ? 'exi-ficha' : 'exi-ficha exi-agotada'} onClick={() => onAbrir(p)}>
        <span className='exi-foto'>{p.imagen ? <img src={p.imagen} alt='' loading='lazy' /> : <Package size={32} aria-hidden='true' />}</span>
        <span className='exi-linea'>
          <strong aria-label={`${parte.cantidad} unidades`}>{parte.cantidad}</strong>
          <span>{precio}</span>
        </span>
        <span className='exi-nombre'>{p.nombre}</span>
        {notas.length > 0 && <span className='exi-nota'>{notas.join(', ')}</span>}
        {avisos.length > 0 && <span className='exi-pendiente'>{avisos.join('. ')}</span>}
      </button>
    </li>
  );
}
