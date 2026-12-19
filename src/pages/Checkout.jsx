import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  CheckCircle2,
  ArrowLeft,
  Truck,
  Store,
  MessageCircle,
  ShieldCheck,
  CreditCard,
  AlertCircle,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import { useCart } from '../lib/CartContext.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import Cargando from '../components/Cargando.jsx';

const WHATSAPP_TIENDA = '573236796356';
const LLAVE_BREB = '1192799729';
const TITULAR_BREB = 'Brayan Arenas';
const SEDE = 'Cra 76b # 2c 65, Cali';
const NL = String.fromCharCode(10);

const cop = (n) => `$${Number(n || 0).toLocaleString('es-CO')} COP`;
const SUAVE = 'var(--texto-suave, #a1a1aa)';
const BORDE = '1px solid var(--borde, rgba(255, 255, 255, 0.08))';
const TARJETA = {
  background: 'var(--fondo-tarjeta, rgba(255, 255, 255, 0.03))',
  border: BORDE,
  borderRadius: '16px',
  padding: '24px',
};
const CAMPO = {
  padding: '10px 14px',
  borderRadius: '8px',
  border: '1px solid var(--borde, rgba(255, 255, 255, 0.15))',
  background: 'var(--fondo, #18181b)',
  color: 'var(--texto, #fff)',
};
const ETIQUETA = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13.5px', fontWeight: 600 };
const opcionEntrega = (activa) => ({
  padding: '14px 10px',
  borderRadius: '10px',
  border: activa ? '2px solid var(--acento, #a855f7)' : '1px solid var(--borde, rgba(255, 255, 255, 0.1))',
  background: activa ? 'rgba(168, 85, 247, 0.12)' : 'transparent',
  color: 'var(--texto, #fff)',
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '6px',
  fontSize: '13px',
  fontWeight: 600,
});
const BOTON = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '10px',
  textDecoration: 'none',
  borderRadius: '10px',
};

function PedidoCreado({ pedido }) {
  const [copiado, setCopiado] = useState(false);
  const enEnvio = pedido.metodo_entrega === 'envio';
  const dir = pedido.direccion || {};
  const entrega = enEnvio
    ? `Envío a ${dir.ciudad || ''} (${dir.direccion || ''})`
    : `Recoger en tienda (${SEDE})`;
  const productos = (pedido.items || []).map(
    (i) => `• ${i.cantidad}x ${i.nombre} (${cop(Number(i.precio) * Number(i.cantidad))})`
  );
  const mensaje = [
    `¡Hola Capsule Corp Gaming! Hice el pedido #${pedido.id} en la web por ${cop(pedido.total)}.`,
    `Nombre: ${pedido.nombre_cliente || ''}`,
    `Entrega: ${entrega}`,
    'Productos:',
    ...productos,
    `Voy a pagar por Bre-B a la llave ${LLAVE_BREB} y les envío el comprobante por aquí. ¡Gracias!`,
  ].join(NL);

  async function copiarLlave() {
    try {
      await navigator.clipboard.writeText(LLAVE_BREB);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <section className='juegos'>
      <div className='contenedor' style={{ maxWidth: '680px', margin: '40px auto', textAlign: 'center', padding: '30px 20px' }}>
        <div
          style={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            background: 'rgba(34, 197, 94, 0.15)',
            color: '#22c55e',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px auto',
            border: '1px solid rgba(34, 197, 94, 0.3)',
          }}
        >
          <CheckCircle2 size={40} />
        </div>

        <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 10px 0' }}>¡Pedido #{pedido.id} creado!</h1>
        <p style={{ color: SUAVE, fontSize: '15px', lineHeight: 1.6, margin: '0 0 24px 0' }}>
          Tus productos quedaron reservados. Para confirmar el pedido, paga por Bre-B y envíanos el comprobante por WhatsApp.
        </p>

        <div style={{ ...TARJETA, textAlign: 'left', padding: '20px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ color: SUAVE }}>Total a pagar:</span>
            <strong style={{ fontSize: '17px', color: 'var(--acento, #a855f7)' }}>{cop(pedido.total)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ color: SUAVE }}>Entrega:</span>
            <span>{enEnvio ? `Envío a ${dir.ciudad || ''}` : 'Recoger en tienda (Cali)'}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: SUAVE }}>Estado:</span>
            <span style={{ color: '#fbbf24', fontWeight: 700 }}>Pendiente de pago</span>
          </div>
        </div>

        <div style={{ ...TARJETA, textAlign: 'left', padding: '20px', marginBottom: '24px', border: '1px solid rgba(168, 85, 247, 0.35)' }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CreditCard size={18} /> Paga por Bre-B
          </h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <span style={{ color: SUAVE }}>Llave Bre-B:</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <strong style={{ fontSize: '17px', letterSpacing: '0.5px' }}>{LLAVE_BREB}</strong>
              <button
                type='button'
                onClick={copiarLlave}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--borde, rgba(255, 255, 255, 0.2))',
                  background: 'transparent',
                  color: 'var(--texto, #fff)',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                {copiado ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiado ? 'Copiada' : 'Copiar'}</span>
              </button>
            </span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
            <span style={{ color: SUAVE }}>Titular:</span>
            <strong>{TITULAR_BREB}</strong>
          </div>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: SUAVE }}>
            Abre la app de tu banco o billetera, elige Pagar o Enviar con llave (Bre-B), escribe la llave {LLAVE_BREB}, verifica que el nombre del destinatario coincida con el titular y envía el valor exacto del pedido ({cop(pedido.total)}). Luego manda el comprobante por WhatsApp.
          </p>
          {!enEnvio && (
            <p style={{ margin: '10px 0 0 0', fontSize: '13px', color: SUAVE }}>
              También puedes pagar en efectivo al recoger en {SEDE}.
            </p>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <a
            href={`https://wa.me/${WHATSAPP_TIENDA}?text=${encodeURIComponent(mensaje)}`}
            target='_blank'
            rel='noreferrer'
            className='auth-boton'
            style={{ ...BOTON, background: '#25D366', color: '#000', fontWeight: 800, fontSize: '15px', padding: '14px 24px' }}
          >
            <MessageCircle size={20} />
            <span>Enviar comprobante por WhatsApp</span>
          </a>
          <Link
            to='/perfil?tab=pedidos'
            className='auth-boton'
            style={{
              ...BOTON,
              gap: '8px',
              background: 'transparent',
              border: '1px solid var(--borde, rgba(255, 255, 255, 0.2))',
              padding: '12px 20px',
              color: 'var(--texto, #fff)',
            }}
          >
            <ShoppingBag size={18} />
            <span>Ver en Mis Pedidos</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function Checkout() {
  const { items, total, subtotal, vaciar, cargando: cargandoCarrito } = useCart();
  const { user, cargando: cargandoAuth } = useAuth();
  const navigate = useNavigate();

  const [metodoEntrega, setMetodoEntrega] = useState('tienda');
  const [nombre, setNombre] = useState(() => user?.user_metadata?.nombre || '');
  const [telefono, setTelefono] = useState(() => user?.user_metadata?.telefono || '');
  const [ciudad, setCiudad] = useState('Cali');
  const [direccion, setDireccion] = useState('');
  const [notas, setNotas] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [pedido, setPedido] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!cargandoAuth && !user) {
      navigate('/login', { state: { modo: 'login', redirect: '/checkout' }, replace: true });
    }
  }, [cargandoAuth, user, navigate]);

  if (cargandoAuth || cargandoCarrito) {
    return <Cargando texto='Preparando tu orden…' />;
  }

  if (pedido) return <PedidoCreado pedido={pedido} />;

  if (items.length === 0) {
    return (
      <section className='juegos'>
        <div className='contenedor' style={{ maxWidth: '560px', margin: '60px auto', textAlign: 'center' }}>
          <ShoppingBag size={48} style={{ opacity: 0.4, marginBottom: '16px' }} />
          <h2>Tu carrito está vacío</h2>
          <p style={{ color: SUAVE, marginBottom: '24px' }}>No tienes productos seleccionados para finalizar la compra.</p>
          <Link to='/' className='auth-boton' style={{ textDecoration: 'none', display: 'inline-block', padding: '10px 20px' }}>
            Explorar catálogo
          </Link>
        </div>
      </section>
    );
  }

  async function handleCrearPedido(e) {
    e.preventDefault();
    setError('');

    if (!nombre.trim()) {
      setError('Por favor ingresa tu nombre completo.');
      return;
    }
    if (!telefono.trim()) {
      setError('Por favor ingresa un número de teléfono o WhatsApp para contactarte.');
      return;
    }
    if (metodoEntrega === 'envio' && (!ciudad.trim() || !direccion.trim())) {
      setError('Por favor completa la ciudad y dirección de envío.');
      return;
    }

    setProcesando(true);
    const esEnvio = metodoEntrega === 'envio';
    const { data, error: errorRpc } = await supabase.rpc('crear_pedido', {
      p_nombre: nombre,
      p_telefono: telefono,
      p_metodo_entrega: metodoEntrega,
      p_ciudad: esEnvio ? ciudad : '',
      p_direccion: esEnvio ? direccion : '',
      p_notas: notas,
    });
    setProcesando(false);

    if (errorRpc || !data) {
      console.error('Error al crear el pedido:', errorRpc);
      setError(errorRpc?.message || 'No pudimos crear tu pedido. Intenta nuevamente o contáctanos por WhatsApp.');
      return;
    }

    await vaciar();
    setPedido(data);
  }

  return (
    <section className='juegos'>
      <div className='contenedor' style={{ maxWidth: '1000px', margin: '24px auto', padding: '0 16px' }}>
        <div style={{ marginBottom: '20px' }}>
          <Link
            to='/carrito'
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: SUAVE, textDecoration: 'none', fontSize: '14px', fontWeight: 600 }}
          >
            <ArrowLeft size={16} /> Volver al Carrito
          </Link>
          <h1 style={{ fontSize: '26px', fontWeight: 800, marginTop: '10px' }}>Finalizar Compra</h1>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'start' }}>
          <form onSubmit={handleCrearPedido} style={TARJETA}>
            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Truck size={18} /> Método de Entrega
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
              <button type='button' onClick={() => setMetodoEntrega('tienda')} style={opcionEntrega(metodoEntrega === 'tienda')}>
                <Store size={20} />
                <span>Recoger en Tienda</span>
                <small style={{ color: '#4ade80', fontSize: '11px' }}>Gratis (Cali)</small>
              </button>
              <button type='button' onClick={() => setMetodoEntrega('envio')} style={opcionEntrega(metodoEntrega === 'envio')}>
                <Truck size={20} />
                <span>Envío Nacional</span>
                <small style={{ color: SUAVE, fontSize: '11px' }}>Por coordinar</small>
              </button>
            </div>

            {metodoEntrega === 'tienda' && (
              <div style={{ background: 'rgba(168, 85, 247, 0.08)', border: '1px solid rgba(168, 85, 247, 0.2)', borderRadius: '10px', padding: '12px 16px', marginBottom: '20px', fontSize: '13px', lineHeight: 1.5 }}>
                📍 <strong>Sede Capsule Corp Gaming:</strong> {SEDE}, Colombia. Puedes recoger tus cartas en el horario del local o durante los torneos semanales.
              </div>
            )}

            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '20px 0 16px 0' }}>Datos del Destinatario</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <label style={ETIQUETA}>
                Nombre Completo *
                <input type='text' required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder='Ej: Brayan Pérez' style={CAMPO} />
              </label>

              <label style={ETIQUETA}>
                Teléfono / WhatsApp *
                <input type='tel' required maxLength={20} value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder='Ej: 312 345 6789' style={CAMPO} />
              </label>

              {metodoEntrega === 'envio' && (
                <>
                  <label style={ETIQUETA}>
                    Ciudad de Destino *
                    <input type='text' required maxLength={80} value={ciudad} onChange={(e) => setCiudad(e.target.value)} placeholder='Ej: Bogotá, Medellín, Barranquilla...' style={CAMPO} />
                  </label>
                  <label style={ETIQUETA}>
                    Dirección de Entrega *
                    <input type='text' required maxLength={200} value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder='Calle, Carrera, Barrio o Apartamento' style={CAMPO} />
                  </label>
                </>
              )}

              <label style={ETIQUETA}>
                Instrucciones o Notas Especiales
                <textarea rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder='Detalles sobre empaque, hora de recogida o cualquier comentario...' style={{ ...CAMPO, resize: 'vertical' }} />
              </label>
            </div>

            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '24px 0 14px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CreditCard size={18} /> Modalidad de Pago
            </h3>

            <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: BORDE, borderRadius: '10px', padding: '14px', fontSize: '13px', lineHeight: 1.5 }}>
              💳 <strong>Transferencia Bre-B</strong> desde cualquier banco o billetera, o <strong>efectivo al recoger</strong> en la tienda. Al confirmar el pedido te mostraremos la llave y el titular, y reservamos tus cartas mientras envías el comprobante.
            </div>

            {error && (
              <div style={{ marginTop: '16px', padding: '10px 14px', borderRadius: '8px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <button
              type='submit'
              disabled={procesando}
              className='auth-boton'
              style={{
                width: '100%',
                marginTop: '24px',
                padding: '14px',
                fontSize: '15.5px',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: procesando ? 'not-allowed' : 'pointer',
                opacity: procesando ? 0.7 : 1,
              }}
            >
              {procesando ? (
                <>
                  <Loader2 size={18} className='spin' />
                  <span>Procesando Pedido…</span>
                </>
              ) : (
                <>
                  <ShieldCheck size={18} />
                  <span>Confirmar y Realizar Pedido ({cop(subtotal)})</span>
                </>
              )}
            </button>
          </form>

          <aside style={{ ...TARJETA, padding: '20px' }}>
            <h3 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 16px 0' }}>Resumen ({total} productos)</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '360px', overflowY: 'auto', paddingRight: '4px', marginBottom: '16px' }}>
              {items.map((i) => (
                <div key={`${i.tipo}-${i.item_id}`} style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)', paddingBottom: '10px' }}>
                  {i.imagen ? (
                    <img src={i.imagen} alt={i.nombre} style={{ width: '42px', height: '58px', objectFit: 'cover', borderRadius: '6px' }} />
                  ) : (
                    <div style={{ width: '42px', height: '58px', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '6px' }} />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: '0 0 4px 0', fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={i.nombre}>
                      {i.nombre}
                    </p>
                    <span style={{ fontSize: '12px', color: SUAVE }}>
                      {i.cantidad} × {cop(i.precio)}
                    </span>
                  </div>
                  <strong style={{ fontSize: '13px' }}>{cop(Number(i.precio) * i.cantidad)}</strong>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid var(--borde, rgba(255, 255, 255, 0.1))', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', color: SUAVE }}>
                <span>Subtotal</span>
                <span>{cop(subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13.5px', color: SUAVE }}>
                <span>Entrega</span>
                <span style={{ color: metodoEntrega === 'tienda' ? '#4ade80' : 'inherit' }}>
                  {metodoEntrega === 'tienda' ? 'Gratis en Tienda' : 'Por coordinar'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 800, color: 'var(--texto, #fff)', marginTop: '6px', paddingTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
                <span>Total Estimado</span>
                <span style={{ color: 'var(--acento, #a855f7)' }}>{cop(subtotal)}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
