import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { BOLSILLOS, conSaldo, fechaCorta, guardarAparte, hoy, nuevoId, pesos } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import CampoDinero from '../ui/CampoDinero.jsx';
import Modal from '../ui/Modal.jsx';
import Pregunta from '../ui/Pregunta.jsx';

const TEXTOS = {
  deudas: {
    titulo: 'Te deben a ti', explica: 'Plata tuya que prestaste, aparte de la tienda.',
    nombre: 'Quién te debe', monto: 'Cuánto', extra: 'nota', extraTexto: 'Para qué fue (opcional)', detalle: (x) => x,
    boton: 'Me pagó', yaVolvio: 'Ya te pagó', completo: 'Pagado',
  },
  inversiones: {
    titulo: 'Inversiones', explica: 'Plata que pusiste en otros negocios.',
    nombre: 'En qué invertiste', monto: 'Cuánto pusiste', extra: 'con', extraTexto: 'Con quién (opcional)', detalle: (x) => `Con ${x}`,
    boton: 'Me devolvieron', yaVolvio: 'Ya recuperaste', completo: 'Recuperado',
  },
};

// Plata tuya que está en manos de otros. clave: 'deudas' o 'inversiones'.
// Lo que sale y lo que vuelve mueve tus saldos, pero no es gasto ni venta de la tienda.
export default function PlataAparte({ clave, datos, error, guardando, onCambiar }) {
  const t = TEXTOS[clave];
  const lista = conSaldo(datos[clave], datos.movimientos);
  const [f, setF] = useState(null); // lo que se agrega o edita
  const [pago, setPago] = useState(null); // { de, monto, fecha, a }
  const [porBorrar, setPorBorrar] = useState(null);
  const nuevo = f && !datos[clave].some((x) => x.id === f.id);

  async function guardar(e) {
    e.preventDefault();
    if (!f.monto || !f.nombre.trim()) return;
    if (await onCambiar(guardarAparte(datos, clave, { ...f, nombre: f.nombre.trim(), [t.extra]: (f[t.extra] ?? '').trim() }))) setF(null);
  }

  async function guardarPago(e) {
    e.preventDefault();
    if (!pago.monto || pago.monto > pago.de.saldo) return;
    const m = { id: nuevoId(), tipo: BOLSILLOS[pago.a].vuelve, fecha: pago.fecha, monto: pago.monto, nota: pago.de.nombre, deuda: pago.de.id };
    if (await onCambiar({ ...datos, movimientos: [...datos.movimientos, m] })) setPago(null);
  }

  function responderBorrar(si) {
    if (si) onCambiar({ ...datos, [clave]: datos[clave].filter((x) => x.id !== porBorrar.id) });
    setPorBorrar(null);
  }

  return (
    <section className='fin-panel'>
      <div className='fin-pedido-cabeza fin-cabeza-boton'>
        <h2>{t.titulo}</h2>
        <Boton variante='texto' onClick={() => setF({ id: nuevoId(), nombre: '', monto: null, fecha: hoy(), de: '' })}><Plus size={18} aria-hidden='true' /> Agregar</Boton>
      </div>
      <p className='fin-nota'>{t.explica}</p>
      {lista.length > 0 && (
        <ul className='fin-aparte'>
          {lista.map((x) => (
            <li key={x.id}>
              <div>
                <strong>{x.nombre}</strong>
                <span className='fin-nota'>
                  {[x[t.extra] && t.detalle(x[t.extra]), x.fecha && fechaCorta(x.fecha, { year: 'numeric' }), x.pagado > 0 && `${t.yaVolvio} ${pesos(x.pagado)} de ${pesos(x.monto)}`].filter(Boolean).join('. ')}
                </span>
              </div>
              <strong>{x.saldo > 0 ? pesos(x.saldo) : t.completo}</strong>
              <div className='fin-aparte-botones'>
                {x.saldo > 0 && <Boton variante='secundario' onClick={() => setPago({ de: x, monto: x.saldo, fecha: hoy(), a: 'personal' })}>{t.boton}</Boton>}
                <Boton variante='texto' icono aria-label={`Editar ${x.nombre}`} onClick={() => setF(datos[clave].find((d) => d.id === x.id))}><Pencil size={18} /></Boton>
                <Boton variante='texto' icono aria-label={`Borrar ${x.nombre}`} onClick={() => setPorBorrar(x)}><Trash2 size={18} /></Boton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {f && (
        <Modal
          titulo={t.titulo}
          onCerrar={() => setF(null)}
          pie={<><Boton variante='secundario' onClick={() => setF(null)}>Cancelar</Boton><Boton type='submit' form='plata-aparte' disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Boton></>}
        >
          <form id='plata-aparte' className='fin-formulario' onSubmit={guardar}>
            {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
            <Campo etiqueta={t.nombre} required data-foco value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
            <CampoDinero etiqueta={t.monto} required valor={f.monto} onCambiar={(monto) => setF({ ...f, monto })} />
            {nuevo && (
              <Campo etiqueta='De dónde salió' como='select' required value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })}>
                <option value='' disabled>Elige</option>
                {Object.entries(BOLSILLOS).map(([id, b]) => <option key={id} value={id}>{b.de}</option>)}
                <option value='antes'>Fue antes: mis saldos ya no la cuentan</option>
              </Campo>
            )}
            <div className='ui-dos'>
              <Campo etiqueta={t.extraTexto} value={f[t.extra] ?? ''} onChange={(e) => setF({ ...f, [t.extra]: e.target.value })} />
              <Campo etiqueta='Fecha' type='date' required={nuevo} max={hoy()} value={f.fecha ?? ''} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
            </div>
          </form>
        </Modal>
      )}
      {pago && (
        <Modal
          titulo={`${t.boton}: ${pago.de.nombre}`}
          onCerrar={() => setPago(null)}
          pie={<><Boton variante='secundario' onClick={() => setPago(null)}>Cancelar</Boton><Boton type='submit' form='plata-vuelve' disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Boton></>}
        >
          <form id='plata-vuelve' className='fin-formulario' onSubmit={guardarPago}>
            {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
            <CampoDinero
              etiqueta='Cuánto' required data-foco valor={pago.monto} onCambiar={(monto) => setPago({ ...pago, monto })}
              ayuda={`Faltan ${pesos(pago.de.saldo)}.`} error={pago.monto > pago.de.saldo ? `No puede ser más de ${pesos(pago.de.saldo)}.` : undefined}
            />
            <Campo etiqueta='A dónde entra' como='select' ayuda='No cuenta como venta.' value={pago.a} onChange={(e) => setPago({ ...pago, a: e.target.value })}>
              {Object.entries(BOLSILLOS).map(([id, b]) => <option key={id} value={id}>{b.a}</option>)}
            </Campo>
            <Campo etiqueta='Fecha' type='date' required min={datos.ajustes.desde || undefined} max={hoy()} value={pago.fecha} onChange={(e) => setPago({ ...pago, fecha: e.target.value })} />
          </form>
        </Modal>
      )}
      {porBorrar && (
        <Pregunta
          titulo={`¿Borrar ${porBorrar.nombre}?`}
          texto={`${porBorrar.saldo > 0 ? `Ya no contarán los ${pesos(porBorrar.saldo)} que faltan. ` : ''}La plata que salió o que volvió sigue en Movimientos.`}
          boton='Borrar'
          peligro
          onResponder={responderBorrar}
        />
      )}
    </section>
  );
}
