import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, PackageSearch, Plus, Search, Tags } from 'lucide-react';
import { KITS_POR_MES, PACKS_POR_KIT } from '../lib/distribucionPremios.js';
import { agruparMuro } from '../lib/muro.js';
import { pesos } from '../lib/pesos.js';
import { LUGARES, PENDIENTES, agruparInventario, filtrarInventario, resumirInventario } from '../lib/inventario.js';
import { borrarPropio, borrarPublicado, cargarInventario, crearPreventa, guardarConteo, guardarPropio, leerFotosPesadas, leerPublicado, publicarPropio, recibirPreventa, repartirProducto, separarProducto } from '../lib/inventarioNube.js';
import { cargarKitsMensualesBandai, eliminarItemPrizeWall, eliminarProductoCatalogo, guardarItemPrizeWall, guardarProductoCatalogo, leerProductoCatalogo } from '../lib/torneos.js';
import Cargando from '../components/Cargando.jsx';
import EditorAccesorio from '../components/EditorAccesorio.jsx';
import EditorCarta from '../components/EditorCarta.jsx';
import ElegirTipo from '../components/existencias/ElegirTipo.jsx';
import FichaInventario from '../components/existencias/FichaInventario.jsx';
import FormularioArticulo from '../components/existencias/FormularioArticulo.jsx';
import FormularioPremio from '../components/existencias/FormularioPremio.jsx';
import FormularioPreventa from '../components/existencias/FormularioPreventa.jsx';
import FormularioProducto from '../components/existencias/FormularioProducto.jsx';
import LlegoPreventa from '../components/existencias/LlegoPreventa.jsx';
import Lugares from '../components/existencias/Lugares.jsx';
import PanelProducto from '../components/existencias/PanelProducto.jsx';
import PublicarProducto from '../components/existencias/PublicarProducto.jsx';
import RepartirProducto from '../components/existencias/RepartirProducto.jsx';
import Boton from '../components/ui/Boton.jsx';
import Pregunta from '../components/ui/Pregunta.jsx';
import AgregarAccesorio from './AgregarAccesorio.jsx';
import AgregarCarta from './AgregarCarta.jsx';
import '../estilos/admin.css';
import '../estilos/torneos.css';
import '../estilos/existencias.css';

const BORRAR = { propio: borrarPropio, premio: eliminarProductoCatalogo, muro: eliminarItemPrizeWall };
const DE_DONDE = { propio: 'del inventario', premio: 'de torneo', muro: 'del prize wall' };
const BUSCADORES = { carta: AgregarCarta, accesorio: AgregarAccesorio };

export default function Inventario() {
  const [leidos, setLeidos] = useState(null);
  const [fotos, setFotos] = useState({});
  const [juegos, setJuegos] = useState([]);
  const [parametros, setParametros] = useSearchParams();
  const [pendiente, setPendiente] = useState('');
  const [texto, setTexto] = useState('');
  const [panel, setPanel] = useState(null); // { clave, cola }: el producto abierto y los que siguen
  const [ventana, setVentana] = useState(null); // { tipo: 'elegir' | 'formulario' | 'editor' | 'llego' | 'repartir' | 'publicar' | 'borrar' | 'kits', producto, uso, completo }
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const lugar = Object.hasOwn(LUGARES, parametros.get('ver') ?? '') ? parametros.get('ver') : 'todos';
  const Buscador = Object.hasOwn(BUSCADORES, parametros.get('agregar') ?? '') ? BUSCADORES[parametros.get('agregar')] : null;
  const buscando = Boolean(Buscador);

  const cargar = useCallback(async () => {
    try {
      const r = await cargarInventario();
      setLeidos(r.productos);
      setJuegos(r.juegos);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);

  useEffect(() => {
    leerFotosPesadas().then(setFotos);
  }, []);

  // También al volver de agregar cartas o accesorios, para que aparezcan.
  useEffect(() => {
    if (!buscando) cargar();
  }, [cargar, buscando]);

  // Guarda y vuelve a leer. Si falla también se lee, para mostrar lo que hay de verdad.
  async function hacer(accion) {
    setOcupado(true);
    setError('');
    let falla = '';
    try {
      await accion();
    } catch (e) {
      falla = e.message;
    }
    await cargar();
    if (falla) setError(falla);
    setOcupado(false);
    return !falla;
  }

  async function hacerYCerrar(accion) {
    if (await hacer(accion)) setVentana(null);
  }

  function abrir(tipo, datos) {
    setError('');
    setVentana({ tipo, ...datos });
  }

  const irA = (id) => setParametros(id === 'todos' ? {} : { ver: id }, { replace: true });

  function abrirPanel(clave, lista) {
    setError('');
    setPanel({ clave, cola: lista.map((p) => p.clave) });
  }

  function elegirTipo(tipo) {
    if (!BUSCADORES[tipo]) return abrir('formulario', { uso: tipo });
    setVentana(null);
    setParametros({ agregar: tipo });
  }

  // El de torneo se lee completo al editarlo: la lista no trae su foto ni sus piezas.
  async function editar(p) {
    setError('');
    try {
      if (!BORRAR[p.tipo]) return setVentana({ tipo: 'editor', producto: p, completo: await leerPublicado(p) });
      setVentana({ tipo: 'formulario', uso: p.tipo, producto: p, completo: p.tipo === 'premio' ? await leerProductoCatalogo(p.id) : p.articulo });
    } catch (e) {
      setError(e.message);
    }
  }

  // Los editores ya guardaron: solo falta leer lo nuevo.
  async function cerrarEditor() {
    setVentana(null);
    await cargar();
  }

  // Al recibirla deja de ser preventa: el panel que estaba abierto ya no corresponde.
  async function recibir(p, datos) {
    if (!(await hacer(() => recibirPreventa(p, datos)))) return;
    setVentana(null);
    setPanel(null);
  }

  async function responderKits(si) {
    setVentana(null);
    if (si) await hacer(cargarKitsMensualesBandai);
  }

  async function responderBorrar(si) {
    const { id, tipo } = ventana.producto;
    setVentana(null);
    if (si) await hacer(() => (BORRAR[tipo] ? BORRAR[tipo](id) : borrarPublicado(tipo, id)));
  }

  if (Buscador) return <Buscador volver={<Boton variante='texto' className='exi-volver' onClick={() => setParametros({})}><ArrowLeft size={18} aria-hidden='true' /> Volver al inventario</Boton>} />;

  if (!leidos) {
    if (!error) return <Cargando texto='Cargando inventario…' />;
    return (
      <section className='admin'>
        <div className='admin-vacio'>
          <h1>Inventario</h1>
          <p role='alert'>{error}</p>
          <Boton onClick={() => { setError(''); cargar(); }}>Reintentar</Boton>
        </div>
      </section>
    );
  }

  const productos = leidos.map((p) => ({
    ...p,
    imagen: p.imagen || fotos[p.clave],
    torneo: p.torneo && { ...p.torneo, imagen: p.torneo.imagen || fotos[`premio-${p.torneo.id}`] },
  }));
  const filtrados = filtrarInventario(productos, { lugar, pendiente, texto });
  const grupos = lugar === 'muro' ? agruparMuro(filtrados, (p) => (p.muro ?? p).articulo) : agruparInventario(filtrados);
  const visibles = grupos.flatMap((g) => g.productos);
  const total = resumirInventario(productos);
  const sinCosto = productos.filter(PENDIENTES.costo.pasa).length;
  const porContar = productos.filter(PENDIENTES.contar.pasa);
  const contables = productos.filter((p) => !LUGARES.preventas.pasa(p)).length;
  // Siempre con lo recién leído: si algo cambió, el segundo intento ya usa la cantidad nueva.
  const abierto = panel && productos.find((p) => p.clave === panel.clave);
  const siguiente = abierto && panel.cola[panel.cola.indexOf(panel.clave) + 1];
  const uso = ventana?.tipo === 'formulario' ? ventana.uso : null;
  const otroTipo = uso && !ventana.producto && <Boton variante='texto' className='exi-volver' onClick={() => abrir('elegir')}><ArrowLeft size={18} aria-hidden='true' /> Agregar otra cosa</Boton>;

  async function guardarPanel(datos, pasar) {
    if (!(await hacer(() => guardarConteo(abierto, datos)))) return;
    setPanel((antes) => (pasar && siguiente && antes ? { ...antes, clave: siguiente } : null));
  }

  return (
    <section className='existencias'>
      <header className='exi-cabeza'>
        <div>
          <h1>Inventario</h1>
          <p>
            Lo que tienes para vender vale <strong>{pesos(total.venta)}</strong>.
            {total.invertido > 0 && <> Tu mercancía te costó <strong>{pesos(total.invertido)}</strong>.</>}
            {sinCosto > 0 && <> <button type='button' onClick={() => { irA('todos'); setPendiente('costo'); }}>Falta el costo de {sinCosto}</button></>}
          </p>
        </div>
        <div className='exi-botones'>
          <Boton como={Link} variante='texto' to='/admin/precios'><Tags size={18} aria-hidden='true' /> Precios de cartas</Boton>
          <Boton onClick={() => abrir('elegir')}><Plus size={18} aria-hidden='true' /> Agregar</Boton>
        </div>
      </header>

      <Lugares productos={productos} unidades={{ venta: total.unidades, preventas: total.preventas, torneo: total.torneo, muro: total.muro }} activo={lugar} onElegir={irA} />

      <div className='exi-barra'>
        <div className='exi-buscar'>
          <Search size={20} aria-hidden='true' />
          <input type='search' aria-label='Buscar en el inventario' placeholder='Busca por nombre, juego o set' value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <select aria-label='Mostrar' value={pendiente} onChange={(e) => setPendiente(e.target.value)}>
          <option value=''>Mostrar todo</option>
          {Object.entries(PENDIENTES).map(([id, f]) => {
            const cuantos = productos.filter((p) => LUGARES[lugar].pasa(p) && f.pasa(p)).length;
            return (cuantos > 0 || id === pendiente) && <option key={id} value={id}>{f.texto} ({cuantos})</option>;
          })}
        </select>
        {lugar === 'torneo' && <Boton variante='secundario' disabled={ocupado} onClick={() => abrir('kits')}>Reponer kits de Bandai</Boton>}
        {porContar.length > 0 && (
          <button type='button' className='exi-contar' style={{ '--avance': `${Math.round(((contables - porContar.length) / contables) * 100)}%` }} onClick={() => abrirPanel(porContar[0].clave, porContar)}>
            <strong>Seguir contando</strong>
            <span>{contables - porContar.length} de {contables}</span>
          </button>
        )}
      </div>

      {error && !ventana && !abierto && <p className='ui-mensaje-mal admin-aviso' role='alert'>{error}</p>}

      {visibles.length === 0 ? (
        <div className='exi-vacio'>
          <PackageSearch size={40} aria-hidden='true' />
          <h2>Ningún producto coincide</h2>
          <Boton variante='secundario' onClick={() => { setTexto(''); setPendiente(''); irA('todos'); }}>Ver todo</Boton>
        </div>
      ) : grupos.map((g) => (
        <section key={g.nombre} className='exi-grupo'>
          <h2>{g.nombre} <span>{g.productos.length}</span></h2>
          <ul>
            {g.productos.map((p) => <FichaInventario key={p.clave} producto={p} lugar={lugar} onAbrir={() => abrirPanel(p.clave, visibles)} />)}
          </ul>
        </section>
      ))}

      {abierto && (
        <PanelProducto
          producto={abierto}
          haySiguiente={Boolean(siguiente)}
          error={ventana ? '' : error}
          ocupado={ocupado}
          onGuardar={guardarPanel}
          onRepartir={() => abrir('repartir')}
          onEditar={() => editar(abierto)}
          onPublicar={() => abrir('publicar', { producto: abierto })}
          onLlego={() => abrir('llego', { producto: abierto })}
          onBorrar={() => abrir('borrar', { producto: abierto })}
          onCerrar={() => { setError(''); setPanel(null); }}
        />
      )}

      {ventana?.tipo === 'elegir' && <ElegirTipo onElegir={elegirTipo} onCerrar={() => setVentana(null)} />}
      {uso === 'propio' && (
        <FormularioProducto producto={ventana.producto} encabezado={otroTipo} error={error} ocupado={ocupado} onGuardar={(datos) => hacer(() => guardarPropio(ventana.producto?.id, datos))} onCerrar={() => setVentana(null)} />
      )}
      {uso === 'premio' && (
        <FormularioPremio producto={ventana.completo} encabezado={otroTipo} error={error} ocupado={ocupado} onGuardar={(datos) => hacer(() => guardarProductoCatalogo(datos))} onCerrar={() => setVentana(null)} />
      )}
      {uso === 'muro' && (
        <FormularioArticulo articulo={ventana.completo} encabezado={otroTipo} error={error} ocupado={ocupado} onGuardar={(datos) => hacer(() => guardarItemPrizeWall(datos))} onCerrar={() => setVentana(null)} />
      )}
      {uso === 'preventa' && (
        <FormularioPreventa juegos={juegos} encabezado={otroTipo} error={error} ocupado={ocupado} onGuardar={(datos) => hacer(() => crearPreventa(datos))} onCerrar={() => setVentana(null)} />
      )}
      {ventana?.tipo === 'editor' && (ventana.producto.tipo === 'accesorio'
        ? <EditorAccesorio accesorio={ventana.completo} onCerrar={() => setVentana(null)} onGuardado={cerrarEditor} />
        : <EditorCarta carta={ventana.completo} onClose={() => setVentana(null)} onSaved={cerrarEditor} onDeleted={cerrarEditor} />)}
      {ventana?.tipo === 'llego' && (
        <LlegoPreventa producto={ventana.producto} juegos={juegos} error={error} ocupado={ocupado} onGuardar={(datos) => recibir(ventana.producto, datos)} onCerrar={() => setVentana(null)} />
      )}
      {ventana?.tipo === 'repartir' && abierto && (
        <RepartirProducto
          producto={abierto}
          premios={productos.filter((p) => p.tipo === 'premio')}
          articulos={productos.filter((p) => p.tipo === 'muro')}
          error={error}
          ocupado={ocupado}
          onGuardar={(datos) => hacerYCerrar(() => repartirProducto(abierto, datos))}
          onSeparar={(destino, id) => hacerYCerrar(() => separarProducto(destino, id))}
          onCerrar={() => setVentana(null)}
        />
      )}
      {ventana?.tipo === 'publicar' && (
        <PublicarProducto producto={ventana.producto} juegos={juegos} error={error} ocupado={ocupado} onPublicar={(datos) => hacerYCerrar(() => publicarPropio(ventana.producto.id, datos))} onCerrar={() => setVentana(null)} />
      )}
      {ventana?.tipo === 'kits' && (
        <Pregunta titulo='Reponer kits de Bandai' texto={`Se suman ${KITS_POR_MES} sobres Winner y ${KITS_POR_MES * PACKS_POR_KIT} Tournament Packs a lo que ya hay.`} boton='Sumar kits' onResponder={responderKits} />
      )}
      {ventana?.tipo === 'borrar' && (
        <Pregunta titulo='¿Borrar este producto?' texto={`Se quita “${ventana.producto.nombre}” ${DE_DONDE[ventana.producto.tipo] ?? 'de la tienda y del inventario'}. No se puede deshacer.`} boton='Borrar' peligro onResponder={responderBorrar} />
      )}
    </section>
  );
}
