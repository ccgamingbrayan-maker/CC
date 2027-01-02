import { useState } from 'react';
import { Pencil, ReceiptText, Trash2 } from 'lucide-react';
import { TIPOS, fechaCorta, nombreMes, pesos, sentido } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import Etiqueta from '../ui/Etiqueta.jsx';
import Pregunta from '../ui/Pregunta.jsx';

const FILTROS = [['todos', 'Todos'], ['tienda', 'Tienda'], ['personal', 'Personal'], ['patrimonio', 'Ahorros']];

const SIGNOS = { 1: '+', '-1': '-', 0: '' }; // 0: pasa de un bolsillo a otro

export default function Movimientos({ lista: todos, mes, onBorrar, onEditar }) {
  const [filtro, setFiltro] = useState('todos');
  const [porBorrar, setPorBorrar] = useState(null);

  const lista = todos
    .filter((m) => m.fecha.startsWith(mes) && (filtro === 'todos' || TIPOS[m.tipo][filtro]))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));

  function responderBorrar(si) {
    if (si) onBorrar(porBorrar.id);
    setPorBorrar(null);
  }

  return (
    <>
      <div className='ui-filtros' role='group' aria-label='Filtrar movimientos'>
        {FILTROS.map(([id, texto]) => (
          <button key={id} type='button' aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{texto}</button>
        ))}
      </div>
      {lista.length === 0 ? (
        <div className='admin-vacio'>
          <ReceiptText size={40} aria-hidden='true' />
          <h2>Sin movimientos en {nombreMes(mes)}</h2>
        </div>
      ) : (
        <ul className='fin-panel fin-movimientos'>
          {lista.map((m) => (
            <li key={m.id}>
              <div>
                <strong>{m.categoria || TIPOS[m.tipo].texto}</strong>
                <span>{[fechaCorta(m.fecha), m.tipo === 'gastoTienda' && 'gasto de la tienda', m.nota].filter(Boolean).join(', ')}</span>
              </div>
              {TIPOS[m.tipo].costo && m.costo == null && <Etiqueta tono='aviso'>Falta costo</Etiqueta>}
              <strong className={sentido(m.tipo) > 0 ? 'cobros-bien' : undefined}>{SIGNOS[sentido(m.tipo)]}{pesos(m.monto)}</strong>
              <div className='fin-acciones'>
                <Boton variante='texto' icono aria-label={m.auto ? 'Anotar costo' : 'Editar movimiento'} onClick={() => onEditar(m)}><Pencil size={18} /></Boton>
                {!m.auto && <Boton variante='texto' icono aria-label='Borrar movimiento' onClick={() => setPorBorrar(m)}><Trash2 size={18} /></Boton>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {porBorrar && (
        <Pregunta
          titulo='¿Borrar este movimiento?'
          texto={`${porBorrar.categoria || TIPOS[porBorrar.tipo].texto} por ${pesos(porBorrar.monto)}. No se puede deshacer.`}
          boton='Borrar'
          peligro
          onResponder={responderBorrar}
        />
      )}
    </>
  );
}
