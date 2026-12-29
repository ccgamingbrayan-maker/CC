import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import Boton from "./ui/Boton.jsx";
import Cajon from "./ui/Cajon.jsx";
import Campo from "./ui/Campo.jsx";

const conPuntos = (n) => (n === "" ? "" : Number(n).toLocaleString("es-CO"));

function Opciones({ nombre, todas, opciones, valor, onCambiar }) {
  return [{ valor: "", texto: todas }, ...opciones].map((o) => (
    <label key={o.valor} className="cat-opcion">
      <input type="radio" name={nombre} checked={valor === o.valor} onChange={() => onCambiar(o.valor)} />
      <span>{o.texto}</span>
      {o.cantidad != null && <small>{o.cantidad}</small>}
    </label>
  ));
}

// Panel de filtros. `seccion` es el filtro que se tocó, para abrirlo justo ahí.
export default function FiltrosProductos({
  seccion, filtros, cambiar, grupos, condiciones, textos, total, hayFiltros, onLimpiar, onCerrar,
}) {
  const [buscaGrupo, setBuscaGrupo] = useState("");
  const buscado = buscaGrupo.trim().toLowerCase();
  const visibles = grupos.filter((g) => g.texto.toLowerCase().includes(buscado));
  const precioAlReves = filtros.min !== "" && filtros.max !== "" && Number(filtros.min) > Number(filtros.max);

  useEffect(() => {
    if (!seccion) return;
    const caja = document.getElementById(`filtro-${seccion}`);
    caja?.scrollIntoView({ block: "start" });
    caja?.querySelector("input")?.focus({ preventScroll: true });
  }, [seccion]);

  const precio = (campo, etiqueta) => (
    <Campo
      etiqueta={etiqueta}
      inputMode="numeric"
      placeholder="$"
      autoComplete="off"
      value={conPuntos(filtros[campo])}
      onChange={(e) => cambiar({ [campo]: e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "") })}
    />
  );

  return (
    <Cajon
      titulo="Filtros"
      className="cat-filtros"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onLimpiar} disabled={!hayFiltros}>Limpiar</Boton>
          <Boton ancho onClick={onCerrar}>Ver {total} {total === 1 ? textos.uno : textos.varios}</Boton>
        </>
      }
    >
      <section className="cat-solo-cel">
        <Campo
          etiqueta="Nombre"
          type="search"
          placeholder={textos.buscar}
          value={filtros.nombre}
          onChange={(e) => cambiar({ nombre: e.target.value })}
        />
      </section>

      <section>
        <h3>Disponibilidad</h3>
        <label className="cat-opcion">
          <input
            type="checkbox"
            checked={filtros.ocultarAgotados}
            onChange={(e) => cambiar({ ocultarAgotados: e.target.checked })}
          />
          <span>{textos.ocultar}</span>
        </label>
      </section>

      <section id="filtro-precio">
        <h3>Precio</h3>
        <div className="cat-precios">
          {precio("min", "Mínimo")}
          {precio("max", "Máximo")}
        </div>
        {precioAlReves && <p className="ui-campo-error" role="alert">El mínimo es mayor que el máximo.</p>}
      </section>

      {grupos.length > 0 && (
        <section id="filtro-grupo">
          <h3>{textos.grupo}</h3>
          {grupos.length > 6 && (
            <div className="cat-busca-grupo">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                className="ui-control"
                placeholder={textos.buscarGrupo}
                aria-label={textos.buscarGrupo}
                value={buscaGrupo}
                onChange={(e) => setBuscaGrupo(e.target.value)}
              />
            </div>
          )}
          <Opciones
            nombre="grupo"
            todas={textos.todosGrupos}
            opciones={visibles}
            valor={filtros.grupo}
            onCambiar={(grupo) => cambiar({ grupo })}
          />
          {visibles.length === 0 && <p className="cat-nota">Ninguno coincide con “{buscaGrupo.trim()}”.</p>}
        </section>
      )}

      {condiciones.length > 0 && (
        <section id="filtro-condicion">
          <h3>Condición</h3>
          <Opciones
            nombre="condicion"
            todas="Cualquier condición"
            opciones={condiciones}
            valor={filtros.condicion}
            onCambiar={(condicion) => cambiar({ condicion })}
          />
        </section>
      )}
    </Cajon>
  );
}
