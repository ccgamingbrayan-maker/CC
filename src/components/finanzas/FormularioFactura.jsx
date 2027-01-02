import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { calcularFactura, dolares, hoy, nuevoId } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import CampoDinero from '../ui/CampoDinero.jsx';
import Modal from '../ui/Modal.jsx';
import Segmento from '../ui/Segmento.jsx';

const PAGOS = [{ id: 'socio', texto: 'El socio' }, { id: 'yo', texto: 'Yo' }];
const DUENOS = [{ id: 'socio', texto: 'Socio' }, { id: 'mio', texto: 'Mío' }];
const productoVacio = () => ({ id: nuevoId(), nombre: '', cantidad: '1', costo: '', precio: '', de: 'socio' });

const numero = (t) => Math.max(0, Number(t) || 0);
const vacio = (t) => t == null || t === '';

// Lo que se escribe pasa a números. Un precio vacío queda pendiente, no en 0.
const aFactura = (f) => ({
  ...f,
  nombre: f.nombre.trim(),
  nota: f.nota.trim(),
  envio: numero(f.envio),
  tasa: f.tasa || 0,
  productos: f.productos.map((p) => ({
    ...p,
    nombre: p.nombre.trim(),
    cantidad: Math.round(numero(p.cantidad)),
    costo: numero(p.costo),
    precio: p.de === 'mio' || vacio(p.precio) ? null : numero(p.precio),
  })),
});

export default function FormularioFactura({ factura, tasa, error, guardando, onGuardar, onCerrar }) {
  const [f, setF] = useState(
    () => factura ?? { id: nuevoId(), fecha: hoy(), nombre: '', pago: 'socio', envio: '', tasa, nota: '', productos: [productoVacio()] },
  );
  const poner = (campo, valor) => setF({ ...f, [campo]: valor });
  const ponerEn = (id, campo, valor) =>
    setF({ ...f, productos: f.productos.map((p) => (p.id === id ? { ...p, [campo]: valor } : p)) });

  const limpia = aFactura(f);
  const c = calcularFactura(limpia);

  return (
    <Modal
      titulo={factura ? 'Editar factura' : 'Nueva factura con el socio'}
      className='ui-modal-grande'
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='factura-socio' disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar factura'}</Boton>
        </>
      }
    >
      <form id='factura-socio' className='fin-formulario' onSubmit={(e) => { e.preventDefault(); onGuardar(limpia); }}>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <div className='fin-campos'>
          <Campo etiqueta='Número o nombre' required data-foco value={f.nombre} onChange={(e) => poner('nombre', e.target.value)} />
          <Campo etiqueta='Fecha' type='date' required value={f.fecha} onChange={(e) => poner('fecha', e.target.value)} />
          <div className='ui-campo'>
            <span className='ui-campo-etiqueta'>Quién la pagó</span>
            <Segmento etiqueta='Quién la pagó' opciones={PAGOS} activa={f.pago} onCambiar={(v) => poner('pago', v)} />
          </div>
          <Campo etiqueta='Envío de la factura (USD)' type='number' min='0' step='0.01' value={f.envio} onChange={(e) => poner('envio', e.target.value)} />
          <CampoDinero etiqueta='Dólar en pesos' required valor={f.tasa || null} onCambiar={(v) => poner('tasa', v)} />
        </div>

        {f.productos.map((p, i) => (
          <fieldset key={p.id} className='fin-producto'>
            <legend>Producto {i + 1}</legend>
            <Campo etiqueta='Nombre' required className='fin-producto-nombre' value={p.nombre} onChange={(e) => ponerEn(p.id, 'nombre', e.target.value)} />
            <div className='ui-campo'>
              <span className='ui-campo-etiqueta'>Es de</span>
              <Segmento etiqueta={`De quién es el producto ${i + 1}`} opciones={DUENOS} activa={p.de} onCambiar={(v) => ponerEn(p.id, 'de', v)} />
            </div>
            <Campo etiqueta='Cantidad' type='number' min='1' step='1' required value={p.cantidad} onChange={(e) => ponerEn(p.id, 'cantidad', e.target.value)} />
            <Campo etiqueta='Costo c/u USD' type='number' min='0' step='any' required value={p.costo} onChange={(e) => ponerEn(p.id, 'costo', e.target.value)} />
            {p.de === 'socio' ? (
              <Campo etiqueta='Se lo vendo c/u' type='number' min='0' step='any' placeholder='Falta' value={p.precio ?? ''} onChange={(e) => ponerEn(p.id, 'precio', e.target.value)} />
            ) : <span className='fin-producto-hueco' />}
            {f.productos.length > 1 && (
              <Boton variante='texto' icono aria-label={`Quitar producto ${i + 1}`} onClick={() => poner('productos', f.productos.filter((x) => x.id !== p.id))}><Trash2 size={18} /></Boton>
            )}
          </fieldset>
        ))}
        <Boton variante='secundario' className='fin-izquierda' onClick={() => poner('productos', [...f.productos, productoVacio()])}>
          <Plus size={18} aria-hidden='true' /> Agregar producto
        </Boton>
        <Campo etiqueta='Nota (opcional)' value={f.nota} onChange={(e) => poner('nota', e.target.value)} />

        <section className='fin-calculo' aria-live='polite'>
          <h3>Cómo queda esta factura</h3>
          <dl>
            <div><dt>Ganas con el socio</dt><dd>{dolares(c.ganancia)}</dd></div>
            <div><dt>Costo de lo tuyo</dt><dd>{dolares(c.tuyo)}</dd></div>
            <div><dt>{c.cuenta < 0 ? 'Le debes' : 'Te debe'}</dt><dd>{dolares(Math.abs(c.cuenta))}</dd></div>
          </dl>
          {c.sinPrecio > 0 && <p>{c.sinPrecio === 1 ? 'Falta 1 precio' : `Faltan ${c.sinPrecio} precios`}. Puedes guardar y ponerlos después.</p>}
        </section>
      </form>
    </Modal>
  );
}
