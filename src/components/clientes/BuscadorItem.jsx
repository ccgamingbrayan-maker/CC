import { useEffect, useState } from 'react';
import { Package, X } from 'lucide-react';
import { buscarItemsInventario, listarMiColeccion } from '../../lib/cuentas.js';
import { imagenLiviana } from '../../lib/portada.js';
import { pesos } from '../../lib/pesos.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Cantidad from '../ui/Cantidad.jsx';
import Segmento from '../ui/Segmento.jsx';

const FUENTES = [{ id: 'coleccion', texto: 'Mi colección' }, { id: 'tienda', texto: 'Tienda' }];

function Foto({ item }) {
  return item.imagen ? <img src={imagenLiviana(item.imagen)} alt='' loading='lazy' /> : <span className='buscador-sin-foto'><Package size={18} aria-hidden='true' /></span>;
}

function detalle(item) {
  const partes = item.tipo === 'coleccion' ? [item.expansion] : [item.precio ? pesos(item.precio) : 'Sin precio'];
  const quedan = item.stock > 0 ? `quedan ${item.stock}` : item.tipo === 'coleccion' ? 'ya la prestaste' : 'agotado';
  return [...partes, quedan].filter(Boolean).join(', ');
}

// Enlaza un producto de la tienda y, con `coleccion`, también una carta propia.
export default function BuscadorItem({ coleccion = false, item, cantidad, onElegir, onCantidad }) {
  const [fuente, setFuente] = useState(coleccion ? 'coleccion' : 'tienda');
  const [texto, setTexto] = useState('');
  const [lista, setLista] = useState(null); // null: todavía no hay nada que mostrar
  const [error, setError] = useState('');
  const buscable = fuente === 'coleccion' || texto.trim().length >= 2;

  useEffect(() => {
    if (item || !buscable) return;
    let vigente = true;
    const espera = setTimeout(async () => {
      try {
        const r = await (fuente === 'coleccion' ? listarMiColeccion(texto) : buscarItemsInventario(texto));
        if (!vigente) return;
        setLista(r);
        setError('');
      } catch (e) {
        if (vigente) setError(e.message);
      }
    }, 250);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [item, fuente, texto, buscable]);

  if (item) {
    return (
      <div className='cobros-ancho buscador-elegido'>
        <Foto item={item} />
        <div>
          <strong>{item.nombre}</strong>
          <p className='cuenta-nota'>{detalle(item)}</p>
        </div>
        <Cantidad valor={cantidad} maximo={item.stock} onCambiar={(d) => onCantidad(cantidad + d)} />
        <Boton variante='texto' icono aria-label={`Quitar ${item.nombre}`} onClick={() => onElegir(null)}><X size={18} /></Boton>
      </div>
    );
  }

  return (
    <div className='cobros-ancho buscador'>
      {coleccion && (
        <Segmento
          etiqueta='De dónde sale'
          opciones={FUENTES}
          activa={fuente}
          onCambiar={(f) => {
            setLista(null);
            setFuente(f);
          }}
        />
      )}
      <Campo
        etiqueta={fuente === 'coleccion' ? 'Busca en tu colección' : 'Busca un producto de la tienda'}
        type='search'
        autoComplete='off'
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />
      {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
      {buscable && lista && (lista.length === 0 ? (
        <p className='cuenta-nota'>No encontramos nada. Puedes escribirlo abajo.</p>
      ) : (
        <ul>
          {lista.map((r) => (
            <li key={`${r.tipo}-${r.id}`}>
              <button type='button' disabled={r.stock < 1} onClick={() => { setTexto(''); setLista(null); onElegir(r); }}>
                <Foto item={r} />
                <span>
                  <strong>{r.nombre}</strong>
                  <span className='cuenta-nota'>{detalle(r)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
