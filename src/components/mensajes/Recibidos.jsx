import { Check, Inbox, Trash2 } from "lucide-react";
import Cargando from "../Cargando.jsx";
import Boton from "../ui/Boton.jsx";
import Mensaje from "./Mensaje.jsx";

const fechaDe = (f) =>
  f ? new Date(f).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "reciente";

export default function Recibidos({ mensajes, visibles, cargando, sinLeer, filtro, onFiltro, busqueda, onBusqueda, onLeer, onLeerTodos, onEliminar }) {
  if (cargando) return <Cargando texto="Cargando tus mensajes…" />;

  const filtros = [
    ["todas", `Todos (${mensajes.length})`],
    ["sin_leer", `Sin leer (${sinLeer})`],
    ["pedido", "Pedidos"],
    ["torneo", "Torneos"],
    ["general", "Avisos"],
  ];

  return (
    <>
      <div className="ui-filtros" role="group" aria-label="Filtrar mensajes">
        {filtros.map(([id, texto]) => (
          <button key={id} type="button" aria-pressed={filtro === id} onClick={() => onFiltro(id)}>{texto}</button>
        ))}
      </div>
      <div className="mensajes-barra">
        <input type="search" className="ui-control" aria-label="Buscar en tus mensajes" placeholder="Busca en tus mensajes" value={busqueda} onChange={(e) => onBusqueda(e.target.value)} />
        {sinLeer > 0 && (
          <Boton variante="secundario" onClick={onLeerTodos}>
            <Check size={18} aria-hidden="true" /> Marcar todos como leídos
          </Boton>
        )}
      </div>

      {visibles.length === 0 ? (
        <div className="cuenta-panel cuenta-vacia">
          <Inbox size={40} aria-hidden="true" />
          <h2>{mensajes.length === 0 ? "No tienes mensajes" : "Ningún mensaje coincide"}</h2>
          {mensajes.length > 0 && (
            <Boton variante="secundario" onClick={() => { onFiltro("todas"); onBusqueda(""); }}>Ver todos los mensajes</Boton>
          )}
        </div>
      ) : (
        <div className="mensajes-lista">
          {visibles.map((m) => (
            <Mensaje
              key={m.id}
              titulo={m.titulo || m.asunto}
              mensaje={m.mensaje}
              categoria={m.categoria}
              fecha={fechaDe(m.creado_en)}
              sinLeer={!m.leido}
              enlace={m.enlace}
              enlaceTexto={m.enlace_texto}
              onClick={() => { if (!m.leido) onLeer(m.id); }}
            >
              {!m.leido && <Boton variante="texto" onClick={() => onLeer(m.id)}>Marcar como leído</Boton>}
              <Boton variante="texto" icono aria-label={`Eliminar: ${m.titulo || m.asunto}`} title="Eliminar" onClick={() => onEliminar(m.id)}>
                <Trash2 size={18} aria-hidden="true" />
              </Boton>
            </Mensaje>
          ))}
        </div>
      )}
    </>
  );
}
