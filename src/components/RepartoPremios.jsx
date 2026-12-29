import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Minus, Package, Plus, Search, Ticket, X } from "lucide-react";
import {
  alcanzaParaCarpeta,
  asignacionesDesdePremios,
  calcularReparto,
  esKitGratuito,
  esSobreBaseElegible,
  formatearPicks,
  kitsParaTorneo,
  numeroPuesto,
  ordenarParticipantesPorPuesto,
  puestosQuePremia,
  seleccionarSobreBase,
} from "../lib/distribucionPremios.js";
import "./RepartoPremios.css";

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

// Los sobres de cada puesto, uno sobre otro; el número exacto va al lado.
const MAX_EN_PILA = 7;

function Pila({ producto, cantidad }) {
  return (
    <span className="rp-pila" aria-hidden="true">
      {Array.from({ length: Math.min(cantidad, MAX_EN_PILA) }, (_, i) => <Imagen key={i} producto={producto} />)}
    </span>
  );
}

export default function RepartoPremios({ torneo, catalogo, guardado, vencido, precioReferencia, onCerrar, onGuardar }) {
  const [inicial] = useState(() => estadoInicial(torneo, catalogo, guardado, vencido, precioReferencia));
  const [estado, setEstado] = useState(inicial);
  const [pestana, setPestana] = useState("sobres");
  const [busqueda, setBusqueda] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const dialogo = useRef(null);

  const { sobres, extras, asignaciones } = estado;
  const participantes = torneo.participantes;
  const numJugadores = participantes?.length || 0;
  const top = puestosQuePremia(numJugadores);

  const calcular = useCallback((idsSobres, cantidades, asignadas) => {
    const buscar = (id) => catalogo.find((p) => p.id === id);
    return calcularReparto({
      participantes: participantes || [],
      costoInscripcion: torneo.costoInscripcion || 0,
      sobres: idsSobres.map(buscar).filter(Boolean),
      productos: Object.entries(cantidades).map(([id, cantidad]) => ({ producto: buscar(id), cantidad })),
      asignaciones: asignadas,
    });
  }, [catalogo, participantes, torneo.costoInscripcion]);

  const { reparto, errorCalculo } = useMemo(() => {
    try {
      return { reparto: calcular(sobres, extras, asignaciones) };
    } catch (e) {
      return { reparto: null, errorCalculo: e?.message || "No se pudo calcular el reparto." };
    }
  }, [calcular, sobres, extras, asignaciones]);

  function cerrar() {
    if (guardando) return;
    if (estado !== inicial && !window.confirm("¿Cerrar sin guardar los cambios del reparto?")) return;
    onCerrar();
  }

  const cerrarRef = useRef(cerrar);
  useEffect(() => { cerrarRef.current = cerrar; });
  useEffect(() => {
    dialogo.current?.focus();
    const alPresionar = (e) => { if (e.key === "Escape") cerrarRef.current(); };
    document.addEventListener("keydown", alPresionar);
    return () => document.removeEventListener("keydown", alPresionar);
  }, []);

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
    { id: "carpetas", texto: "Carpetas", elegidos: grupos.carpetas.reduce((n, p) => n + (extras[p.id] || 0), 0) },
    { id: "otros", texto: "Otros", elegidos: grupos.otros.reduce((n, p) => n + (extras[p.id] || 0), 0) },
  ].filter((t) => t.id === "sobres" || grupos[t.id].length > 0);
  const preciosSobres = sobres.map((id) => Number(catalogo.find((p) => p.id === id)?.valorCop)).filter((precio) => precio > 0);
  const cabeCarpeta = (p) => alcanzaParaCarpeta({
    numJugadores,
    disponibleCOP: libreParaExtras,
    precioCarpeta: Number(p.valorCop) || 0,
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
  const sinCarpetas = !hayCarpetas && !grupos.carpetas.some(cabeCarpeta);
  const AYUDA = {
    sobres: "Toca uno o varios. Con el pozo se entregan los que alcancen; si eliges varios, se alternan.",
    carpetas: sinCarpetas
      ? `Con esta asistencia (${plural(numJugadores, "jugador", "jugadores")}) no se da carpeta: no quedarían sobres suficientes para el top ${top}.`
      : "Opcional, para torneos con buena asistencia. Una pieza por jugador, empezando por el 1°. Cuando todos tienen una, la ronda vuelve a empezar.",
    otros: "Cada unidad se entrega completa a uno de los premiados.",
  };
  const texto = busqueda.trim().toLocaleLowerCase("es");
  const visibles = grupos[pestana]
    .filter((p) => `${p.nombre} ${p.juego || ""}`.toLocaleLowerCase("es").includes(texto))
    .sort((a, b) => Number(b.juego === torneo.juego) - Number(a.juego === torneo.juego) || a.nombre.localeCompare(b.nombre, "es"));

  const premiados = reparto?.premiados || [];
  const idsPremiados = new Set(premiados.map((j) => j.id));
  const soloPiezas = ordenarParticipantesPorPuesto(participantes || []).flatMap((jugador) => {
    const piezas = (reparto?.premiosPorParticipante.get(jugador.id) || []).filter((x) => x.divisible);
    return idsPremiados.has(jugador.id) || piezas.length === 0 ? [] : [{ jugador, piezas }];
  });
  const sobreRifa = reparto?.sobresRifa ? catalogo.find((p) => p.id === sobres[0]) : null;
  const entregables = catalogo.filter((p) => p.divisible !== true && (sobres.includes(p.id) || extras[p.id] > 0));
  const kits = kitsParaTorneo(catalogo, torneo.juego, participantes || []);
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
  const puedeGuardar = !guardando && problemas.length === (error ? 1 : 0) && premiados.length > 0 && hayPremios;

  async function guardar() {
    if (torneo.ganadorRifa && !window.confirm(
      "Este torneo ya tiene ganador de la rifa. Si guardas un reparto nuevo, tendrás que sortearla otra vez. ¿Continuar?"
    )) return;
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
    <div className="torneo-modal-backdrop" onClick={cerrar}>
      <div
        ref={dialogo}
        className="rp-dialogo"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rp-titulo"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="rp-cabecera">
          <div>
            <h2 id="rp-titulo">Repartir premios</h2>
            <p>
              {plural(numJugadores, "jugador", "jugadores")}, se premia al top {top}
              {numJugadores >= 5 ? " y hay un sobre para la rifa" : " (rifa desde 5 jugadores)"}
            </p>
          </div>
          <button type="button" className="rp-cerrar" onClick={cerrar} aria-label="Cerrar reparto"><X size={18} /></button>
        </header>

        <div className="rp-cuerpo">
          <section className="rp-elegir" aria-labelledby="rp-elegir">
            <h3 id="rp-elegir">Premios</h3>
            <div className="rp-pestanas" role="group" aria-label="Tipo de premio">
              {PESTANAS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={pestana === t.id}
                  onClick={() => { setPestana(t.id); setBusqueda(""); }}
                >
                  {t.texto}{t.elegidos > 0 && <b>{t.elegidos}</b>}
                </button>
              ))}
            </div>
            {grupos[pestana].length > 8 && (
              <label className="rp-buscar">
                <Search size={15} aria-hidden="true" />
                <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar" aria-label="Buscar premio" />
              </label>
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
                      <small className="rp-no-alcanza">{p.divisible === true ? "No con esta asistencia" : "El pozo no alcanza"}</small>
                    ) : (
                      <Contador
                        cantidad={cantidad}
                        etiqueta={p.nombre}
                        puedeSumar={!agotado && !sinPrecio && !noAlcanza && cantidad < stockDe(p)}
                        tituloSumar={noAlcanza ? (p.divisible === true ? "La asistencia no da para otra carpeta" : "El pozo no alcanza para otra unidad") : undefined}
                        onCambiar={(delta) => cambiarExtra(p, delta)}
                      />
                    )}
                  </div>
                );
              })}
              {visibles.length === 0 && (
                <p className="rp-vacio">
                  {texto ? "No hay premios con ese nombre." : "No hay sobres en el catálogo de premios. Agrégalos con categoría «Sobres», precio y stock."}
                </p>
              )}
            </div>
          </section>

          <section className="rp-resultado" aria-labelledby="rp-resultado">
            <h3 id="rp-resultado">Así queda el reparto</h3>

            {premiados.length === 0 ? (
              <p className="rp-aviso" role="status">
                <AlertCircle size={16} />
                <span>
                  {numJugadores === 0
                    ? "Este torneo aún no tiene jugadores."
                    : `Falta saber quién quedó en el top ${top}. Cierra esta ventana y escribe los puestos en «Jugadores & Posiciones».`}
                </span>
              </p>
            ) : (
              <>
                {reparto.puestosSinJugador.length > 0 && (
                  <p className="rp-aviso" role="status">
                    <AlertCircle size={16} />
                    <span>Nadie tiene el puesto {reparto.puestosSinJugador.join(", ")}: su parte pasa a los demás premiados.</span>
                  </p>
                )}
                {hayCarpetas && !hayParaElTop && (
                  <p className="rp-aviso" role="status">
                    <AlertCircle size={16} />
                    <span>Las carpetas se llevan casi todo el pozo: no quedan sobres para el top {top} y ganar no da ventaja.</span>
                  </p>
                )}
                <ol className={`rp-tabla ${entregables.length + Number(hayCarpetas) > 1 ? "varios" : ""}`}>
                  {premiados.map((jugador, i) => {
                    const puesto = numeroPuesto(jugador.puesto);
                    const piezas = (reparto.premiosPorParticipante.get(jugador.id) || []).filter((x) => x.divisible);
                    return (
                      <li key={jugador.id} className={`rp-fila p${puesto}`}>
                        <span className="rp-puesto">{puesto}°</span>
                        <div className="rp-quien">
                          <strong title={jugador.nombre}>{jugador.nombre || "Jugador"}</strong>
                          <span>{pesos(reparto.valorPorPremiado[i])}</span>
                        </div>
                        <div className="rp-botin">
                          {entregables.map((p) => {
                            const cantidad = entregas[jugador.id]?.[p.id] || 0;
                            if (cantidad === 0) return null;
                            return (
                              <div key={p.id} className="rp-lote">
                                {entregables.length > 1 && <small title={p.nombre}>{p.nombre}</small>}
                                <Pila producto={p} cantidad={cantidad} />
                                <span className="rp-fijo">
                                  {sobres.includes(p.id) ? plural(cantidad, "sobre", "sobres") : plural(cantidad, "unidad", "unidades")}
                                </span>
                              </div>
                            );
                          })}
                          {piezas.map((x) => (
                            <div key={x.id} className="rp-lote rp-lote-pieza">
                              <Imagen producto={x} />
                              <span title={x.nombre}>
                                {plural(x.picks.length, "pieza", "piezas")} de carpeta
                                <small>{x.picks.length === 1 ? "Elige en el turno" : "Elige en los turnos"} {formatearPicks(x.picks)}</small>
                              </span>
                            </div>
                          ))}
                          {!entregas[jugador.id] && piezas.length === 0 && (
                            <span className="rp-vacio">{entregables.length === 0 ? "Elige un premio para empezar" : "Sin premio"}</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                  {sobreRifa && (
                    <li className="rp-fila rifa">
                      <span className="rp-puesto"><Ticket size={22} aria-hidden="true" /></span>
                      <div className="rp-quien">
                        <strong>Rifa</strong>
                        <span>{pesos(sobreRifa.valorCop)}</span>
                      </div>
                      <div className="rp-botin">
                        <div className="rp-lote">
                          <Pila producto={sobreRifa} cantidad={1} />
                          <span className="rp-fijo">1 sobre</span>
                        </div>
                      </div>
                    </li>
                  )}
                </ol>
                {soloPiezas.length > 0 && (
                  <div className="rp-demas">
                    <h4>Piezas de carpeta para los demás</h4>
                    <ul>
                      {soloPiezas.map(({ jugador, piezas }) => (
                        <li key={jugador.id}>
                          <b>{numeroPuesto(jugador.puesto) ? `${numeroPuesto(jugador.puesto)}°` : "–"}</b>
                          <span>
                            {jugador.nombre || "Jugador"}
                            {piezas.map((x) => (
                              <small key={x.id}>
                                {plural(x.picks.length, "pieza", "piezas")}{grupos.carpetas.filter((p) => extras[p.id] > 0).length > 1 && ` de ${x.nombre}`}, turno {formatearPicks(x.picks)}
                              </small>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(kits.productos.length > 0 || kits.avisos.length > 0) && (
                  <p className="rp-ayuda">
                    {kits.productos.length > 0 && `Además, gratis de Bandai: ${kits.productos
                      .map((k) => `${k.nombre} ${k.puesto === "1" ? "para el 1°" : "para todos"}`).join(" y ")}. `}
                    {kits.avisos.length > 0 && `Kits que no se entregan por falta de stock: ${kits.avisos.join("; ")}.`}
                  </p>
                )}
              </>
            )}
          </section>
        </div>

        <footer className="rp-pie">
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
          <div className="rp-acciones">
            <button type="button" className="rp-cancelar" onClick={cerrar} disabled={guardando}>Cancelar</button>
            <button type="button" className="rp-guardar" onClick={guardar} disabled={!puedeGuardar}>
              {guardando ? "Guardando..." : "Guardar reparto"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
