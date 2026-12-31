import { useEffect, useState, useCallback } from 'react';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { imagenLiviana } from '../lib/portada.js';
import Cargando from '../components/Cargando.jsx';
import Boton from '../components/ui/Boton.jsx';
import Etiqueta from '../components/ui/Etiqueta.jsx';
import Modal from '../components/ui/Modal.jsx';
import VentanaGuia from '../components/VentanaGuia.jsx';
import { enlaceRastreo } from '../lib/envios.js';
import '../estilos/admin.css';

const ESTADOS = {
  pendiente: 'Pendiente de pago',
  pagado: 'Pagado',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
const TONOS = { pendiente: 'aviso', pagado: 'info', enviado: 'info', entregado: 'ok', cancelado: 'mal' };
const ACCIONES = {
  pendiente: [['pagado', 'Marcar pagado'], ['cancelado', 'Cancelar y devolver stock']],
  pagado: [['enviado', 'Marcar enviado'], ['entregado', 'Marcar entregado'], ['cancelado', 'Cancelar y devolver stock']],
  enviado: [['entregado', 'Marcar entregado']],
};
const FILTROS = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado', 'todos'];

const pesos = (n) => `$${Number(n || 0).toLocaleString('es-CO')}`;
const cop = (n) => `${pesos(n)} COP`;

function urlWhatsApp({ telefono, nombre_cliente: nombre, id, transportadora, guia }) {
  const digitos = String(telefono || '').replace(/\D/g, '');
  if (!digitos) return null;
  const numero = digitos.length === 10 ? `57${digitos}` : digitos;
  const enlace = enlaceRastreo(transportadora, guia);
  const texto = guia
    ? `¡Hola ${nombre || ''}! Tu pedido #${id} de CCGamingStore va en camino por ${transportadora}. Tu número de guía es ${guia}.${enlace ? ` Rastréalo aquí: ${enlace}` : ''}`
    : `¡Hola ${nombre || ''}! Te escribimos de CCGamingStore por tu pedido #${id}.`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export default function PedidosAdmin() {
  const [pedidos, setPedidos] = useState(null);
  const [filtro, setFiltro] = useState('pendiente');
  const [ocupado, setOcupado] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [porCancelar, setPorCancelar] = useState(null);
  const [conGuia, setConGuia] = useState(null);

  const cargar = useCallback(async () => {
    const { data, error: errorCarga } = await supabase
      .from('pedidos')
      .select('*')
      .order('creado_en', { ascending: false });
    if (errorCarga) {
      setError('No se pudieron cargar los pedidos: ' + errorCarga.message);
      setPedidos([]);
      return;
    }
    setPedidos(data ?? []);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cambiar(pedido, estado) {
    setPorCancelar(null);
    setConGuia(null);
    setOcupado(pedido.id);
    setError('');
    setMensaje('');
    const { error: errorRpc } = await supabase.rpc('admin_cambiar_estado_pedido', {
      p_pedido_id: pedido.id,
      p_estado: estado,
    });
    setOcupado(null);
    if (errorRpc) {
      setError(errorRpc.message);
      return;
    }
    setMensaje(`Pedido #${pedido.id}: ${ESTADOS[estado]}`);
    await cargar();
  }

  async function guardarGuia(transportadora, guia) {
    setError('');
    setMensaje('');
    const { error: errorRpc } = await supabase.rpc('admin_guardar_guia', {
      p_pedido_id: conGuia.id,
      p_transportadora: transportadora,
      p_guia: guia,
    });
    if (errorRpc) return errorRpc.message;
    setMensaje(`Pedido #${conGuia.id}: guía guardada`);
    setConGuia(null);
    await cargar();
    return null;
  }

  function elegir(pedido, estado) {
    if (estado === 'cancelado') setPorCancelar(pedido);
    else if (estado === 'enviado' && pedido.metodo_entrega === 'envio') setConGuia(pedido);
    else cambiar(pedido, estado);
  }

  if (pedidos === null) return <Cargando texto='Cargando pedidos…' />;

  const conteo = (e) => pedidos.filter((p) => p.estado === e).length;
  const visibles = filtro === 'todos' ? pedidos : pedidos.filter((p) => p.estado === filtro);
  const porCobrar = pedidos.filter((p) => p.estado === 'pendiente').reduce((s, p) => s + Number(p.total || 0), 0);
  const cobrado = pedidos
    .filter((p) => ['pagado', 'enviado', 'entregado'].includes(p.estado))
    .reduce((s, p) => s + Number(p.total || 0), 0);

  return (
    <section className='admin'>
      <header className='admin-cabeza'>
        <h1>Pedidos</h1>
        <dl className='admin-cifras'>
          <div><dt>Por cobrar</dt><dd>{cop(porCobrar)}</dd></div>
          <div><dt>Cobrado</dt><dd>{cop(cobrado)}</dd></div>
        </dl>
      </header>

      <div className='ui-filtros' role='group' aria-label='Filtrar pedidos'>
        {FILTROS.map((f) => (
          <button key={f} type='button' aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
            {f === 'todos' ? `Todos (${pedidos.length})` : `${ESTADOS[f]} (${conteo(f)})`}
          </button>
        ))}
      </div>

      {mensaje && <p className='ui-mensaje-ok admin-aviso' role='status'>{mensaje}</p>}
      {error && <p className='ui-mensaje-mal admin-aviso' role='alert'>{error}</p>}

      {visibles.length === 0 ? (
        <div className='admin-vacio'>
          <ShoppingBag size={40} aria-hidden='true' />
          <h2>No hay pedidos en esta lista</h2>
        </div>
      ) : (
        visibles.map((p) => {
          const dir = p.direccion || {};
          const wa = urlWhatsApp(p);
          return (
            <article key={p.id} className='pedido'>
              <header>
                <h2>Pedido #{p.id}</h2>
                <Etiqueta tono={TONOS[p.estado]}>{ESTADOS[p.estado] || p.estado}</Etiqueta>
                <time dateTime={p.creado_en}>
                  {new Date(p.creado_en).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </header>

              <ul className='pedido-productos'>
                {(p.items || []).map((it, idx) => (
                  <li key={idx}>
                    {it.imagen && <img src={imagenLiviana(it.imagen)} alt='' loading='lazy' />}
                    <span>{it.cantidad} × {it.nombre}</span>
                    <strong>{pesos(Number(it.precio) * Number(it.cantidad))}</strong>
                  </li>
                ))}
                {p.cupon && <li><span>Cupón {p.cupon}</span><strong>−{pesos(p.descuento)}</strong></li>}
                {p.metodo_entrega === 'envio' && <li><span>Envío y empaque</span><strong>{Number(p.costo_envio) > 0 ? pesos(p.costo_envio) : 'Por confirmar'}</strong></li>}
                <li className='pedido-total'><span>Total</span><strong>{cop(p.total)}</strong></li>
              </ul>

              <dl className='pedido-datos'>
                <div>
                  <dt>Cliente</dt>
                  <dd>{p.nombre_cliente || 'Sin nombre'}</dd>
                  <dd>{p.telefono || 'Sin teléfono'}</dd>
                </div>
                <div>
                  <dt>Entrega</dt>
                  {p.metodo_entrega === 'envio'
                    ? <dd>Envío a {[dir.direccion, dir.ciudad].filter(Boolean).join(', ') || 'dirección sin escribir'}</dd>
                    : <dd>Recoge en tienda (Cali)</dd>}
                </div>
                {p.guia && <div><dt>Guía de {p.transportadora}</dt><dd>{p.guia}</dd></div>}
                {p.notas && <div><dt>Notas</dt><dd>{p.notas}</dd></div>}
              </dl>

              <footer>
                {(ACCIONES[p.estado] || []).map(([estado, texto], i) => (
                  <Boton
                    key={estado}
                    variante={estado === 'cancelado' ? 'peligro' : i === 0 ? 'principal' : 'secundario'}
                    disabled={ocupado === p.id}
                    onClick={() => elegir(p, estado)}
                  >
                    {texto}
                  </Boton>
                ))}
                {p.metodo_entrega === 'envio' && ['enviado', 'entregado'].includes(p.estado) && (
                  <Boton variante='secundario' disabled={ocupado === p.id} onClick={() => setConGuia(p)}>
                    {p.guia ? 'Cambiar guía' : 'Agregar guía'}
                  </Boton>
                )}
                {wa && (
                  <Boton como='a' variante='secundario' className='pedido-whatsapp' href={wa} target='_blank' rel='noreferrer'>
                    <MessageCircle size={18} aria-hidden='true' /> WhatsApp
                  </Boton>
                )}
              </footer>
            </article>
          );
        })
      )}

      {conGuia && (
        <VentanaGuia
          pedido={conGuia}
          onGuardar={guardarGuia}
          onSinGuia={() => cambiar(conGuia, 'enviado')}
          onCerrar={() => setConGuia(null)}
        />
      )}

      {porCancelar && (
        <Modal
          titulo={`Cancelar el pedido #${porCancelar.id}`}
          onCerrar={() => setPorCancelar(null)}
          pie={
            <>
              <Boton variante='secundario' onClick={() => setPorCancelar(null)}>No cancelar</Boton>
              <Boton variante='peligro' onClick={() => cambiar(porCancelar, 'cancelado')}>Cancelar pedido</Boton>
            </>
          }
        >
          <p>El pedido de {porCancelar.nombre_cliente || 'este cliente'} queda cancelado y los productos vuelven a la tienda.</p>
        </Modal>
      )}
    </section>
  );
}
