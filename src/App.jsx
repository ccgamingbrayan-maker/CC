import Navbar from './components/Navbar.jsx';
import Home from './pages/Home.jsx';
import Catalogo from './pages/Catalogo.jsx';
import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import Accesorios from './pages/Accesorios.jsx';
import DetalleAccesorio from './pages/DetalleAccesorio.jsx';
import DetalleCarta from './pages/DetalleCarta.jsx';
import Carrito from './pages/Carrito.jsx';
import Checkout from './pages/Checkout.jsx';
import Login from './pages/Login.jsx';
import RestablecerClave from './pages/RestablecerClave.jsx';
import ConfirmarCuenta from './pages/ConfirmarCuenta.jsx';
import Perfil from './pages/Perfil.jsx';
import Torneos from './pages/Torneos.jsx';
import Clientes from './pages/Clientes.jsx';
import PedidosAdmin from './pages/PedidosAdmin.jsx';
import Cobros from './pages/Cobros.jsx';
import Inventario from './pages/Inventario.jsx';
import PreciosAdmin from './pages/PreciosAdmin.jsx';
import CuponesAdmin from './pages/CuponesAdmin.jsx';
import SolicitudesAdmin from './pages/SolicitudesAdmin.jsx';
import Privacidad from './pages/legal/Privacidad.jsx';
import Terminos from './pages/legal/Terminos.jsx';
import Cambios from './pages/legal/Cambios.jsx';
import Solicitudes from './pages/legal/Solicitudes.jsx';
import RutaAdmin from './components/RutaAdmin.jsx';
import Footer from './components/Footer.jsx';
import Cargando from './components/Cargando.jsx';
import NotFound from './pages/NotFound.jsx';
import { useCart } from './lib/CartContext.jsx';
import { useAuth } from './lib/AuthContext.jsx';

// Guard para torneos: Admin va a su panel, Clientes van a su perfil de torneos jugados
function RutaTorneosGuard() {
  const { user, esAdmin, cargando } = useAuth();
  if (cargando) return <Cargando texto='Verificando acceso…' />;
  if (esAdmin) return <Navigate to='/admin/torneos' replace />;
  if (user) return <Navigate to='/perfil?tab=torneos' replace />;
  return <Navigate to='/login' replace />;
}

export default function App() {
  const { agregar } = useCart();
  const { pathname } = useLocation();
  const tipo = useNavigationType();

  // Al abrir otra página se empieza desde arriba; con "atrás" el navegador vuelve a donde ibas.
  useEffect(() => {
    if (tipo !== 'POP') window.scrollTo(0, 0);
  }, [pathname, tipo]);

  return (
    <>
      <Navbar />

      <div className='pagina'>
        <Routes>
          <Route path='/' element={<Home />} />
          <Route path='/catalogo/:juegoId' element={<Catalogo onAgregar={agregar} />} />
          <Route path='/accesorios' element={<Accesorios onAgregar={agregar} />} />
          <Route path='/accesorio/:accesorioId' element={<DetalleAccesorio />} />
          <Route path='/carta/:cartaId' element={<DetalleCarta />} />
          <Route path='/carrito' element={<Carrito />} />
          <Route path='/checkout' element={<Checkout />} />
          <Route path='/torneos' element={<RutaTorneosGuard />} />
          <Route path='/login' element={<Login />} />
          <Route path='/restablecer-clave' element={<RestablecerClave />} />
          <Route path='/confirmar-cuenta' element={<ConfirmarCuenta />} />
          <Route path='/perfil' element={<Perfil />} />
          <Route path='/privacidad' element={<Privacidad />} />
          <Route path='/terminos' element={<Terminos />} />
          <Route path='/cambios' element={<Cambios />} />
          <Route path='/solicitudes' element={<Solicitudes />} />
          <Route
            path='/admin/solicitudes'
            element={
              <RutaAdmin>
                <SolicitudesAdmin />
              </RutaAdmin>
            }
          />
          <Route path='/admin/agregar' element={<Navigate to='/admin/inventario' replace />} />
          <Route
            path='/admin/torneos'
            element={
              <RutaAdmin>
                <Torneos />
              </RutaAdmin>
            }
          />
          <Route
            path='/admin/clientes'
            element={
              <RutaAdmin>
                <Clientes />
              </RutaAdmin>
            }
          />
          <Route
            path='/admin/pedidos'
            element={
              <RutaAdmin>
                <PedidosAdmin />
              </RutaAdmin>
            }
          />
          <Route
            path='/admin/cobros'
            element={
              <RutaAdmin>
                <Cobros />
              </RutaAdmin>
            }
          />
          <Route
            path='/admin/inventario'
            element={
              <RutaAdmin>
                <Inventario />
              </RutaAdmin>
            }
          />
          <Route
            path='/admin/precios'
            element={
              <RutaAdmin>
                <PreciosAdmin />
              </RutaAdmin>
            }
          />
          <Route
            path='/admin/cupones'
            element={
              <RutaAdmin>
                <CuponesAdmin />
              </RutaAdmin>
            }
          />
          <Route path='/clientes' element={<Navigate to='/admin/clientes' replace />} />
          <Route path='*' element={<NotFound />} />
        </Routes>
      </div>

      {!pathname.startsWith('/admin') && <Footer />}
    </>
  );
}
