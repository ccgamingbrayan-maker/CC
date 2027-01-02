-- Torneos, cuentas de clientes y Finanzas quedan sincronizados.

-- Marca lo pagado por cada jugador de un torneo. p_pagos: [{ "jugador": uuid, "monto": total pagado }].
-- La primera marca lleva la fecha del torneo; lo que se paga después lleva la fecha en que se marca.
create function public.marcar_pagos_torneo(p_torneo text, p_pagos jsonb)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_t torneos; v_p record; v_cargo boolean; v_actual numeric; v_metodo text; v_primero timestamptz; v_fecha timestamptz; v_meta numeric;
begin
  if not public.es_admin() then raise exception 'Solo el administrador puede marcar pagos.' using errcode = '42501'; end if;
  select * into v_t from torneos where id = p_torneo for update;
  if not found then raise exception 'Torneo no encontrado.'; end if;
  if v_t.costo_inscripcion <= 0 then return; end if;

  for v_p in select (x->>'jugador')::uuid as jugador, (x->>'monto')::numeric as monto from jsonb_array_elements(p_pagos) x loop
    if not exists (select 1 from torneo_inscripciones where torneo_id = p_torneo and jugador_id = v_p.jugador) then
      raise exception 'Ese jugador ya no está en el torneo.';
    end if;
    perform pg_advisory_xact_lock(hashtext('cuenta-' || v_p.jugador));
    v_meta := greatest(0, coalesce(v_p.monto, 0));
    if v_meta > v_t.costo_inscripcion then raise exception 'El pago no puede ser mayor que la inscripción.'; end if;

    select coalesce(bool_or(tipo = 'cargo_torneo'), false),
           coalesce(sum(monto) filter (where tipo = 'abono'), 0),
           (array_agg(metodo order by creado_en desc) filter (where tipo = 'abono'))[1],
           min(creado_en) filter (where tipo = 'abono')
      into v_cargo, v_actual, v_metodo, v_primero
      from cuenta_movimientos where torneo_id = p_torneo and jugador_id = v_p.jugador and not anulado;
    v_fecha := case when v_cargo then now() else least(now(), v_t.fecha) end;

    if not v_cargo then
      insert into cuenta_movimientos (jugador_id, tipo, monto, descripcion, torneo_id, creado_en)
      values (v_p.jugador, 'cargo_torneo', v_t.costo_inscripcion, 'Inscripción ' || v_t.nombre, p_torneo, v_fecha);
    end if;
    if v_meta < v_actual then
      update cuenta_movimientos set anulado = true
       where torneo_id = p_torneo and jugador_id = v_p.jugador and tipo = 'abono' and not anulado;
      v_actual := 0;
      v_fecha := v_primero;
    end if;
    if v_meta > v_actual then
      insert into cuenta_movimientos (jugador_id, tipo, monto, metodo, descripcion, torneo_id, creado_en)
      values (v_p.jugador, 'abono', v_meta - v_actual, case when v_fecha = v_primero then coalesce(v_metodo, 'otro') else 'otro' end,
              'Pago inscripción ' || v_t.nombre, p_torneo, v_fecha);
    end if;
  end loop;
end $$;

-- Un pago hecho en la ficha cubre primero lo más viejo. La parte que paga un torneo queda unida a ese torneo.
create function public.registrar_pago_cliente(p_jugador uuid, p_monto numeric, p_metodo text, p_descripcion text)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_c record; v_resta numeric := p_monto; v_suelto numeric := 0; v_antes numeric; v_pend numeric; v_cubre numeric;
begin
  if not public.es_admin() then raise exception 'Solo el administrador puede registrar pagos.' using errcode = '42501'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'Escribe el valor del pago.'; end if;
  perform pg_advisory_xact_lock(hashtext('cuenta-' || p_jugador));

  -- Pagos anteriores que no son de un torneo: ya cubrieron lo que no es de torneos.
  select coalesce(sum(monto), 0) into v_antes from cuenta_movimientos
   where jugador_id = p_jugador and tipo = 'abono' and torneo_id is null and not anulado;

  for v_c in
    select m.tipo, m.torneo_id, m.monto, t.nombre,
           case when m.torneo_id is null then 0 else coalesce((
             select sum(a.monto) from cuenta_movimientos a
              where a.jugador_id = p_jugador and a.torneo_id = m.torneo_id and a.tipo = 'abono' and not a.anulado), 0) end as pagado
      from cuenta_movimientos m left join torneos t on t.id = m.torneo_id
     where m.jugador_id = p_jugador and m.tipo <> 'abono' and not m.anulado
     order by m.creado_en, m.id
  loop
    exit when v_resta <= 0;
    v_pend := greatest(0, v_c.monto - v_c.pagado);
    if v_c.torneo_id is null then
      v_cubre := least(v_antes, v_pend);
      v_antes := v_antes - v_cubre;
      v_pend := v_pend - v_cubre;
    end if;
    v_cubre := least(v_resta, v_pend);
    continue when v_cubre <= 0;
    v_resta := v_resta - v_cubre;
    if v_c.torneo_id is null then
      v_suelto := v_suelto + v_cubre;
    else
      insert into cuenta_movimientos (jugador_id, tipo, monto, metodo, descripcion, torneo_id)
      values (p_jugador, 'abono', v_cubre, p_metodo, 'Pago inscripción ' || v_c.nombre || coalesce('. ' || nullif(btrim(p_descripcion), ''), ''), v_c.torneo_id);
    end if;
  end loop;

  if v_suelto + v_resta > 0 then
    insert into cuenta_movimientos (jugador_id, tipo, monto, metodo, descripcion)
    values (p_jugador, 'abono', v_suelto + v_resta, p_metodo, coalesce(nullif(btrim(p_descripcion), ''), 'Abono'));
  end if;
end $$;

revoke all on function public.marcar_pagos_torneo(text, jsonb) from public, anon;
revoke all on function public.registrar_pago_cliente(uuid, numeric, text, text) from public, anon;
grant execute on function public.marcar_pagos_torneo(text, jsonb) to authenticated;
grant execute on function public.registrar_pago_cliente(uuid, numeric, text, text) to authenticated;

-- Cambiar el costo corrige lo ya cobrado, pero no le crea deuda a quien falta por marcar.
create or replace function public.actualizar_cargos_por_costo()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if new.costo_inscripcion > 0 then
    update public.cuenta_movimientos set monto = new.costo_inscripcion
     where torneo_id = new.id and tipo = 'cargo_torneo' and not anulado;
  else
    update public.cuenta_movimientos set anulado = true
     where torneo_id = new.id and tipo = 'cargo_torneo' and not anulado;
  end if;
  return new;
end $$;

-- El jugador no ve una deuda mientras no se haya marcado su pago.
create or replace function public.mis_torneos()
returns table(torneo_id text, nombre text, juego text, fecha timestamp with time zone, lugar text, estado text, costo_inscripcion numeric, premios text, participante_id text, deck text, puesto text, premio_ganado text, productos_premios jsonb, monto_pagado numeric, estado_pago text, notas text, puntos integer, wins integer, cc_coins integer)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select t.id, t.nombre, t.juego, t.fecha, t.lugar, t.estado, t.costo_inscripcion, t.premios,
         i.id::text, i.deck, i.puesto, i.premio_ganado, i.productos_premios,
         coalesce(pg.pagado, 0)::numeric,
         case
           when coalesce(pg.pagado, 0) >= coalesce(t.costo_inscripcion, 0) then 'pagado'
           when coalesce(pg.pagado, 0) > 0 then 'abono'
           when coalesce(pg.cobrado, false) then 'debe'
           else 'sin_marcar'
         end,
         i.notas, coalesce(i.puntos, 0)::integer, coalesce(i.wins, 0)::integer, coalesce(i.wins, 0)::integer
  from public.torneo_inscripciones i
  join public.jugadores j on j.id = i.jugador_id
  join public.torneos t on t.id = i.torneo_id
  left join lateral (
    select sum(m.monto) filter (where m.tipo = 'abono') as pagado, bool_or(m.tipo = 'cargo_torneo') as cobrado
    from public.cuenta_movimientos m
    where m.jugador_id = i.jugador_id
      and m.torneo_id = i.torneo_id
      and coalesce(m.anulado, false) = false
  ) pg on true
  where j.user_id = auth.uid()
  order by t.fecha desc
$$;
