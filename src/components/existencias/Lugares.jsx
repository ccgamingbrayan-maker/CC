import { LUGARES } from '../../lib/inventario.js';

const TEXTOS = { venta: 'para vender', preventas: 'en preventa', torneo: 'para torneos', muro: 'en el prize wall' };

// Los tres productos con foto de más valor, abiertos como una mano de cartas.
const mano = (productos) => productos.filter((p) => p.imagen && p.cantidad > 0).sort((a, b) => (b.precio ?? 0) - (a.precio ?? 0)).slice(0, 3);

// Dónde está la mercancía. Cada lugar filtra la lista; al tocarlo otra vez se vuelve a ver todo.
export default function Lugares({ productos, unidades, activo, onElegir }) {
  return (
    <div className='exi-lugares' role='group' aria-label='Ver solo lo que está'>
      {Object.entries(TEXTOS).map(([id, texto]) => (
        <button key={id} type='button' aria-pressed={activo === id} onClick={() => onElegir(activo === id ? 'todos' : id)}>
          <strong>{unidades[id].toLocaleString('es-CO')}</strong>
          <span>{texto}</span>
          <span className='exi-mano' aria-hidden='true'>
            {mano(productos.filter(LUGARES[id].pasa)).map((p) => <img key={p.clave} src={p.imagen} alt='' />)}
          </span>
        </button>
      ))}
    </div>
  );
}
