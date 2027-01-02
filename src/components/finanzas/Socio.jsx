import { useState } from 'react';
import { Handshake, Pencil, Plus, Trash2 } from 'lucide-react';
import { calcularFactura, cuentaSocio, dolares, fechaCorta, pesos } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import Etiqueta from '../ui/Etiqueta.jsx';
import Pregunta from '../ui/Pregunta.jsx';
import Tabla from '../ui/Tabla.jsx';
import FormularioFactura from './FormularioFactura.jsx';

const falta = <Etiqueta tono='aviso'>Falta precio</Etiqueta>;
const COLUMNAS = [
  { id: 'nombre', titulo: 'Producto', celda: (p) => `${p.cantidad} × ${p.nombre}` },
  { id: 'de', titulo: 'Es de', celda: (p) => (p.de === 'mio' ? 'Tuyo' : 'Socio') },
  { id: 'costo', titulo: 'Costo', numero: true, celda: (p) => dolares(p.costoTotal) },
  { id: 'venta', titulo: 'Se lo vendes', numero: true, celda: (p) => (p.de === 'mio' ? 'No aplica' : p.venta == null ? falta : dolares(p.venta)) },
  { id: 'cuenta', titulo: 'En la cuenta', numero: true, celda: (p) => (p.cuenta == null ? 'Pendiente' : <strong>{p.cuenta > 0 && '+'}{dolares(p.cuenta)}</strong>) },
];

export default function Socio({ datos, error, guardando, onCambiar, onPago }) {
  const [editando, setEditando] = useState(null); // factura, o 'nueva'
  const [porBorrar, setPorBorrar] = useState(null);
  const { facturas, ajustes } = datos;
  const total = cuentaSocio(datos);
  const lista = [...facturas].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((f) => ({ ...f, calculo: calcularFactura(f) }));

  async function guardar(factura) {
    const existe = facturas.some((f) => f.id === factura.id);
    const nuevas = existe ? facturas.map((f) => (f.id === factura.id ? factura : f)) : [...facturas, factura];
    if (await onCambiar({ ...datos, facturas: nuevas })) setEditando(null);
  }

  function responderBorrar(si) {
    if (si) onCambiar({ ...datos, facturas: facturas.filter((f) => f.id !== porBorrar.id) });
    setPorBorrar(null);
  }

  return (
    <>
      <section className='fin-panel fin-saldo'>
        <div>
          <h2>{total.saldo < 0 ? 'Le debes a tu socio' : 'Tu socio te debe'}</h2>
          <p className='fin-grande'>
            {dolares(Math.abs(total.saldo))}
            {ajustes.tasa > 0 && <span> unos {pesos(Math.abs(total.saldo) * ajustes.tasa)}</span>}
          </p>
          {total.sinPrecio > 0 && (
            <p className='ui-mensaje-aviso'>
              Cuenta incompleta: {total.sinPrecio === 1 ? 'falta el precio de 1 producto' : `faltan los precios de ${total.sinPrecio} productos`} que se queda él.
            </p>
          )}
        </div>
        <dl className='fin-lineas'>
          <div><dt>Ganaste vendiéndole</dt><dd>{dolares(total.ganancia)}</dd></div>
          <div><dt>Costo de lo tuyo que él pagó</dt><dd>{dolares(total.tuyo)}</dd></div>
          <div><dt>{total.pagado < 0 ? 'Ya le pagaste' : 'Ya te pagó'}</dt><dd>{dolares(Math.abs(total.pagado))}</dd></div>
        </dl>
        <div className='cobros-botones'>
          <Boton onClick={() => setEditando('nueva')}><Plus size={18} aria-hidden='true' /> Nueva factura</Boton>
          <Boton variante='secundario' onClick={() => onPago({ tipo: total.saldo < 0 ? 'pagoSocio' : 'socio' })}>{total.saldo < 0 ? 'Le pagué al socio' : 'El socio me pagó'}</Boton>
        </div>
      </section>

      {lista.length === 0 && (
        <div className='admin-vacio'>
          <Handshake size={40} aria-hidden='true' />
          <h2>Anota la primera factura</h2>
          <p>Marca qué producto es tuyo y cuál del socio. La cuenta se hace sola.</p>
        </div>
      )}
      {lista.map((f) => (
        <article key={f.id} className='fin-panel'>
          <header className='fin-pedido-cabeza'>
            <h2>{f.nombre}</h2>
            <time dateTime={f.fecha}>{fechaCorta(f.fecha, { year: 'numeric' })}</time>
          </header>
          <Tabla descripcion={`Productos de ${f.nombre}`} columnas={COLUMNAS} filas={f.calculo.productos} />
          <footer className='fin-pedido-pie'>
            <p>
              {f.pago === 'socio' ? 'La pagó el socio.' : 'La pagaste tú.'} {f.calculo.cuenta < 0 ? 'Le debes' : 'Te debe'} <strong>{dolares(Math.abs(f.calculo.cuenta))}</strong>{f.nota && `. ${f.nota}`}
            </p>
            <Boton variante='texto' icono aria-label={`Editar ${f.nombre}`} onClick={() => setEditando(f)}><Pencil size={18} /></Boton>
            <Boton variante='texto' icono aria-label={`Borrar ${f.nombre}`} onClick={() => setPorBorrar(f)}><Trash2 size={18} /></Boton>
          </footer>
        </article>
      ))}

      {editando && (
        <FormularioFactura
          factura={editando === 'nueva' ? null : facturas.find((f) => f.id === editando.id)}
          tasa={ajustes.tasa}
          error={error}
          guardando={guardando}
          onGuardar={guardar}
          onCerrar={() => setEditando(null)}
        />
      )}
      {porBorrar && (
        <Pregunta
          titulo={`¿Borrar ${porBorrar.nombre}?`}
          texto='No se puede deshacer. Los pagos siguen en Movimientos.'
          boton='Borrar factura'
          peligro
          onResponder={responderBorrar}
        />
      )}
    </>
  );
}
