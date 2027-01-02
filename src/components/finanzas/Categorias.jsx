import {
  ArrowLeftRight, Bike, Bus, Ellipsis, Gamepad2, Handshake, HeartPulse, House, Layers, Megaphone, Package, PackageOpen, PawPrint, Percent,
  PiggyBank, Plug, ShoppingBasket, Store, Tag, Trophy, Truck, UserRound, Wallet,
} from 'lucide-react';

const ICONOS = {
  Hogar: House, Mercado: ShoppingBasket, Domicilios: Bike, Mascota: PawPrint, Transporte: Bus, Salud: HeartPulse, Gustos: Gamepad2,
  Mercancía: Package, Arriendo: Store, Servicios: Plug, Envíos: Truck, Empaques: PackageOpen, Publicidad: Megaphone,
  Venta: Tag, Torneo: Trophy, Socio: Handshake, Tienda: Store, Personal: UserRound, Intereses: Percent, Colección: Layers,
  Sueldo: Wallet, Ahorrar: PiggyBank, 'Sacar ahorros': ArrowLeftRight,
};

export default function Categorias({ opciones, activa, onElegir, etiqueta = 'En qué lo gastaste' }) {
  return (
    <div className='fin-categorias' role='group' aria-label={etiqueta}>
      {opciones.map((c) => {
        const Icono = ICONOS[c] ?? Ellipsis;
        return (
          <button key={c} type='button' aria-pressed={activa === c} onClick={() => onElegir(c)}>
            <Icono size={20} aria-hidden='true' /> {c}
          </button>
        );
      })}
    </div>
  );
}
