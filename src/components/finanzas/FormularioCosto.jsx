import { useState } from 'react';
import { TIPOS, pesos } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import CampoDinero from '../ui/CampoDinero.jsx';
import Modal from '../ui/Modal.jsx';

// Los movimientos que trae la tienda no se editan aquí: solo se les anota el costo.
export default function FormularioCosto({ movimiento: m, error, guardando, onGuardar, onCerrar }) {
  const [costo, setCosto] = useState(m.costo);

  return (
    <Modal
      titulo={m.nota}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante='secundario' onClick={onCerrar}>Cancelar</Boton>
          <Boton type='submit' form='costo-tienda' disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar costo'}</Boton>
        </>
      }
    >
      <form id='costo-tienda' className='fin-formulario' onSubmit={(e) => { e.preventDefault(); onGuardar(costo); }}>
        {error && <p className='ui-mensaje-mal' role='alert'>{error}</p>}
        <p>Entraron <strong>{pesos(m.monto)}</strong>. Este movimiento llegó solo desde la tienda.</p>
        <CampoDinero etiqueta={TIPOS[m.tipo].costo} ayuda='Escribe 0 si no te costó nada. Vacío si no lo sabes.' data-foco valor={costo} onCambiar={setCosto} />
        {m.premios > 0 && costo == null && (
          <div className='fin-sugerencia'>
            <p>Repartiste {pesos(m.premios)} en premios, a precio de torneo. Si no sabes cuánto te costaron, usa ese valor: la ganancia saldrá un poco más baja que la real.</p>
            <Boton variante='secundario' onClick={() => setCosto(m.premios)}>Usar {pesos(m.premios)}</Boton>
          </div>
        )}
        {costo != null && <p>Ganancia: <strong>{pesos(m.monto - costo)}</strong></p>}
      </form>
    </Modal>
  );
}
