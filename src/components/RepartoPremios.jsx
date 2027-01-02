import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Minus, Package, Plus, Ticket } from "lucide-react";
import {
  alcanzaParaCarpeta,
  asignacionesDesdePremios,
  calcularReparto,
  esKitGratuito,
  esPremioSobre,
  esSobreBaseElegible,
  formatearPicks,
  kitsParaTorneo,
  numeroPuesto,
  ordenarParticipantesPorPuesto,
  puestosQuePremia,
  seleccionarSobreBase,
  valorSobresIncluidos,
} from "../lib/distribucionPremios.js";
import { conPreciosDeHoy, consultarPreciosPremios } from "../lib/preciosPremios.js";
import Boton from "./ui/Boton.jsx";
import Modal from "./ui/Modal.jsx";
import Pestanas from "./ui/Pestanas.jsx";
import "../estilos/reparto.css";

const pesos = (valor) => `$${Math.round(Number(valor) || 0).toLocaleString("es-CO")}`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const stockDe = (producto) => Math.max(0, Math.floor(Number(producto?.stock) || 0));

// Al abrir: el reparto guardado tal cual, o una propuesta automática con un sobre del juego.
function estadoInicial(torneo, catalogo, guardado, vencido, precioReferencia) {
  const esSobre = (p) => esSobreBaseElegible(p, precioReferencia);
  const previos = guardado ? torneo.productosPremios || [] : [];
  const sobres = [];
  const extras = {};
  for (const premio of previos) {
    const producto = catalogo.find((p) => p.id === (premio.catalogoId || premio.id));
    if (!producto || !(Number(premio.valorCop) > 0)) continue;
    if (!esSobre(producto)) extras[producto.id] = (extras[producto.id] || 0) + (Number(premio.cantidad) || 0);
    else if (!sobres.includes(producto.id)) sobres.push(producto.id);
  }
  if (!guardado) {
    const sugerido = seleccionarSobreBase(
      catalogo.filter((p) => esSobre(p) && stockDe(p) > 0), torneo.productoBasePremioId, torneo.juego, precioReferencia
    );
    if (sugerido) sobres.push(sugerido.id);
    const adicional = catalogo.find((p) => p.id === torneo.premioAdicionalId);
    if (adicional && stockDe(adicional) > 0) extras[adicional.id] = 1;
  }
  // El primero es el que pone el sobre de rifa.
  sobres.sort((a, b) => Number(b === torneo.productoBasePremioId) - Number(a === torneo.productoBasePremioId));
  return {
    sobres,
    extras,
    // Un reparto guardado se muestra tal cual quedó; al cambiar un producto se calcula de nuevo (null).
    asignaciones: guardado && !vencido
      ? asignacionesDesdePremios((torneo.participantes || []).map((p) => [p.id, p.productosPremios]))
      : null,
  };
}

function Contador({ cantidad, etiqueta, onCambiar, puedeSumar, tituloSumar }) {
  return (
    <span className="rp-contador" role="group" aria-label={etiqueta}>
      <button type="button" aria-label={`Quitar uno: ${etiqueta}`} disabled={cantidad <= 0} onClick={() => onCambiar(-1)}>
        <Minus size={14} />
      </button>
      <output>{cantidad}</output>
      <button type="button" aria-label={`Agregar uno: ${etiqueta}`} disabled={!puedeSumar} title={tituloSumar} onClick={() => onCambiar(1)}>
        <Plus size={14} />
      </button>
    </span>
  );
}

function Imagen({ producto }) {
  return <span className="rp-imagen">{producto.imagen ? <img src={producto.imagen} alt="" /> : <Package size={22} />}</span>;
}

// Las fotos de un puesto: primero todos los sobres y después lo demás. Las unidades repetidas se montan un poco.
const MAX_REPETIDAS = 5;

function Premios({ premios }) {
  const grupos = [premios.filter(esPremioSobre), premios.filter((p) => !esPremioSobre(p))].filter((g) => g.length > 0);
  return (
    <div className="rp-botin">
      <div className="rp-fotos" aria-hidden="true">
        {grupos.map((grupo, g) => (
          <div key={g} className={esPremioSobre(grupo[0]) ? undefined : "rp-otros"}>
            {grupo.map((p) => (
              <span key={p.id} className="rp-pila" title={p.nombre}>
                {Array.from({ length: Math.min(MAX_REPETIDAS, p.fotos ?? p.cantidad) }, (_, n) => <Imagen key={n} producto={p} />)}
              </span>
            ))}
          </div>
        ))}
      </div>
      <ul>
        {grupos.flat().map((p) => (
          <li key={p.id}>
            <b>{p.cantidad}</b>
            <span>{p.nombre}{p.nota && <small>{p.nota}</small>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function RepartoPremios({ torneo, catalogo, guardado, vencido, precioReferencia, preguntar, onCerrar, onGuardar }) {
  const [inicial] = useState(() => estadoInicial(torneo, catalogo, guardado, vencido, precioReferencia));
  const [estado, setEstado] = useState(inicial);
  const [pestana, setPestana] = useState("sobres");
  const [busqueda, setBusqueda] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const { sobres, extras, asignaciones } = estado;
  const participantes = torneo.participantes;
  const numJugadores = participantes?.length || 0;
  const top = puestosQuePremia(numJugadores);

  // Los divisibles se ordenan con el precio del mercado al momento de repartir.
  const [precios, setPrecios] = useState({ estado: "cargando" });
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let vigente = true;
    consultarPreciosPremios().then(
      (datos) => vigente && setPrecios({ estado: "listo", ...datos }),
      () => vigente && setPrecios({ estado: "error" })
    );
    return () => { vigente = false; };
  }, [intento]);

  const catalogoHoy = useMemo(() => catalogo.map((p) => conPreciosDeHoy(p, precios.porId || {})), [catalogo, precios]);
  // Un reparto guardado conserva los precios del día en que se hizo.
  const catalogoGuardado = useMemo(() => catalogo.map((p) => {
    const previo = (torneo.productosPremios || []).find((x) => x.divisible && x.piezas && x.catalogoId === p.id);
    return previo ? { ...p, piezas: previo.piezas, valorCop: previo.valorCop } : p;
  }), [catalogo, torneo.productosPremios]);

  const calcular = useCallback((idsSobres, cantidades, asignadas) => {
    const lista = asignadas ? catalogoGuardado : catalogoHoy;
    const buscar = (id) => lista.find((p) => p.id === id);
    return calcularReparto({
      participantes: participantes || [],
      costoInscripcion: torneo.costoInscripcion || 0,
      sobres: idsSobres.map(buscar).filter(Boolean),
      productos: Object.entries(cantidades).map(([id, cantidad]) => ({ producto: buscar(id), cantidad })),
      asignaciones: asignadas,
    });
  }, [catalogoGuardado, catalogoHoy, participantes, torneo.costoInscripcion]);

  const { reparto, errorCalculo } = useMemo(() => {
    try {
      return { reparto: calcular(sobres, extras, asignaciones) };
    } catch (e) {
      return { reparto: null, errorCalculo: e?.message || "No se pudo calcular el reparto." };
    }
  }, [calcular, sobres, extras, asignaciones]);

  async function cerrar() {
    if (guardando) return;
    if (estado !== inicial && !(await preguntar({
      titulo: "Salir sin guardar",
      texto: "Los cambios del reparto se pierden.",
      boton: "Salir sin guardar",
      cancelar: "Seguir repartiendo",
      peligro: true,
    }))) return;
    onCerrar();
  }

  const cambiar = (cambio) => {
    setError("");
    setEstado((actual) => ({ ...actual, ...cambio(actual) }));
  };
  // Cambiar los productos vuelve a calcular el reparto completo.
  const alternarSobre = (id) => cambiar((actual) => ({
    sobres: actual.sobres.includes(id) ? actual.sobres.filter((x) => x !== id) : [...actual.sobres, id],
    asignaciones: null,
  }));
  const cambiarExtra = (producto, delta) => cambiar((actual) => ({
    extras: {
      ...actual.extras,
      [producto.id]: Math.min(stockDe(producto), Math.max(0, (actual.extras[producto.id] || 0) + delta)),
    },
    asignaciones: null,
  }));

  const entregas = reparto ? asignacionesDesdePremios(reparto.premiosPorParticipante) : {};
  const saldo = reparto?.saldoRestanteCOP || 0;
  const faltante = reparto?.faltanteCOP || 0;
  // Los sobres automáticos ceden su lugar si se agrega otro producto.
  const libreParaExtras = saldo - faltante + (reparto?.costoSobresCOP || 0);

  const grupos = { sobres: [], carpetas: [], otros: [] };
  for (const p of catalogo) {
    if (esKitGratuito(p)) continue;
    if (p.divisible === true) grupos.carpetas.push(p);
    else if (esSobreBaseElegible(p, precioReferencia)) grupos.sobres.push(p);
    else grupos.otros.push(p);
  }
  const PESTANAS = [
    { id: "sobres", texto: "Sobres", elegidos: sobres.length },
    { id: "carpetas", texto: "Divisibles", elegidos: grupos.carpetas.reduce((n, p) => n + (extras[p.id] || 0), 0) },
    { id: "otros", texto: "Otros", elegidos: grupos.otros.reduce((n, p) => n + (extras[p.id] || 0), 0) },
  ].filter((t) => t.id === "sobres" || grupos[t.id].length > 0);
  const preciosSobres = sobres.map((id) => Number(catalogo.find((p) => p.id === id)?.valorCop)).filter((precio) => precio > 0);
  const cabeCarpeta = (p) => alcanzaParaCarpeta({
    numJugadores,
    disponibleCOP: libreParaExtras,
    // Los sobres que trae también son para el top.
    precioCarpeta: (Number(p.valorCop) || 0) - valorSobresIncluidos(p),
    precioSobre: preciosSobres.length > 0 ? Math.min(...preciosSobres) : Number(precioReferencia) || 0,
  });
  // Agregar otra unidad nunca puede pasarse del pozo ni quedar sin entregar.
  const cabeEnPozo = (p) => {
    if (Number(p.valorCop) > libreParaExtras) return false;
    if (!reparto || reparto.premiados.length === 0) return true;
    try {
      const prueba = calcular(sobres, { ...extras, [p.id]: (extras[p.id] || 0) + 1 }, null);
      return prueba.faltanteCOP === 0 && prueba.productosSinAsignar.length === 0;
    } catch {
      return false;
    }
  };
  const hayCarpetas = grupos.carpetas.some((p) => extras[p.id] > 0);
  const usaPrecios = !asignaciones && grupos.carpetas.some((p) => extras[p.id] > 0 && p.piezas?.some((x) => x.tcg));
  const esperaPrecios = usaPrecios && precios.estado === "cargando";
  const sinCarpetas = !hayCarpetas && !grupos.carpetas.some(cabeCarpeta);
  const AYUDA = {
    sobres: "Toca uno o varios. Con el pozo se entregan los que alcancen; si eliges varios, se alternan.",
    carpetas: sinCarpetas
      ? `Con ${plural(numJugadores, "jugador", "jugadores")} y esta inscripción el pozo no da para un divisible: no quedarían sobres suficientes para el top ${top}.`
      : "Opcional. Se reparten solos: la pieza más cara para el 1° y así en orden. Si traen sobres, se suman a los del top.",
    otros: "Cada unidad se entrega completa a uno de los premiados.",
  };
  const texto = busqueda.trim().toLocaleLowerCase("es");
  const visibles = grupos[pestana]
    .filter((p) => `${p.nombre} ${p.juego || ""}`.toLocaleLowerCase("es").includes(texto))
    .sort((a, b) => Number(b.juego === torneo.juego) - Number(a.juego === torneo.juego) || a.nombre.localeCompare(b.nombre, "es"));

  const premiados = reparto?.premiados || [];
  const idsPremiados = new Set(premiados.map((j) => j.id));
  const kits = kitsParaTorneo(catalogo, torneo.juego, participantes || []);
  const idsConKit = new Set(kits.productos.map((k) => k.jugadorId));
  const piezasDe = (jugador) => (reparto?.premiosPorParticipante.get(jugador.id) || []).filter((x) => x.divisible);
  // Fuera del top: los que reciben kit de Bandai o piezas de un divisible.
  const demas = ordenarParticipantesPorPuesto(participantes || []).filter((j) => !idsPremiados.has(j.id) && (idsConKit.has(j.id) || piezasDe(j).length > 0));
  const sobreRifa = reparto?.sobresRifa ? catalogo.find((p) => p.id === sobres[0]) : null;
  const entregables = catalogo.filter((p) => p.divisible !== true && (sobres.includes(p.id) || extras[p.id] > 0));
  // Lo que se lleva un jugador: sobres y productos, piezas de divisibles y kit de Bandai.
  const premiosDe = (jugador) => [
    ...[...entregables, ...(reparto?.sobresIncluidos || []).map((x) => ({ ...x, nota: `Viene en ${x.producto}` }))].map((p) => ({ ...p, cantidad: entregas[jugador.id]?.[p.id] || 0 })).filter((p) => p.cantidad > 0),
    ...piezasDe(jugador).map((x) => (x.pieza ? { ...x, nota: x.producto } : {
      ...x,
      fotos: 1,
      cantidad: x.picks.length,
      nombre: `${x.picks.length === 1 ? "pieza" : "piezas"} de ${x.nombre}`,
      nota: `${x.picks.length === 1 ? "Elige en el turno" : "Elige en los turnos"} ${formatearPicks(x.picks)}`,
    })),
    ...kits.productos.filter((k) => k.jugadorId === jugador.id).map((k) => ({ ...k, nombre: k.nombre.replace(" (Kits Mensuales)", "") })),
  ];
  const nombreDe = (id) => catalogo.find((p) => p.id === id)?.nombre || "producto";

  const problemas = [];
  if (error) problemas.push(error);
  if (errorCalculo) problemas.push(errorCalculo);
  if (faltante > 0) problemas.push(`Te pasaste del pozo por ${pesos(faltante)}: quita algún premio.`);
  for (const p of reparto?.sinStock || []) problemas.push(`Solo hay ${p.stock} de ${p.nombre} y estás entregando ${p.necesarios}.`);
  if (premiados.length > 0) {
    for (const p of reparto?.productosSinAsignar || []) problemas.push(`El pozo no alcanza para ${p.cantidad} × ${nombreDe(p.id)}: quítalo.`);
  }
  const hayParaElTop = Object.keys(entregas).length > 0;
  const hayPremios = (reparto?.productosConfigurados || []).some((p) => p.puesto !== "rifa");
  const puedeGuardar = !guardando && !esperaPrecios && problemas.length === (error ? 1 : 0) && premiados.length > 0 && hayPremios;

  async function guardar() {
    if (torneo.ganadorRifa && !(await preguntar({
      titulo: "La rifa ya tiene ganador",
      texto: "Si guardas un reparto nuevo, tendrás que sortearla otra vez.",
      boton: "Guardar reparto",
    }))) return;
    setGuardando(true);
    setError("");
    try {
      await onGuardar(reparto, sobres[0] || null);
    } catch (e) {
      setError(e?.message || "No se pudo guardar el reparto.");
      setGuardando(false);
    }
  }

  const pozo = reparto?.poolRestanteCOP || 0;
  const enPremios = pozo - saldo + faltante;

  return (
    <Modal
      titulo="Repartir premios"
      className="rp-dialogo"
      onCerrar={cerrar}
      pie={
        <>
          <div className={`rp-cuentas ${faltante > 0 ? "rp-negativo" : ""}`}>
            <p title={`${pesos(reparto?.totalInscripcionCOP)} recaudados menos ${pesos(reparto?.montoCcCoinsCOP)} en CC Coins`}>
              <strong>{pesos(enPremios)}</strong> en premios de un pozo de {pesos(pozo)}
            </p>
            <div className="rp-medidor" aria-hidden="true">
              <i style={{ width: `${pozo > 0 ? Math.min(100, (enPremios / pozo) * 100) : 0}%` }} />
            </div>
            <p className="rp-saldo">{faltante > 0 ? `Te faltan ${pesos(faltante)}` : `Quedan ${pesos(saldo)} en caja`}</p>
          </div>
          <div className="rp-estado" aria-live="polite">
            {problemas.length > 0 && <p className="rp-error"><AlertCircle size={16} /> <span>{problemas.join(" ")}</span></p>}
          </div>
          <Boton variante="secundario" onClick={cerrar} disabled={guardando}>Cancelar</Boton>
          <Boton onClick={guardar} disabled={!puedeGuardar}>{guardando ? "Guardando…" : "Guardar reparto"}</Boton>
        </>
      }
    >
        <div className="rp-cuerpo">
          <section className="rp-elegir" aria-labelledby="rp-elegir">
            <h3 id="rp-elegir">Premios</h3>
            <Pestanas
              etiqueta="Tipo de premio"
              activa={pestana}
              onCambiar={(id) => { setPestana(id); setBusqueda(""); }}
              opciones={PESTANAS.map((t) => ({ id: t.id, texto: t.elegidos > 0 ? `${t.texto} (${t.elegidos})` : t.texto }))}
            />
            {grupos[pestana].length > 8 && (
              <input type="search" className="ui-control rp-buscar" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Busca un premio" aria-label="Buscar premio" />
            )}
            <p className="rp-ayuda">{AYUDA[pestana]}</p>

            <div className="rp-catalogo">
              {visibles.map((p) => {
                const agotado = stockDe(p) === 0;
                const sinPrecio = !(Number(p.valorCop) > 0);
                const cantidad = extras[p.id] || 0;
                const esSobre = pestana === "sobres";
                const elegido = esSobre ? sobres.includes(p.id) : cantidad > 0;
                const noAlcanza = !esSobre && (!cabeEnPozo(p) || (p.divisible === true && !cabeCarpeta(p)));
                const bloqueado = !esSobre && noAlcanza && cantidad === 0 && !agotado && !sinPrecio;
                const detalle = (
                  <>
                    <span className="rp-foto">
                      <Imagen producto={p} />
                      {elegido && <span className="rp-marca" aria-hidden="true"><Check size={15} strokeWidth={3} /></span>}
                    </span>
                    <strong className="rp-producto" title={p.nombre}>{p.nombre}</strong>
                    <span className="rp-precio">{sinPrecio ? "Sin precio" : pesos(p.valorCop)}</span>
                    <small>
                      {agotado ? "Agotado" : `Hay ${stockDe(p)}`}
                      {p.divisible === true && `, ${p.partes} piezas`}
                      {p.juego && p.juego !== torneo.juego && `, ${p.juego}`}
                    </small>
                  </>
                );
                if (esSobre) {
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`rp-ficha ${elegido ? "elegida" : ""}`}
                      aria-pressed={elegido}
                      disabled={agotado && !elegido}
                      onClick={() => alternarSobre(p.id)}
                    >
                      {detalle}
                    </button>
                  );
                }
                return (
                  <div key={p.id} className={`rp-ficha ${elegido ? "elegida" : ""} ${bloqueado ? "bloqueada" : ""}`}>
                    {detalle}
                    {bloqueado ? (
                      <small className="rp-no-alcanza">El pozo no alcanza</small>
                    ) : (
                      <Contador
                        cantidad={cantidad}
                        etiqueta={p.nombre}
                        puedeSumar={!agotado && !sinPrecio && !noAlcanza && cantidad < stockDe(p)}
                        tituloSumar={noAlcanza ? "El pozo no alcanza para otra unidad" : undefined}
                        onCambiar={(delta) => cambiarExtra(p, delta)}
                      />
                    )}
                  </div>
                );
              })}
              {visibles.length === 0 && (
                <p className="rp-vacio">
                  {texto ? "No hay premios con ese nombre." : "No hay sobres para torneo. Agrégalos en Inventario con categoría Sobres, precio y cantidad."}
                </p>
              )}
            </div>
          </section>

          <section className="rp-resultado" aria-labelledby="rp-resultado">
            <h3 id="rp-resultado">Así queda el reparto</h3>
            <p className="rp-ayuda">
              {plural(numJugadores, "jugador", "jugadores")}, se premia al top {top}
              {numJugadores >= 5 ? " y hay un sobre para la rifa." : ". La rifa es desde 5 jugadores."}
            </p>

            {usaPrecios && (
              <p className={precios.estado === "error" ? "ui-mensaje-aviso rp-aviso" : "rp-ayuda"} role="status">
                {precios.estado === "cargando" && "Consultando precios del mercado…"}
                {precios.estado === "listo" && `Piezas ordenadas con el precio del mercado${precios.fecha ? ` del ${precios.fecha.toLocaleDateString("es-CO", { day: "numeric", month: "long" })}` : ""}.`}
                {precios.estado === "error" && (
                  <>
                    <AlertCircle size={16} />
                    <span>No se pudo consultar el mercado: se usan los últimos precios guardados.</span>
                    <Boton variante="texto" onClick={() => { setPrecios({ estado: "cargando" }); setIntento((n) => n + 1); }}>Reintentar</Boton>
                  </>
                )}
              </p>
            )}
            {premiados.length === 0 ? (
              <p className="ui-mensaje-aviso rp-aviso" role="status">
                <AlertCircle size={16} />
                <span>
                  {numJugadores === 0
                    ? "Este torneo aún no tiene jugadores."
                    : `Falta saber quién quedó en el top ${top}. Cierra esta ventana y escribe los puestos en la pestaña Jugadores.`}
                </span>
              </p>
            ) : (
              <>
                {reparto.puestosSinJugador.length > 0 && (
                  <p className="ui-mensaje-aviso rp-aviso" role="status">
                    <AlertCircle size={16} />
                    <span>Nadie tiene el puesto {reparto.puestosSinJugador.join(", ")}: su parte pasa a los demás premiados.</span>
                  </p>
                )}
                {hayCarpetas && !hayParaElTop && (
                  <p className="ui-mensaje-aviso rp-aviso" role="status">
                    <AlertCircle size={16} />
                    <span>Los divisibles se llevan casi todo el pozo: no quedan sobres para el top {top} y ganar no da ventaja.</span>
                  </p>
                )}
                <ol className="rp-tabla">
                  {premiados.map((jugador, i) => {
                    const puesto = numeroPuesto(jugador.puesto);
                    const premios = premiosDe(jugador);
                    return (
                      <li key={jugador.id} className={`rp-fila p${puesto}`}>
                        <span className="rp-puesto">{puesto}°</span>
                        <div className="rp-quien">
                          <strong title={jugador.nombre}>{jugador.nombre || "Jugador"}</strong>
                          <span>{pesos(reparto.valorPorPremiado[i])}</span>
                        </div>
                        {premios.length > 0
                          ? <Premios premios={premios} />
                          : <span className="rp-vacio">{entregables.length === 0 ? "Elige un premio para empezar" : "Sin premio"}</span>}
                      </li>
                    );
                  })}
                  {demas.map((jugador) => (
                    <li key={jugador.id} className="rp-fila rp-solo-kit">
                      <span className="rp-puesto">{numeroPuesto(jugador.puesto) ? `${numeroPuesto(jugador.puesto)}°` : "–"}</span>
                      <div className="rp-quien"><strong title={jugador.nombre}>{jugador.nombre || "Jugador"}</strong></div>
                      <Premios premios={premiosDe(jugador)} />
                    </li>
                  ))}
                  {sobreRifa && (
                    <li className="rp-fila rifa">
                      <span className="rp-puesto"><Ticket size={22} aria-hidden="true" /></span>
                      <div className="rp-quien">
                        <strong>Rifa</strong>
                        <span>{pesos(sobreRifa.valorCop)}</span>
                      </div>
                      <Premios premios={[{ ...sobreRifa, cantidad: 1 }]} />
                    </li>
                  )}
                </ol>
                {kits.avisos.length > 0 && (
                  <p className="rp-ayuda">Kits de Bandai que no se entregan porque no alcanzan: {kits.avisos.join("; ")}.</p>
                )}
              </>
            )}
          </section>
        </div>
    </Modal>
  );
}
