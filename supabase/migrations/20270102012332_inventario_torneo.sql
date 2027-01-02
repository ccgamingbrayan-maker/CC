-- Une un producto de la tienda con su versión para torneo (catalogo_premios), que tiene otra cantidad y otro precio.
create table public.inventario_torneo (
  premio_id text primary key references public.catalogo_premios (id) on delete cascade,
  inventario_id bigint not null unique references public.inventario (id) on delete cascade,
  -- Cuántas unidades de torneo salen de una de venta: 1 caja = 24 sobres.
  unidades integer not null default 1 check (unidades between 1 and 1000),
  -- Cantidad que siempre quieres tener lista para torneo. 0: sin aviso.
  fijo integer not null default 0 check (fijo between 0 and 100000)
);

alter table public.inventario_torneo enable row level security;
revoke all on public.inventario_torneo from public, anon, authenticated;
grant select, insert, update, delete on public.inventario_torneo to authenticated;
create policy inventario_torneo_admin on public.inventario_torneo for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Deja la cantidad de venta y la de torneo en una sola operación, y crea el vínculo si no existe.
-- p_nuevo: { nombre, juego, categoria, imagen } para crear el producto de torneo con id p_premio.
create function public.repartir_venta_torneo(
  p_tipo text, p_id bigint, p_premio text, p_nuevo jsonb, p_unidades integer, p_fijo integer, p_precio numeric,
  p_venta integer, p_venta_vista integer, p_torneo integer, p_torneo_visto integer
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_venta bigint; v_torneo integer; v_inv bigint;
begin
  if not public.es_admin() then raise exception 'Solo el administrador puede cambiar el inventario.' using errcode = '42501'; end if;
  if p_venta is null or p_venta < 0 or p_torneo is null or p_torneo < 0 or p_precio is null or p_precio < 0 then
    raise exception 'Revisa las cantidades y el precio.';
  end if;

  if p_tipo = 'carta' then select stock into v_venta from cartas where id = p_id for update;
  elsif p_tipo = 'accesorio' then select stock into v_venta from accesorios where id = p_id for update;
  elsif p_tipo = 'propio' then select cantidad into v_venta from inventario where id = p_id and nombre is not null for update;
  else raise exception 'Tipo de producto desconocido.'; end if;
  if not found then raise exception 'Ese producto ya no está en el inventario.'; end if;

  if p_nuevo is not null then
    insert into catalogo_premios (id, nombre, juego, categoria, imagen, stock, valor_cop, divisible)
      values (p_premio, btrim(p_nuevo ->> 'nombre'), p_nuevo ->> 'juego', p_nuevo ->> 'categoria', p_nuevo ->> 'imagen', 0, p_precio, false);
  end if;
  select stock into v_torneo from catalogo_premios where id = p_premio for update;
  if not found then raise exception 'Ese producto ya no está en el catálogo de torneos.'; end if;

  if v_venta is distinct from p_venta_vista or v_torneo is distinct from p_torneo_visto then
    raise exception 'Las cantidades cambiaron: ahora hay % para venta y % para torneo. Revisa y guarda de nuevo.', coalesce(v_venta, 0), v_torneo;
  end if;

  if p_tipo = 'carta' then
    if p_venta is distinct from v_venta then update cartas set stock = p_venta where id = p_id; end if;
    insert into inventario (carta_id, contado_en) values (p_id, now())
      on conflict (carta_id) do update set contado_en = excluded.contado_en returning id into v_inv;
  elsif p_tipo = 'accesorio' then
    if p_venta is distinct from v_venta then update accesorios set stock = p_venta where id = p_id; end if;
    insert into inventario (accesorio_id, contado_en) values (p_id, now())
      on conflict (accesorio_id) do update set contado_en = excluded.contado_en returning id into v_inv;
  else
    update inventario set cantidad = p_venta, contado_en = now() where id = p_id returning id into v_inv;
  end if;
  update catalogo_premios set stock = p_torneo, valor_cop = p_precio, actualizado_en = now() where id = p_premio;

  if exists (select 1 from inventario_torneo where premio_id = p_premio and inventario_id <> v_inv) then
    raise exception 'Ese producto de torneo ya está unido a otro del inventario.';
  end if;
  delete from inventario_torneo where inventario_id = v_inv;
  insert into inventario_torneo (premio_id, inventario_id, unidades, fijo) values (p_premio, v_inv, p_unidades, p_fijo);
end $$;

revoke execute on function public.repartir_venta_torneo(text, bigint, text, jsonb, integer, integer, numeric, integer, integer, integer, integer) from public, anon;
grant execute on function public.repartir_venta_torneo(text, bigint, text, jsonb, integer, integer, numeric, integer, integer, integer, integer) to authenticated;
