import { useState } from 'react';
import { CATEGORIAS, CATEGORIAS_TIENDA, GRUPOS, TIPOS, armarMovimiento, dolares, dolaresQueCubre, hoy, nuevoId, pesos } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import Modal from '../ui/Modal.jsx';
import CampoDinero from '../ui/CampoDinero.jsx';
import Categorias from './Categorias.jsx';

const OPCIONES = { gastoPersonal: CATEGORIAS, gastoTienda: CATEGORIAS_TIENDA };

// `inicial` trae un movimiento para editar (con id) o valores sugeridos para uno nuevo.
export default function FormularioMovimiento({ inicial, tasa, error, guardando, onGuardar, onCerrar }) {
  const [f, setF] = useState(() => ({
    id: nuevoId(), tipo: 'gastoPersonal', categoria: 'Otros', fecha: hoy(), monto: null, costo: null, nota: '', ...inicial,
  }));
  const poner = (campo) => (valor) => setF({ ...f, [campo]: valor });
  const tipo = TIPOS[f.tipo];

  function enviar(e) {
    e.preventDefault();
    if (f.monto) onGuardar(armarMovimiento(f, tasa));
  }

  return (
    <Modal
      titulo={inicial?.id ? 'Editar movimiento' : 'Registrar movimiento'}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='movimiento' disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Boton>
        </>
      }
    >
      <form id='movimiento' className='fin-formulario' onSubmit={enviar}>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <CampoDinero etiqueta='Monto' required data-foco valor={f.monto} onCambiar={poner('monto')} />
        <Campo etiqueta='Qué fue' como='select' disabled={tipo.deuda} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value, categoria: 'Otros' })}>
          {tipo.deuda && <option value={f.tipo}>{tipo.texto}</option>}
          {Object.entries(GRUPOS).map(([grupo, ids]) => (
            <optgroup key={grupo} label={grupo}>
              {ids.map((id) => <option key={id} value={id}>{TIPOS[id].texto}</option>)}
            </optgroup>
          ))}
        </Campo>
        {OPCIONES[f.tipo] && <Categorias opciones={OPCIONES[f.tipo]} activa={f.categoria} onElegir={poner('categoria')} />}
        {(f.tipo === 'venta' || f.tipo === 'torneo') && (
          <p className='fin-nota'>Los pedidos de la página, los pagos de tus clientes y los torneos ya entran solos. Anota aquí solo lo que vendiste por fuera.</p>
        )}
        {tipo.socio && (
          <Campo etiqueta='Dólares que cubre' type='number' min='0' step='0.01' ayuda={`Vacío: ${dolares(dolaresQueCubre(f.monto, tasa))}, con el dólar a ${pesos(tasa)}.`} value={f.usd ?? ''} onChange={(e) => poner('usd')(e.target.value)} />
        )}
        {tipo.costo && (
          <CampoDinero etiqueta={tipo.costo} ayuda='Si no lo sabes, déjalo vacío: quedará como pendiente.' valor={f.costo} onCambiar={poner('costo')} />
        )}
        <div className='ui-dos'>
          <Campo etiqueta='Fecha' type='date' required max={hoy()} value={f.fecha} onChange={(e) => poner('fecha')(e.target.value)} />
          <Campo etiqueta='Nota (opcional)' value={f.nota} onChange={(e) => poner('nota')(e.target.value)} />
        </div>
      </form>
    </Modal>
  );
}
