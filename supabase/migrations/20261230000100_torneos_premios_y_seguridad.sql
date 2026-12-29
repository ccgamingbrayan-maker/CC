-- Torneos, premios y seguridad. No borra datos existentes.

-- ---------------------------------------------------------------------------
-- 1. Carrito: impedir cantidades negativas (bajaban el total del pedido)
-- ---------------------------------------------------------------------------
alter table public.carrito
  add constraint carrito_cantidad_positiva check (cantidad > 0);

-- ---------------------------------------------------------------------------
-- 2. Cuentas nuevas: solo se unen a una ficha existente por correo.
--    El nickname es público y cualquiera podía escribir el de otra persona.
-- ---------------------------------------------------------------------------
create or replace function public.crear_jugador_desde_perfil()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if exists (select 1 from public.jugadores where user_id = new.id) then
    return new;
  end if;

  update public.jugadores set user_id = new.id
  where id = (
    select id from public.jugadores
    where user_id is null
      and new.email is not null
      and lower(email) = lower(new.email)
    order by creado_en limit 1
  );

  if not found then
    -- Si el nickname o el Bandai ID ya son de otra ficha no se crea ni se une nada:
    -- el admin la vincula escribiendo el correo de la cuenta en la ficha del cliente.
    insert into public.jugadores (user_id, nombre, nickname, bandai_id, email, telefono)
    values (new.id, coalesce(nullif(new.nombre, ''), new.nickname, new.email, 'Cliente'),
            nullif(new.nickname, ''), nullif(new.bandai_id, ''), new.email, nullif(new.telefono, ''))
    on conflict do nothing;
  end if;
  return new;
exception when others then
  raise warning 'crear_jugador_desde_perfil: %', sqlerrm;
  return new;
end $function$;

-- ---------------------------------------------------------------------------
-- 3. Perfil propio: el cliente no puede cambiar rol, correo ni notas del admin
-- ---------------------------------------------------------------------------
create or replace function public.proteger_rol_profiles()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
begin
  if coalesce(auth.role(),'') in ('anon','authenticated') and not public.es_admin() then
    if tg_op = 'INSERT' then
      new.rol := 'cliente';
      new.email := auth.jwt() ->> 'email';
      new.notas_admin := null;
    else
      if new.rol is distinct from old.rol then
        raise exception 'No puedes cambiar tu rol';
      end if;
      new.email := old.email;
      new.notas_admin := old.notas_admin;
    end if;
  end if;
  return new;
end $function$;

-- Notas privadas en una tabla que solo ve el admin (el cliente puede leer su
-- propia fila de profiles y de jugadores, así que ahí no son privadas).
create table if not exists public.jugadores_notas (
  jugador_id uuid primary key references public.jugadores(id) on delete cascade,
  notas text not null,
  actualizado_en timestamptz not null default now()
);
alter table public.jugadores_notas enable row level security;
revoke all on public.jugadores_notas from anon;
grant select, insert, update, delete on public.jugadores_notas to authenticated;
create policy jugadores_notas_solo_admin on public.jugadores_notas
  for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- ---------------------------------------------------------------------------
-- 4. Inventario de premios: no descuenta si falta stock y al revertir devuelve
--    exactamente lo que se descontó
-- ---------------------------------------------------------------------------
alter table public.torneos add column if not exists stock_descontado_detalle jsonb;

create or replace function public.ajustar_stock_premios_torneo(p_torneo text, p_revertir boolean default false)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_t public.torneos;
  v_inscritos integer;
  v_necesario jsonb;
  v_fila record;
  v_stock integer;
  v_nombre text;
  v_n integer := 0;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;

  select * into v_t from public.torneos where id = p_torneo for update;
  if not found then raise exception 'Torneo no encontrado'; end if;
  if p_revertir and not v_t.stock_premios_descontado then
    raise exception 'El stock de este torneo no estaba descontado';
  end if;
  if not p_revertir and v_t.stock_premios_descontado then
    raise exception 'El stock de este torneo ya fue descontado';
  end if;

  if p_revertir and v_t.stock_descontado_detalle is not null then
    v_necesario := v_t.stock_descontado_detalle;
  else
    select count(*) into v_inscritos from public.torneo_inscripciones where torneo_id = p_torneo;
    select jsonb_object_agg(q.id, q.cantidad) into v_necesario
    from (
      select coalesce(nullif(x->>'catalogoId', ''), x->>'id') as id,
             sum(greatest(0, coalesce((x->>'cantidad')::integer, 1))
                 * case when lower(btrim(coalesce(x->>'puesto', ''))) in ('todos','participacion','participante')
                        then v_inscritos else 1 end)::integer as cantidad
      from jsonb_array_elements(coalesce(v_t.productos_premios, '[]'::jsonb)) x
      group by 1
    ) q
    where q.id is not null and q.cantidad > 0;
  end if;

  if v_necesario is null and not p_revertir then
    raise exception 'Primero reparte y guarda los premios del torneo';
  end if;

  for v_fila in
    select key as id, value::integer as cantidad
    from jsonb_each_text(coalesce(v_necesario, '{}'::jsonb)) order by key
  loop
    select stock, nombre into v_stock, v_nombre
      from public.catalogo_premios where id = v_fila.id for update;
    if not found then
      if p_revertir then continue; end if;
      raise exception 'Un premio de este torneo ya no existe en el catálogo. Vuelve a repartir la premiación';
    end if;
    if not p_revertir and v_stock < v_fila.cantidad then
      raise exception 'Stock insuficiente de %: se necesitan % y hay %', v_nombre, v_fila.cantidad, v_stock;
    end if;
    update public.catalogo_premios
       set stock = stock + case when p_revertir then v_fila.cantidad else -v_fila.cantidad end,
           actualizado_en = now()
     where id = v_fila.id;
    v_n := v_n + 1;
  end loop;

  update public.torneos
     set stock_premios_descontado = not p_revertir,
         stock_descontado_detalle = case when p_revertir then null else v_necesario end,
         fecha_descuento_stock = case when p_revertir then null else now() end
   where id = p_torneo;

  return v_n;
end $function$;

-- ---------------------------------------------------------------------------
-- 5. Guardar el reparto completo en una sola operación (todo o nada)
-- ---------------------------------------------------------------------------
create or replace function public.guardar_reparto_torneo(
  p_torneo text, p_productos jsonb, p_base text, p_saldo bigint, p_premios jsonb)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_t public.torneos;
  v_total integer;
  v_actualizados integer;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;

  select * into v_t from public.torneos where id = p_torneo for update;
  if not found then raise exception 'Torneo no encontrado'; end if;
  if v_t.stock_premios_descontado then
    raise exception 'Revierte el descuento de inventario antes de cambiar la premiación.';
  end if;

  update public.torneos
     set productos_premios = coalesce(p_productos, '[]'::jsonb),
         producto_base_premio_id = nullif(p_base, ''),
         ganador_rifa = null,
         actualizado_en = now()
   where id = p_torneo;

  update public.torneo_inscripciones i
     set premio_ganado = nullif(x->>'premio', ''),
         productos_premios = coalesce(x->'productos', '[]'::jsonb)
    from jsonb_array_elements(coalesce(p_premios, '[]'::jsonb)) x
   where i.torneo_id = p_torneo and i.id::text = x->>'inscripcion';
  get diagnostics v_actualizados = row_count;

  select count(*) into v_total from public.torneo_inscripciones where torneo_id = p_torneo;
  if v_actualizados <> v_total then
    raise exception 'La lista de jugadores cambió. Cierra y vuelve a abrir el torneo antes de repartir.';
  end if;

  insert into public.caja_saldos_torneos (torneo_id, nombre_torneo, fecha_torneo, monto_cop, actualizado_en)
  values (p_torneo, v_t.nombre, (v_t.fecha at time zone 'America/Bogota')::date, greatest(p_saldo, 0), now())
  on conflict (torneo_id) do update
    set nombre_torneo = excluded.nombre_torneo,
        fecha_torneo = excluded.fecha_torneo,
        monto_cop = excluded.monto_cop,
        actualizado_en = now();
end $function$;

-- ---------------------------------------------------------------------------
-- 6. Quitar un jugador: también anula su cobro y sus pagos de ese torneo
-- ---------------------------------------------------------------------------
create or replace function public.quitar_jugador_torneo(p_inscripcion uuid)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_i public.torneo_inscripciones;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  select * into v_i from public.torneo_inscripciones where id = p_inscripcion for update;
  if not found then raise exception 'El jugador ya no está en este torneo'; end if;

  update public.cuenta_movimientos
     set anulado = true,
         descripcion = coalesce(descripcion, '') || ' [retirado del torneo]'
   where torneo_id = v_i.torneo_id and jugador_id = v_i.jugador_id and not anulado;
  update public.torneos set ganador_rifa = null
   where id = v_i.torneo_id and ganador_rifa = v_i.jugador_id;
  delete from public.torneo_inscripciones where id = p_inscripcion;
end $function$;

-- ---------------------------------------------------------------------------
-- 7. Eliminar torneo: su saldo tampoco debe quedar sumando en la caja
-- ---------------------------------------------------------------------------
create or replace function public.eliminar_torneo_completo(p_torneo text)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_t public.torneos;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;

  select * into v_t from public.torneos where id = p_torneo for update;
  if not found then raise exception 'Torneo no encontrado'; end if;

  if v_t.stock_premios_descontado then
    perform public.ajustar_stock_premios_torneo(p_torneo, true);
  end if;

  update public.cuenta_movimientos
     set anulado = true,
         descripcion = coalesce(descripcion, '') || ' [torneo eliminado: ' || v_t.nombre || ']'
   where torneo_id = p_torneo and coalesce(anulado, false) = false;

  delete from public.caja_saldos_torneos where torneo_id = p_torneo;
  delete from public.torneo_inscripciones where torneo_id = p_torneo;
  delete from public.torneos where id = p_torneo;
end $function$;

-- ---------------------------------------------------------------------------
-- 8. Si cambia el costo de un torneo, se actualiza lo que se cobró por él
-- ---------------------------------------------------------------------------
create or replace function public.actualizar_cargos_por_costo()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.costo_inscripcion > 0 then
    update public.cuenta_movimientos set monto = new.costo_inscripcion
     where torneo_id = new.id and tipo = 'cargo_torneo' and not anulado;
    insert into public.cuenta_movimientos (jugador_id, tipo, monto, descripcion, torneo_id)
    select i.jugador_id, 'cargo_torneo', new.costo_inscripcion, 'Inscripción ' || new.nombre, new.id
      from public.torneo_inscripciones i
     where i.torneo_id = new.id
       and not exists (
         select 1 from public.cuenta_movimientos m
          where m.torneo_id = new.id and m.jugador_id = i.jugador_id
            and m.tipo = 'cargo_torneo' and not m.anulado);
  else
    update public.cuenta_movimientos set anulado = true
     where torneo_id = new.id and tipo = 'cargo_torneo' and not anulado;
  end if;
  return new;
end $function$;

create trigger trg_actualizar_cargos_por_costo
  after update of costo_inscripcion on public.torneos
  for each row when (old.costo_inscripcion is distinct from new.costo_inscripcion)
  execute function public.actualizar_cargos_por_costo();

-- ---------------------------------------------------------------------------
-- 9. Venta a cuenta: stock y cobro en una sola operación
-- ---------------------------------------------------------------------------
create or replace function public.vender_item_a_cuenta(
  p_jugador uuid, p_item_tipo text, p_item_id bigint, p_monto numeric,
  p_descripcion text, p_fecha_promesa date default null)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  if p_item_tipo = 'carta' then
    update public.cartas set stock = stock - 1 where id = p_item_id and stock >= 1;
  elsif p_item_tipo = 'accesorio' then
    update public.accesorios set stock = stock - 1 where id = p_item_id and stock >= 1;
  else
    raise exception 'Tipo de producto inválido';
  end if;
  if not found then raise exception 'No hay stock suficiente de este producto'; end if;

  insert into public.cuenta_movimientos
    (jugador_id, tipo, monto, descripcion, item_tipo, item_id, cantidad, fecha_promesa)
  values (p_jugador, 'cargo_venta', p_monto, p_descripcion, p_item_tipo, p_item_id::text, 1, p_fecha_promesa);
end $function$;

-- ---------------------------------------------------------------------------
-- 10. Permisos: solo una sesión iniciada puede llamar a las funciones nuevas,
--     y cada una comprueba además que sea el admin
-- ---------------------------------------------------------------------------
revoke execute on function public.guardar_reparto_torneo(text, jsonb, text, bigint, jsonb) from public, anon;
revoke execute on function public.quitar_jugador_torneo(uuid) from public, anon;
revoke execute on function public.vender_item_a_cuenta(uuid, text, bigint, numeric, text, date) from public, anon;
revoke execute on function public.actualizar_cargos_por_costo() from public, anon, authenticated;
grant execute on function public.guardar_reparto_torneo(text, jsonb, text, bigint, jsonb) to authenticated;
grant execute on function public.quitar_jugador_torneo(uuid) to authenticated;
grant execute on function public.vender_item_a_cuenta(uuid, text, bigint, numeric, text, date) to authenticated;
