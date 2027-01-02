import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Minus, Package, PackageCheck, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { pesos } from '../../lib/pesos.js';
import { contarParte, faltanTorneo, llevaCosto, seVende } from '../../lib/inventario.js';
import CampoDinero from '../ui/CampoDinero.jsx';
import Boton from '../ui/Boton.jsx';
import Cajon from '../ui/Cajon.jsx';

const RUTAS = { carta: '/carta/', preventa: '/carta/', accesorio: '/accesorio/' };
const ETIQUETA_CANTIDAD = { preventa: 'Puedes vender', premio: 'Para torneos', muro: 'En el prize wall' };
const ETIQUETA_PRECIO = { preventa: 'Precio de la preventa', premio: 'Precio en torneo', muro: 'Precio en CC Coins' };

// En computador el cursor queda en la cantidad: se escribe, Enter, y pasa al siguiente.
const CON_TECLADO = window.matchMedia('(pointer: fine)').matches;

function Datos({ producto: p, onGuardar }) {
  const [cantidad, setCantidad] = useState(String(p.cantidad));
  const [costo, setCosto] = useState(p.costo);
  const [precio, setPrecio] = useState(p.precio);
  const formulario = useRef(null);
  const campo = useId();
  const vende = seVende(p);

  // Al pasar al siguiente el panel ya está abierto, así que el cursor se pone aquí.
  useEffect(() => {
    if (CON_TECLADO) formulario.current.querySelector('input').focus();
  }, []);

  const sumar = (n) => setCantidad(String(Math.max(0, (Number(cantidad) || 0) + n)));
  const ganancia = vende && costo != null && precio > 0 ? precio - costo : null;

  function enviar(e) {
    e.preventDefault();
    onGuardar({ cantidad: Number(cantidad), costo, precio }, e.nativeEvent.submitter?.value === 'siguiente');
  }

  return (
    <form id='datos-producto' ref={formulario} className='exi-formulario' onSubmit={enviar}>
      <div className='exi-cantidad'>
        <label htmlFor={campo}>{ETIQUETA_CANTIDAD[p.tipo] ?? 'Para vender'}</label>
        <div>
          <button type='button' aria-label='Quitar uno' disabled={!(Number(cantidad) > 0)} onClick={() => sumar(-1)}><Minus size={22} /></button>
          <input id={campo} data-foco={CON_TECLADO || undefined} type='number' inputMode='numeric' min='0' max='100000' step='1' required value={cantidad} onFocus={(e) => e.target.select()} onChange={(e) => setCantidad(e.target.value)} />
          <button type='button' aria-label='Sumar uno' onClick={() => sumar(1)}><Plus size={22} /></button>
        </div>
      </div>
      <div className={llevaCosto(p) ? 'ui-dos' : undefined}>
        {llevaCosto(p) && <CampoDinero etiqueta='Lo que te costó' ayuda='Cada uno. Solo lo ves tú.' placeholder='Falta' valor={costo} onCambiar={setCosto} />}
        <CampoDinero
          etiqueta={ETIQUETA_PRECIO[p.tipo] ?? 'Precio de venta'}
          placeholder={vende ? 'Falta' : '0'}
          required={p.tipo === 'muro' || p.tipo === 'preventa'}
          valor={precio}
          onCambiar={(n) => setPrecio(vende || p.tipo === 'premio' ? n : n || null)}
        />
      </div>
      {ganancia != null && <p className='exi-ganancia'>{ganancia < 0 ? 'Pierdes' : 'Ganas'} <strong>{pesos(Math.abs(ganancia))}</strong> por cada uno{costo === 0 && ', porque no te costó nada'}.</p>}
    </form>
  );
}

// Todo lo de un producto. onGuardar(datos, pasarAlSiguiente)
export default function PanelProducto({ producto: p, haySiguiente, error, ocupado, onGuardar, onRepartir, onEditar, onPublicar, onLlego, onBorrar, onCerrar }) {
  const faltan = faltanTorneo(p);

  return (
    <Cajon
      titulo='Producto'
      lado='derecha'
      onCerrar={onCerrar}
      pie={
        <>
          {haySiguiente && <Boton type='submit' form='datos-producto' value='siguiente' disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar y seguir'}</Boton>}
          <Boton type='submit' form='datos-producto' variante={haySiguiente ? 'secundario' : 'principal'} disabled={ocupado}>Guardar</Boton>
        </>
      }
    >
      <div className='exi-panel'>
        <span className='exi-foto'>{p.imagen ? <img src={p.imagen} alt='' /> : <Package size={40} aria-hidden='true' />}</span>
        <div>
          <h3>{p.nombre}</h3>
          <p>{p.detalle}</p>
          {!p.contado && <p className='exi-pendiente'>Por contar</p>}
        </div>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}

        {/* La clave incluye lo guardado: si cambia en la base, los campos muestran el dato nuevo. */}
        <Datos key={[p.clave, p.cantidad, p.costo, p.precio].join('|')} producto={p} onGuardar={onGuardar} />

        {seVende(p) && (
          <section className='exi-apartado'>
            <h4>Apartado</h4>
            <dl>
              <div>
                <dt>Torneo</dt>
                <dd>{p.torneo ? `${contarParte(p.torneo)} a ${pesos(p.torneo.precio)}` : 'Nada'}{faltan > 0 && <span className='exi-pendiente'>faltan {faltan}</span>}</dd>
              </div>
              <div>
                <dt>Prize wall</dt>
                <dd>{p.muro ? `${contarParte(p.muro)} a ${p.muro.precio} CC Coins` : 'Nada'}</dd>
              </div>
            </dl>
            <Boton variante='secundario' disabled={ocupado} onClick={onRepartir}>{p.torneo || p.muro ? 'Cambiar lo apartado' : 'Apartar para torneo o prize wall'}</Boton>
          </section>
        )}

        <div className='exi-acciones'>
          {p.tipo === 'preventa' && <Boton variante='texto' disabled={ocupado} onClick={onLlego}><PackageCheck size={18} aria-hidden='true' /> Ya llegó, pasar a venta</Boton>}
          {p.tipo === 'propio' && <Boton variante='texto' disabled={ocupado} onClick={onPublicar}><Upload size={18} aria-hidden='true' /> Publicar en la tienda</Boton>}
          <Boton variante='texto' disabled={ocupado} onClick={onEditar}><Pencil size={18} aria-hidden='true' /> Editar nombre, foto y detalles</Boton>
          {RUTAS[p.tipo] && <Boton como={Link} variante='texto' to={`${RUTAS[p.tipo]}${p.id}`}><ExternalLink size={18} aria-hidden='true' /> Ver en la tienda</Boton>}
          <Boton variante='texto' disabled={ocupado} onClick={onBorrar}><Trash2 size={18} aria-hidden='true' /> Borrar</Boton>
        </div>
      </div>
    </Cajon>
  );
}
