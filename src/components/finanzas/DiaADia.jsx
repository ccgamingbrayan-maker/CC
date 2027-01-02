import { useState } from 'react';
import { nombreMes, pesos } from '../../lib/finanzas.js';

// Cada día del mes: hacia arriba lo que entró y hacia abajo lo que salió, en la misma escala.
export default function DiaADia({ dias, mes }) {
  const [activo, setActivo] = useState(null);
  const mayor = Math.max(...dias.map((d) => Math.max(d.entro, d.salio)));
  const d = dias[activo];
  const alto = (n) => ({ height: n > 0 ? `max(3px, ${(n / mayor) * 100}%)` : 0 });

  if (mayor === 0) return <p className='fin-dias-vacio'>Cuando registres algo en {nombreMes(mes)}, aquí verás qué días entró y qué días salió plata.</p>;

  return (
    <figure className='fin-dias' onMouseLeave={() => setActivo(null)}>
      <figcaption>
        <span className='fin-clave fin-clave-entro'>Entró</span>
        <span className='fin-clave fin-clave-salio'>Salió</span>
        <output>{d ? `Día ${d.dia}: entró ${pesos(d.entro)}, salió ${pesos(d.salio)}` : 'Toca un día para ver cuánto'}</output>
      </figcaption>
      <div className='fin-dias-barras'>
        {dias.map((x, i) => {
          const Dia = x.entro || x.salio ? 'button' : 'span';
          const accion = Dia === 'button' && {
            type: 'button', onClick: () => setActivo(i), onFocus: () => setActivo(i), onMouseEnter: () => setActivo(i),
            'aria-label': `Día ${x.dia}: entró ${pesos(x.entro)}, salió ${pesos(x.salio)}`,
          };
          return (
            <Dia key={x.dia} className={i === activo ? 'activo' : undefined} {...accion}>
              <i><b className='fin-entro' style={alto(x.entro)} /></i>
              <i><b className='fin-salio' style={alto(x.salio)} /></i>
            </Dia>
          );
        })}
      </div>
      <div className='fin-dias-eje' aria-hidden='true'>
        {dias.map((x) => <span key={x.dia}>{(x.dia === 1 || x.dia % 5 === 0) && x.dia}</span>)}
      </div>
    </figure>
  );
}
