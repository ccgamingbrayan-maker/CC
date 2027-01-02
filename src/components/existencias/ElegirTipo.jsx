import { CalendarClock, Coins, Layers, Package, ShoppingBag, Trophy } from 'lucide-react';
import Modal from '../ui/Modal.jsx';

const TIPOS = [
  { id: 'carta', Icono: Layers, titulo: 'Carta', texto: 'Búscala por nombre o código y publícala en la tienda.' },
  { id: 'accesorio', Icono: ShoppingBag, titulo: 'Accesorio', texto: 'Búscalo por marca o escríbelo a mano, y publícalo en la tienda.' },
  { id: 'propio', Icono: Package, titulo: 'Caja, sobre o mazo', texto: 'Queda guardado solo para ti. Lo publicas cuando quieras.' },
  { id: 'preventa', Icono: CalendarClock, titulo: 'Preventa', texto: 'Se publica ya, con la fecha de entrega.' },
  { id: 'premio', Icono: Trophy, titulo: 'Producto solo para torneo', texto: 'Sale como premio de los torneos.' },
  { id: 'muro', Icono: Coins, titulo: 'Producto solo para prize wall', texto: 'Se canjea con CC Coins.' },
];

export default function ElegirTipo({ onElegir, onCerrar }) {
  return (
    <Modal titulo='¿Qué vas a agregar?' className='ui-modal-media' onCerrar={onCerrar}>
      <ul className='exi-tipos'>
        {TIPOS.map(({ id, Icono, titulo, texto }) => (
          <li key={id}>
            <button type='button' onClick={() => onElegir(id)}>
              <Icono size={28} aria-hidden='true' />
              <strong>{titulo}</strong>
              <span>{texto}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
