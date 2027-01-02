-- Une un producto de la tienda con su artículo del prize wall, que tiene otra cantidad y se paga en CC Coins.
create table public.inventario_muro (
  item_id text primary key references public.prizewall_items (id) on delete cascade,
  inventario_id bigint not null unique references public.inventario (id) on delete cascade,
  unidades integer not null default 1 check (unidades between 1 and 1000)
);

alter table public.inventario_muro enable row level security;
revoke all on public.inventario_muro from public, anon, authenticated;
grant select, insert, update, delete on public.inventario_muro to authenticated;
create policy inventario_muro_admin on public.inventario_muro for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- La reemplaza repartir_inventario. Nunca se usó en la página publicada.
drop function public.repartir_venta_torneo(text, bigint, text, jsonb, integer, integer, numeric, integer, integer, integer, integer);

-- Deja en una sola operación lo que va para venta, torneo y prize wall. Un destino en null no se toca.
-- Cada destino: { id, cantidad, vista, unidades, nuevo? }. Torneo lleva además precio y fijo; prize wall, coins y valor.
create function public.repartir_inventario(
  p_tipo text, p_id bigint, p_venta integer, p_venta_vista integer, p_torneo jsonb, p_muro jsonb
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_venta bigint; v_stock integer; v_inv bigint; v_nuevo jsonb;
begin
  if not public.es_admin() then raise exception 'Solo el administrador puede cambiar el inventario.' using errcode = '42501'; end if;
  if p_venta is null or p_venta < 0
    or (p_torneo is not null and (coalesce((p_torneo ->> 'cantidad')::integer, -1) < 0 or coalesce((p_torneo ->> 'precio')::numeric, -1) < 0))
    or (p_muro is not null and (coalesce((p_muro ->> 'cantidad')::integer, -1) < 0 or coalesce((p_muro ->> 'coins')::integer, 0) < 1)) then
    raise exception 'Revisa las cantidades y los precios.';
  end if;

  if p_tipo = 'carta' then select stock into v_venta from cartas where id = p_id for update;
  elsif p_tipo = 'accesorio' then select stock into v_venta from accesorios where id = p_id for update;
  elsif p_tipo = 'propio' then select cantidad into v_venta from inventario where id = p_id and nombre is not null for update;
  else raise exception 'Tipo de producto desconocido.'; end if;
  if not found then raise exception 'Ese producto ya no está en el inventario.'; end if;
  if v_venta is distinct from p_venta_vista then
    raise exception 'La cantidad para venta cambió: ahora hay %. Revisa y guarda de nuevo.', coalesce(v_venta, 0);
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

  if p_torneo is not null then
    v_nuevo := nullif(p_torneo -> 'nuevo', 'null'::jsonb);
    if v_nuevo is not null then
      insert into catalogo_premios (id, nombre, juego, categoria, imagen, stock, valor_cop, divisible)
        values (p_torneo ->> 'id', btrim(v_nuevo ->> 'nombre'), v_nuevo ->> 'juego', v_nuevo ->> 'categoria', v_nuevo ->> 'imagen', 0, 0, false);
    end if;
    select stock into v_stock from catalogo_premios where id = p_torneo ->> 'id' for update;
    if not found then raise exception 'Ese producto de torneo ya no existe.'; end if;
    if v_stock is distinct from (p_torneo ->> 'vista')::integer then
      raise exception 'La cantidad para torneo cambió: ahora hay %. Revisa y guarda de nuevo.', v_stock;
    end if;
    if exists (select 1 from inventario_torneo where premio_id = p_torneo ->> 'id' and inventario_id <> v_inv) then
      raise exception 'Ese producto de torneo ya está unido a otro del inventario.';
    end if;
    update catalogo_premios set stock = (p_torneo ->> 'cantidad')::integer, valor_cop = (p_torneo ->> 'precio')::numeric, actualizado_en = now()
      where id = p_torneo ->> 'id';
    delete from inventario_torneo where inventario_id = v_inv;
    insert into inventario_torneo (premio_id, inventario_id, unidades, fijo)
      values (p_torneo ->> 'id', v_inv, (p_torneo ->> 'unidades')::integer, (p_torneo ->> 'fijo')::integer);
  end if;

  if p_muro is not null then
    v_nuevo := nullif(p_muro -> 'nuevo', 'null'::jsonb);
    if v_nuevo is not null then
      insert into prizewall_items (id, nombre, categoria, imagen, stock, costo_coins, valor_cop, activo)
        values (p_muro ->> 'id', btrim(v_nuevo ->> 'nombre'), v_nuevo ->> 'categoria', v_nuevo ->> 'imagen', 0, 1, 0, true);
    end if;
    select stock into v_stock from prizewall_items where id = p_muro ->> 'id' for update;
    if not found then raise exception 'Ese artículo del prize wall ya no existe.'; end if;
    if v_stock is distinct from (p_muro ->> 'vista')::integer then
      raise exception 'La cantidad para prize wall cambió: ahora hay %. Revisa y guarda de nuevo.', v_stock;
    end if;
    if exists (select 1 from inventario_muro where item_id = p_muro ->> 'id' and inventario_id <> v_inv) then
      raise exception 'Ese artículo del prize wall ya está unido a otro del inventario.';
    end if;
    update prizewall_items set stock = (p_muro ->> 'cantidad')::integer, costo_coins = (p_muro ->> 'coins')::integer,
      valor_cop = (p_muro ->> 'valor')::numeric, actualizado_en = now() where id = p_muro ->> 'id';
    delete from inventario_muro where inventario_id = v_inv;
    insert into inventario_muro (item_id, inventario_id, unidades) values (p_muro ->> 'id', v_inv, (p_muro ->> 'unidades')::integer);
  end if;
end $$;

revoke execute on function public.repartir_inventario(text, bigint, integer, integer, jsonb, jsonb) from public, anon;
grant execute on function public.repartir_inventario(text, bigint, integer, integer, jsonb, jsonb) to authenticated;
