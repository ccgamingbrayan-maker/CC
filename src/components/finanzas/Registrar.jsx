import { useState } from 'react';
import { CATEGORIAS, CATEGORIAS_TIENDA, TIPOS, armarMovimiento, dolares, dolaresQueCubre, hoy, nuevoId, pesos } from '../../lib/finanzas.js';
import Boton from '../ui/Boton.jsx';
import Campo from '../ui/Campo.jsx';
import CampoDinero from '../ui/CampoDinero.jsx';
import Categorias from './Categorias.jsx';

const ENTRADAS = { Venta: 'venta', Torneo: 'torneo', Socio: 'socio', Tienda: 'otroIngreso', Personal: 'ingresoPersonal', Intereses: 'intereses', Colección: 'coleccion' };
const SALIDAS_TIENDA = { Mercancía: 'inventario', Socio: 'pagoSocio' }; // lo demás es un gasto de la tienda
const PASES = { Sueldo: 'sueldo', Ahorrar: 'ahorrar', 'Sacar ahorros': 'retiro' };
const MODOS = {
  gaste: { texto: 'Gasté', pregunta: 'En qué lo gastaste', falta: 'Elige en qué lo gastaste.', monto: 'Cuánto gastaste' },
  entro: { texto: 'Entró', pregunta: 'De dónde entró', falta: 'Elige de dónde entró.', monto: 'Cuánto entró' },
  pase: { texto: 'Pasé', pregunta: 'Qué hiciste con la plata', falta: 'Elige qué hiciste con la plata.', monto: 'Cuánto pasaste' },
};
const EXPLICA = {
  inventario: 'No baja la ganancia ahora: su costo se resta cuando la vendes.',
  pagoSocio: 'Le pagaste a tu socio. Baja lo que le debes y no cuenta como gasto.',
  sueldo: 'Sale de la tienda y entra a tu dinero personal.',
  ahorrar: 'Sale de la tienda y entra a tus ahorros.',
  retiro: 'Sale de tus ahorros y entra a la tienda.',
  venta: 'Solo lo que vendiste por fuera. Los pedidos de la página y los pagos de clientes entran solos.',
  torneo: 'Solo si no lo cobraste desde Torneos. Lo cobrado allá entra solo.',
  otroIngreso: 'Otro ingreso de la tienda.',
  ingresoPersonal: 'Entra a tu dinero personal.',
  intereses: 'Lo que te pagaron tus ahorros.',
  coleccion: 'Vendiste algo de tu colección. Entra a tus ahorros.',
};

const nuevo = (modo, de) => ({ modo, de, opcion: '', monto: null, costo: null, usd: '', nota: '', fecha: hoy() });

function opcionesDe({ modo, de }) {
  if (modo === 'entro') return Object.keys(ENTRADAS);
  if (modo === 'pase') return Object.keys(PASES);
  return de === 'tienda' ? [...Object.keys(SALIDAS_TIENDA), ...CATEGORIAS_TIENDA] : CATEGORIAS;
}

function tipoDe({ modo, de, opcion }) {
  if (!opcion) return null;
  if (modo === 'entro') return ENTRADAS[opcion];
  if (modo === 'pase') return PASES[opcion];
  return de === 'tienda' ? SALIDAS_TIENDA[opcion] ?? 'gastoTienda' : 'gastoPersonal';
}

// Todo se registra aquí, sin abrir ninguna ventana.
// onGuardar y onDeshacer responden true si el cambio quedó guardado.
export default function Registrar({ tasa, guardando, onGuardar, onDeshacer }) {
  const [f, setF] = useState(() => nuevo('gaste', 'personal'));
  const [falta, setFalta] = useState('');
  const [ultimo, setUltimo] = useState(null);
  const modo = MODOS[f.modo];
  const tipo = tipoDe(f);

  function poner(cambios) {
    setF({ ...f, ...cambios });
    setFalta('');
  }

  async function enviar(e) {
    e.preventDefault();
    if (guardando) return;
    if (!f.monto) return setFalta('Escribe cuánto fue.');
    if (!tipo) return setFalta(modo.falta);
    if (f.fecha > hoy()) return setFalta('Esa fecha todavía no llega.');
    const m = armarMovimiento({ ...f, id: nuevoId(), tipo, categoria: f.opcion, fecha: f.fecha || hoy() }, tasa);
    if (await onGuardar(m)) {
      setUltimo({ id: m.id, texto: `${f.opcion}, ${pesos(m.monto)}` });
      setF(nuevo(f.modo, f.de));
    }
  }

  async function deshacer() {
    if (await onDeshacer(ultimo.id)) setUltimo(null);
  }

  return (
    <form className='fin-panel fin-registrar' noValidate onSubmit={enviar}>
      <h2>Registrar</h2>
      <div className='ui-segmento fin-partes' role='group' aria-label='Qué pasó con la plata'>
        {Object.entries(MODOS).map(([id, x]) => (
          <button key={id} type='button' aria-pressed={f.modo === id} onClick={() => f.modo !== id && poner({ modo: id, opcion: '' })}>{x.texto}</button>
        ))}
      </div>
      <CampoDinero className='fin-monto' etiqueta={modo.monto} valor={f.monto} onCambiar={(monto) => poner({ monto })} />
      {f.modo === 'gaste' && (
        <div className='fin-de' role='radiogroup' aria-label='De quién es el gasto'>
          {[['personal', 'Gasto mío'], ['tienda', 'Gasto de la tienda']].map(([id, texto]) => (
            <label key={id}><input type='radio' name='de-quien' checked={f.de === id} onChange={() => poner({ de: id, opcion: '' })} /> {texto}</label>
          ))}
        </div>
      )}
      <Categorias etiqueta={modo.pregunta} opciones={opcionesDe(f)} activa={f.opcion} onElegir={(opcion) => poner({ opcion })} />
      {EXPLICA[tipo] && <p className='fin-nota'>{EXPLICA[tipo]}</p>}
      {TIPOS[tipo]?.costo && (
        <CampoDinero etiqueta={TIPOS[tipo].costo} ayuda='Vacío si no lo sabes: quedará pendiente.' valor={f.costo} onCambiar={(costo) => poner({ costo })} />
      )}
      {TIPOS[tipo]?.socio && (
        <Campo etiqueta='Dólares que cubre' type='number' min='0' step='0.01' ayuda={`Vacío: ${dolares(dolaresQueCubre(f.monto, tasa))}, con el dólar a ${pesos(tasa)}.`} value={f.usd} onChange={(e) => poner({ usd: e.target.value })} />
      )}
      <div className='fin-nota-fecha'>
        <Campo etiqueta='Nota (opcional)' maxLength={120} value={f.nota} onChange={(e) => poner({ nota: e.target.value })} />
        <Campo etiqueta='Fecha' type='date' value={f.fecha} onChange={(e) => poner({ fecha: e.target.value })} />
      </div>
      {falta && <p className='ui-mensaje-mal' role='alert'>{falta}</p>}
      <Boton type='submit' ancho disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Boton>
      <div className='fin-guardado' role='status'>
        {ultimo && <><span>Guardado: {ultimo.texto}</span> <Boton variante='texto' disabled={guardando} onClick={deshacer}>Deshacer</Boton></>}
      </div>
    </form>
  );
}
