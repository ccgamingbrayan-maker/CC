import { useEffect, useState, useCallback } from 'react';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import Cargando from '../components/Cargando.jsx';

const ESTADOS = {
  pendiente: 'Pendiente de pago',
  pagado: 'Pagado',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
const COLORES = {
  pendiente: 'var(--aviso)',
  pagado: 'var(--ok)',
  enviado: 'var(--info)',
  entregado: 'var(--enlace)',
  cancelado: 'var(--mal)',
};
const ACCIONES = {
  pendiente: [['pagado', 'Marcar pagado'], ['cancelado', 'Cancelar y devolver stock']],
  pagado: [['enviado', 'Marcar enviado'], ['entregado', 'Marcar entregado'], ['cancelado', 'Cancelar y devolver stock']],
  enviado: [['entregado', 'Marcar entregado']],
};
const FILTROS = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado', 'todos'];
const SUAVE = 'var(--texto-suave)';
const BORDE = '1px solid var(--borde)';

const cop = (n) => `$${Number(n || 0).toLocaleString('es-CO')} COP`;

function urlWhatsApp(tel, nombre, id) {
  const digitos = String(tel || '').replace(/\D/g, '');
  if (!digitos) return null;
  const numero = digitos.length === 10 ? `57${digitos}` : digitos;
  const texto = `¡Hola ${nombre || ''}! Te escribimos de Capsule Corp Gaming por tu pedido #${id}.`;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

export default function PedidosAdmin() {
  const [pedidos, setPedidos] = useState(null);
  const [filtro, setFiltro] = useState('pendiente');
  const [ocupado, setOcupado] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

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
    if (estado === 'cancelado' && !window.confirm(`¿Cancelar el pedido #${pedido.id}? El stock vuelve a la tienda.`)) {
      return;
    }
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

  if (pedidos === null) return <Cargando texto='Cargando pedidos…' />;

  const conteo = (e) => pedidos.filter((p) => p.estado === e).length;
  const visibles = filtro === 'todos' ? pedidos : pedidos.filter((p) => p.estado === filtro);
  const porCobrar = pedidos.filter((p) => p.estado === 'pendiente').reduce((s, p) => s + Number(p.total || 0), 0);
  const cobrado = pedidos
    .filter((p) => ['pagado', 'enviado', 'entregado'].includes(p.estado))
    .reduce((s, p) => s + Number(p.total || 0), 0);

  return (
    <section className='juegos'>
      <div className='contenedor' style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px' }}>
        <h1>Pedidos</h1>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '16px' }}>
          <div style={{ border: BORDE, borderRadius: '12px', padding: '14px' }}>
            <span style={{ color: SUAVE, fontSize: '12px' }}>Por cobrar (pendientes)</span>
            <strong style={{ display: 'block', fontSize: '18px', color: 'var(--aviso)' }}>{cop(porCobrar)}</strong>
          </div>
          <div style={{ border: BORDE, borderRadius: '12px', padding: '14px' }}>
            <span style={{ color: SUAVE, fontSize: '12px' }}>Cobrado (pagado, enviado, entregado)</span>
            <strong style={{ display: 'block', fontSize: '18px', color: 'var(--ok)' }}>{cop(cobrado)}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
          {FILTROS.map((f) => (
            <button
              key={f}
              type='button'
              onClick={() => setFiltro(f)}
              style={{
                padding: '8px 14px',
                borderRadius: '999px',
                border: filtro === f ? '2px solid var(--acento)' : BORDE,
                background: filtro === f ? 'var(--acento-fondo)' : 'transparent',
                color: 'var(--texto)',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              {f === 'todos' ? `Todos (${pedidos.length})` : `${ESTADOS[f]} (${conteo(f)})`}
            </button>
          ))}
        </div>

        {mensaje && <p style={{ color: 'var(--ok)', fontSize: '14px' }}>{mensaje}</p>}
        {error && <p style={{ color: 'var(--mal)', fontSize: '14px' }}>{error}</p>}

        {visibles.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: SUAVE }}>
            <ShoppingBag size={36} style={{ opacity: 0.5 }} />
            <p>No hay pedidos en esta lista.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {visibles.map((p) => {
              const dir = p.direccion || {};
              const wa = urlWhatsApp(p.telefono, p.nombre_cliente, p.id);
              const acciones = ACCIONES[p.estado] || [];
              return (
                <div key={p.id} style={{ border: BORDE, borderRadius: '14px', padding: '16px', background: 'var(--fondo-panel)' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
                    <div>
                      <strong style={{ fontSize: '16px' }}>Pedido #{p.id}</strong>
                      <div style={{ color: SUAVE, fontSize: '12.5px' }}>
                        {new Date(p.creado_en).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
                      </div>
                    </div>
                    <span style={{ color: COLORES[p.estado] || SUAVE, fontWeight: 700, fontSize: '13px' }}>
                      {ESTADOS[p.estado] || p.estado}
                    </span>
                  </div>

                  <div style={{ fontSize: '13.5px', lineHeight: 1.6, marginBottom: '10px' }}>
                    <div><strong>{p.nombre_cliente || 'Sin nombre'}</strong> · {p.telefono || 'Sin teléfono'}</div>
                    <div style={{ color: SUAVE }}>
                      {p.metodo_entrega === 'envio'
                        ? `Envío: ${dir.direccion || ''}, ${dir.ciudad || ''}`
                        : 'Recoge en tienda (Cali)'}
                    </div>
                    {p.notas && <div style={{ color: SUAVE }}>Notas: {p.notas}</div>}
                  </div>

                  <ul style={{ margin: '0 0 10px 18px', padding: 0, fontSize: '13.5px' }}>
                    {(p.items || []).map((it, idx) => (
                      <li key={idx}>
                        {it.cantidad} × {it.nombre} ({cop(Number(it.precio) * Number(it.cantidad))})
                      </li>
                    ))}
                  </ul>

                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <strong style={{ fontSize: '16px', color: 'var(--enlace)' }}>Total: {cop(p.total)}</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {wa && (
                        <a href={wa} target='_blank' rel='noreferrer' style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', borderRadius: '8px', background: 'var(--ok-solido)', color: 'var(--sobre-solido)', fontWeight: 700, fontSize: '13px', textDecoration: 'none' }}>
                          <MessageCircle size={15} /> WhatsApp
                        </a>
                      )}
                      {acciones.map(([estado, texto]) => (
                        <button
                          key={estado}
                          type='button'
                          disabled={ocupado === p.id}
                          onClick={() => cambiar(p, estado)}
                          style={{
                            padding: '8px 12px',
                            borderRadius: '8px',
                            border: estado === 'cancelado' ? '1px solid var(--mal-borde)' : BORDE,
                            background: 'transparent',
                            color: estado === 'cancelado' ? 'var(--mal)' : 'var(--texto)',
                            cursor: ocupado === p.id ? 'not-allowed' : 'pointer',
                            fontSize: '13px',
                            fontWeight: 600,
                          }}
                        >
                          {texto}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
