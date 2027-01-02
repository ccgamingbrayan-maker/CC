import { useState } from 'react';
import { pesos } from '../../lib/pesos.js';
import { conMismoNombre } from '../../lib/inventario.js';
import CampoDinero from '../ui/CampoDinero.jsx';
import { JUEGOS_TORNEO, VALOR_COIN } from '../torneos/util.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Modal from '../ui/Modal.jsx';

const NUEVO = '__nuevo';
const CATEGORIAS = ['Sobres', 'Cajas / Displays', 'Cartas Promo', 'Playmats', 'Accesorios'];
const enCoins = (precio) => String(Math.max(1, Math.round((precio || 0) / VALOR_COIN)));

// Reparte lo que hay entre venta, torneo y prize wall. Torneo y prize wall guardan cada uno su cantidad y su precio.
// `premios` y `articulos` son los de torneo y prize wall que aún no están unidos a un producto.
export default function RepartirProducto({ producto: p, premios, articulos, error, ocupado, onGuardar, onSeparar, onCerrar }) {
  const esAccesorio = p.detalle.startsWith('Accesorio');
  const unidas = p.cantidad + (p.torneo?.cantidad ?? 0) + (p.muro?.cantidad ?? 0);

  // Al unir con algo que ya existe no se suman las cantidades: pueden ser las mismas unidades. El total lo escribe la persona.
  const conPremio = (id) => {
    const x = premios.find((y) => y.id === id);
    return { premio: id, torneo: String(x?.cantidad ?? 0), precio: x?.precio ?? p.precio };
  };
  const conArticulo = (id) => {
    const x = articulos.find((y) => y.id === id);
    return { articulo: id, muro: String(x?.cantidad ?? 0), coins: x ? String(x.precio) : enCoins(p.precio) };
  };

  const [f, setF] = useState(() => {
    const premio = p.torneo ? null : conMismoNombre(p, premios);
    const articulo = p.muro ? null : conMismoNombre(p, articulos);
    return {
      juego: p.detalle.startsWith('Riftbound') ? 'Riftbound TCG' : esAccesorio ? 'General' : 'One Piece TCG',
      categoria: esAccesorio ? 'Accesorios' : 'Cajas / Displays',
      unidades: String(p.torneo?.unidades ?? p.muro?.unidades ?? 1),
      total: premio || articulo ? '' : String(unidas),
      venta: String(p.cantidad),
      ...conPremio(premio?.id ?? ''),
      ...conArticulo(articulo?.id ?? ''),
      ...(p.torneo && { torneo: String(p.torneo.cantidad), precio: p.torneo.precio }),
      ...(p.muro && { muro: String(p.muro.cantidad), coins: String(p.muro.precio) }),
      fijo: String(p.torneo?.fijo || ''),
    };
  });
  const cambiar = (cambios) => setF((antes) => ({ ...antes, ...cambios }));
  const campo = (id) => ({ value: f[id], onChange: (e) => cambiar({ [id]: e.target.value }) });
  const entero = { type: 'number', min: '0', max: '100000', step: '1' };

  const premio = p.torneo ?? premios.find((x) => x.id === f.premio);
  const articulo = p.muro ?? articulos.find((x) => x.id === f.articulo);
  const aTorneo = Boolean(p.torneo || f.premio);
  const aMuro = Boolean(p.muro || f.articulo);
  const porConfirmar = Boolean((!p.torneo && premio) || (!p.muro && articulo));

  const unidades = Math.max(1, Number(f.unidades) || 1);
  const seAbre = unidades > 1;
  const torneo = aTorneo ? Number(f.torneo) || 0 : 0;
  const muro = aMuro ? Number(f.muro) || 0 : 0;
  const venta = seAbre ? Number(f.venta) || 0 : (Number(f.total) || 0) - torneo - muro;
  const sobran = !seAbre && f.total !== '' && venta < 0;
  const partes = [`${venta} para venta`, aTorneo && `${torneo} para torneo`, aMuro && `${muro} para prize wall`].filter(Boolean);

  function elegir(cambios, otro) {
    const existente = [cambios.premio, cambios.articulo, otro].some((id) => id && id !== NUEVO);
    cambiar({ ...cambios, total: existente ? '' : String(unidas) });
  }

  function enviar(e) {
    e.preventDefault();
    if (sobran || !(aTorneo || aMuro)) return;
    const imagen = p.imagen || null;
    onGuardar({
      venta,
      torneo: aTorneo ? {
        id: premio?.id, vista: premio?.cantidad ?? 0, cantidad: torneo, unidades, precio: f.precio || 0, fijo: Number(f.fijo) || 0,
        nuevo: premio ? null : { nombre: p.nombre, juego: f.juego, categoria: seAbre ? 'Sobres' : f.categoria, imagen },
      } : null,
      muro: aMuro ? {
        id: articulo?.id, vista: articulo?.cantidad ?? 0, cantidad: muro, unidades, coins: Number(f.coins), valor: Number(f.coins) * VALOR_COIN,
        nuevo: articulo ? null : { nombre: p.nombre, categoria: seAbre ? 'Sobres' : 'Accesorios', imagen },
      } : null,
    });
  }

  return (
    <Modal
      titulo='Venta, torneo y prize wall'
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='repartir-producto' disabled={ocupado || sobran || !(aTorneo || aMuro)}>{ocupado ? 'Guardando…' : 'Guardar'}</Boton>
        </>
      }
    >
      <form id='repartir-producto' className='exi-formulario' onSubmit={enviar}>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <p><strong>{p.nombre}</strong></p>

        {p.torneo ? (
          <p className='exi-union'><span>En torneo: {p.torneo.nombre}</span> <Boton variante='texto' disabled={ocupado} onClick={() => onSeparar('torneo', p.torneo.id)}>Dejar de unir</Boton></p>
        ) : (
          <Campo etiqueta='Torneo' como='select' value={f.premio} onChange={(e) => elegir(conPremio(e.target.value), f.articulo)}>
            <option value=''>No va a torneo</option>
            <option value={NUEVO}>Agregarlo a torneo</option>
            {premios.map((x) => <option key={x.id} value={x.id}>Unir con {x.nombre} ({x.cantidad})</option>)}
          </Campo>
        )}
        {f.premio === NUEVO && (
          <div className='ui-dos'>
            <Campo etiqueta='Juego' como='select' {...campo('juego')}>
              {JUEGOS_TORNEO.map((j) => <option key={j.id} value={j.id}>{j.texto}</option>)}
              <option value='General'>General</option>
            </Campo>
            {!seAbre && (
              <Campo etiqueta='Categoría' como='select' {...campo('categoria')}>
                {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
              </Campo>
            )}
          </div>
        )}
        {p.muro ? (
          <p className='exi-union'><span>En prize wall: {p.muro.nombre}</span> <Boton variante='texto' disabled={ocupado} onClick={() => onSeparar('muro', p.muro.id)}>Dejar de unir</Boton></p>
        ) : (
          <Campo etiqueta='Prize wall' como='select' value={f.articulo} onChange={(e) => elegir(conArticulo(e.target.value), f.premio)}>
            <option value=''>No va al prize wall</option>
            <option value={NUEVO}>Agregarlo al prize wall</option>
            {articulos.map((x) => <option key={x.id} value={x.id}>Unir con {x.nombre} ({x.cantidad})</option>)}
          </Campo>
        )}

        {(aTorneo || aMuro) && (
          <>
            <Campo etiqueta='¿Cuántas salen de cada una?' {...entero} min='1' max='1000' required ayuda='Si abres una caja de 24 sobres, escribe 24. Si va entera, deja 1.' {...campo('unidades')} />
            {porConfirmar && !seAbre && <p className='ui-mensaje-info'>Escribe cuántas tienes de verdad en total. No se suman solas, para no contar dos veces las mismas.</p>}
            <div className='ui-dos'>
              {seAbre
                ? <Campo etiqueta='Cerradas, para venta' {...entero} required {...campo('venta')} />
                : <Campo etiqueta='Total que tienes' {...entero} required data-foco error={sobran ? 'Es menos de lo que apartaste.' : undefined} {...campo('total')} />}
              {aTorneo && <Campo etiqueta={seAbre ? 'Sueltas, para torneo' : 'Para torneo'} {...entero} required {...campo('torneo')} />}
              {aMuro && <Campo etiqueta={seAbre ? 'Sueltas, para prize wall' : 'Para prize wall'} {...entero} required {...campo('muro')} />}
            </div>
            {seAbre && (
              <div className='exi-union'>
                {aTorneo && <Boton variante='secundario' disabled={venta < 1} onClick={() => cambiar({ venta: String(venta - 1), torneo: String(torneo + unidades) })}>Abrir 1 para torneo</Boton>}
                {aMuro && <Boton variante='secundario' disabled={venta < 1} onClick={() => cambiar({ venta: String(venta - 1), muro: String(muro + unidades) })}>Abrir 1 para prize wall</Boton>}
              </div>
            )}
            <div className='ui-dos'>
              {aTorneo && <CampoDinero etiqueta='Precio en torneo' ayuda={p.precio ? `En venta normal: ${pesos(p.precio)}` : undefined} required valor={f.precio} onCambiar={(precio) => cambiar({ precio })} />}
              {aTorneo && <Campo etiqueta='Cantidad fija (opcional)' {...entero} ayuda='Te avisa si hay menos para torneo.' {...campo('fijo')} />}
              {aMuro && <Campo etiqueta='CC Coins en prize wall' {...entero} min='1' required ayuda={`Equivale a ${pesos((Number(f.coins) || 0) * VALOR_COIN)}`} {...campo('coins')} />}
            </div>
            {!sobran && (seAbre || f.total !== '') && <p className='exi-resultado' aria-live='polite'>Quedan <strong>{partes.join(', ')}</strong>.</p>}
          </>
        )}
      </form>
    </Modal>
  );
}
