import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, RefreshCw, Tags } from "lucide-react";
import { Link } from "react-router-dom";
import { imagenLiviana } from "../lib/portada.js";
import { supabase } from "../lib/supabase.js";
import Cargando from "../components/Cargando.jsx";
import Boton from "../components/ui/Boton.jsx";
import Campo from "../components/ui/Campo.jsx";
import Casilla from "../components/ui/Casilla.jsx";
import "../estilos/admin.css";
import "../estilos/precios.css";

const FILTROS = [
  ["aprobar", "Por aprobar"],
  ["elegir", "Elegir versión"],
  ["al_dia", "Al día"],
  ["fijo", "Fijas"],
  ["sin_precio", "Sin precio"],
];
const NOMBRES = { normal: "Normal", foil: "Foil", etched: "Etched", holofoil: "Foil", reverseHolofoil: "Reverse foil" };
const nombreVersion = (v) => NOMBRES[v] ?? NOMBRES[v?.toLowerCase()] ?? v;
const pesos = (n) => (n == null ? "Sin precio" : `$${Number(n).toLocaleString("es-CO")}`);
const dolares = (n) => `US$${Number(n).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (f) => new Date(f).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });

export default function PreciosAdmin() {
  const [datos, setDatos] = useState(null); // { config, filas }
  const [filtro, setFiltro] = useState("aprobar");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null); // { texto, mal }

  const cargar = useCallback(async () => {
    const [config, filas] = await Promise.all([
      supabase.from("precios_config").select("*").single(),
      supabase.from("precios_cartas").select("*, cartas(nombre,imagen,precio,stock,condicion,expansion)").order("carta_id", { ascending: false }),
    ]);
    const fallo = config.error ?? filas.error;
    if (fallo) setAviso({ texto: `No se pudieron cargar los precios: ${fallo.message}`, mal: true });
    setDatos({ config: config.data, filas: (filas.data ?? []).filter((f) => f.cartas && Number(f.cartas.stock) > 0) });
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Hace el cambio, recarga la lista y cuenta qué pasó.
  async function hacer(accion, listo) {
    setOcupado(true);
    setAviso(null);
    const { data, error } = await accion();
    await cargar();
    setOcupado(false);
    setAviso(error ? { texto: error.message, mal: true } : { texto: typeof listo === "function" ? listo(data) : listo });
  }

  const revisar = () =>
    hacer(async () => {
      const { data, error } = await supabase.functions.invoke("actualizar-precios", { method: "POST" });
      return { data, error: error && { message: "No se pudieron revisar los precios. Intenta de nuevo en unos minutos." } };
    }, (d) => d?.aviso ?? `Listo: ${d?.revisadas ?? 0} cartas revisadas.`);

  const aprobar = (filas) =>
    hacer(
      () => supabase.rpc("precio_aprobar", { p_filas: filas.map((f) => ({ carta: f.carta_id, precio: f.propuesto })) }),
      (n) => (n === filas.length ? (n === 1 ? "Precio actualizado." : `${n} precios actualizados.`) : `Se actualizaron ${n} de ${filas.length}. Los demás cambiaron mientras los mirabas: revísalos.`)
    );
  const elegir = (f, o) =>
    hacer(() => supabase.rpc("precio_elegir_version", { p_carta: f.carta_id, p_producto: o.producto, p_version: o.version }), `${f.cartas.nombre}: versión ${nombreVersion(o.version)}.`);
  const fijar = (f, fijo) =>
    hacer(() => supabase.rpc("precio_fijar", { p_carta: f.carta_id, p_fijo: fijo }), fijo ? "El precio queda fijo." : "El precio vuelve a seguir a TCGplayer.");

  if (datos === null) return <Cargando texto="Cargando precios…" />;
  const { config, filas } = datos;
  // Primero las que más plata mueven
  const diferencia = (f) => Math.abs((f.propuesto ?? 0) - (f.cartas.precio ?? 0));
  const visibles = filas.filter((f) => f.estado === filtro);
  if (filtro === "aprobar") visibles.sort((a, b) => diferencia(b) - diferencia(a));

  return (
    <section className="admin">
      <header className="admin-cabeza">
        <div>
          <Boton como={Link} variante="texto" className="precios-volver" to="/admin/inventario"><ArrowLeft size={18} aria-hidden="true" /> Volver al inventario</Boton>
          <h1>Precios de cartas</h1>
          <p className="cuenta-nota">{config?.revisado_en ? `Última revisión: ${fecha(config.revisado_en)}` : "Todavía no se han revisado"}</p>
        </div>
        <Boton variante="secundario" disabled={ocupado} onClick={revisar}>
          <RefreshCw size={18} aria-hidden="true" />{ocupado ? "Un momento…" : "Revisar ahora"}
        </Boton>
      </header>

      {config && (
        <Reglas
          key={`${config.activo}-${config.tasa}-${config.ganancia}`}
          config={config}
          ocupado={ocupado}
          onGuardar={(r) => hacer(() => supabase.rpc("precios_configurar", { p_activo: r.activo, p_tasa: r.tasa, p_ganancia: r.ganancia }), r.activo ? "Guardado. Los cambios pequeños se aplican solos." : "Guardado. Ningún precio cambia sin tu aprobación.")}
        />
      )}

      {config?.error && <p className="ui-mensaje-mal precios-error" role="alert">{config.error} Las cartas conservan su último precio.</p>}

      <div className="ui-filtros" role="group" aria-label="Filtrar precios">
        {FILTROS.map(([id, texto]) => (
          <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>
            {texto} ({filas.filter((f) => f.estado === id).length})
          </button>
        ))}
      </div>

      {aviso && <p className={`${aviso.mal ? "ui-mensaje-mal" : "ui-mensaje-ok"} admin-aviso`} role={aviso.mal ? "alert" : "status"}>{aviso.texto}</p>}

      {visibles.length === 0 ? (
        <div className="admin-vacio">
          <Tags size={40} aria-hidden="true" />
          <h2>No hay cartas en esta lista</h2>
        </div>
      ) : (
        <div className="precios">
          {filtro === "aprobar" && visibles.length > 1 && (
            <div className="precios-todos">
              <Boton variante="secundario" disabled={ocupado} onClick={() => aprobar(visibles)}>Aprobar los {visibles.length}</Boton>
            </div>
          )}
          <ul>
            {visibles.map((f) => (
              <Fila key={f.carta_id} f={f} ocupado={ocupado} onAprobar={() => aprobar([f])} onElegir={(o) => elegir(f, o)} onFijar={(si) => fijar(f, si)} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Reglas({ config, ocupado, onGuardar }) {
  const [activo, setActivo] = useState(config.activo);
  const [tasa, setTasa] = useState(String(config.tasa));
  const [ganancia, setGanancia] = useState(String(config.ganancia));

  return (
    <form
      className="precios-reglas"
      onSubmit={(e) => {
        e.preventDefault();
        onGuardar({ activo, tasa: Number(tasa), ganancia: Number(ganancia) });
      }}
    >
      <Campo etiqueta="Valor del dólar (COP)" type="number" min="500" max="20000" step="any" required value={tasa} onChange={(e) => setTasa(e.target.value)} />
      <Campo etiqueta="Ganancia (%)" type="number" min="-50" max="200" step="any" required value={ganancia} onChange={(e) => setGanancia(e.target.value)} />
      <Casilla checked={activo} onChange={(e) => setActivo(e.target.checked)}>
        Cambiar solos los precios que varíen hasta {config.limite}%. Los demás esperan tu aprobación.
      </Casilla>
      <Boton type="submit" disabled={ocupado}>Guardar</Boton>
    </form>
  );
}

function Fila({ f, ocupado, onAprobar, onElegir, onFijar }) {
  const c = f.cartas;
  const cambio = f.propuesto != null && c.precio > 0 ? Math.round(((f.propuesto - c.precio) / c.precio) * 100) : null;

  return (
    <li>
      {c.imagen && <img src={imagenLiviana(c.imagen)} alt="" loading="lazy" />}
      <div className="precios-carta">
        <h2>{c.nombre}</h2>
        <p>{[c.expansion, c.condicion, f.version && nombreVersion(f.version)].filter(Boolean).join(", ")}</p>
      </div>

      <dl>
        <div><dt>Tu precio</dt><dd>{pesos(c.precio)}</dd></div>
        {f.version && f.propuesto != null && f.estado !== "al_dia" && (
          <div>
            <dt>TCGplayer {dolares(f.usd)}</dt>
            <dd>
              {pesos(f.propuesto)}
              {cambio !== null && cambio !== 0 && Math.abs(cambio) < 1000 && <span>{cambio > 0 ? "sube" : "baja"} {Math.abs(cambio)}%</span>}
            </dd>
          </div>
        )}
      </dl>

      <div className="precios-acciones">
        {f.estado === "elegir" && [...f.opciones].sort((a, b) => a.usd - b.usd).map((o) => (
          <Boton key={`${o.producto}-${o.version}`} variante="secundario" disabled={ocupado} aria-label={`${c.nombre}: es ${nombreVersion(o.version)}`} onClick={() => onElegir(o)}>
            {nombreVersion(o.version)} {dolares(o.usd)}
          </Boton>
        ))}
        {f.estado === "aprobar" && <Boton disabled={ocupado} aria-label={`Aprobar ${pesos(f.propuesto)} para ${c.nombre}`} onClick={onAprobar}>Aprobar</Boton>}
        {f.estado === "fijo"
          ? <Boton variante="secundario" disabled={ocupado} aria-label={`Seguir a TCGplayer: ${c.nombre}`} onClick={() => onFijar(false)}>Seguir a TCGplayer</Boton>
          : f.estado !== "elegir" && <Boton variante="secundario" disabled={ocupado} aria-label={`Dejar fijo: ${c.nombre}`} onClick={() => onFijar(true)}>Dejar fijo</Boton>}
      </div>
    </li>
  );
}
