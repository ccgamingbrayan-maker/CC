-- Inventario privado. cartas y accesorios los puede leer cualquiera, así que el costo va aquí.
-- Una fila es: el costo de una carta o accesorio publicado, o un producto que todavía no se publica.
create table public.inventario (
  id bigint generated always as identity primary key,
  carta_id bigint unique references public.cartas (id) on delete cascade,
  accesorio_id bigint unique references public.accesorios (id) on delete cascade,
  nombre text check (length(btrim(nombre)) between 1 and 200),
  categoria text,
  imagen text,
  cantidad integer check (cantidad >= 0),
  precio numeric check (precio >= 0),
  costo numeric check (costo >= 0),
  contado_en timestamptz,
  creado_en timestamptz not null default now(),
  constraint inventario_publicado_o_propio check (
    (num_nonnulls(carta_id, accesorio_id) = 1 and num_nonnulls(nombre, categoria, imagen, cantidad, precio) = 0)
    or (num_nonnulls(carta_id, accesorio_id) = 0 and nombre is not null and cantidad is not null)
  )
);

alter table public.inventario enable row level security;
revoke all on public.inventario from public, anon, authenticated;
grant select, insert, update, delete on public.inventario to authenticated;
create policy inventario_admin on public.inventario for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Guarda el conteo de un producto publicado. Solo toca lo que cambió: mover el precio apaga su
-- actualización automática, y el stock pudo bajar por una venta mientras se contaba.
create function public.guardar_conteo(
  p_tipo text, p_id bigint, p_cantidad integer, p_cantidad_vista integer,
  p_precio numeric, p_precio_visto numeric, p_costo numeric
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare v_stock bigint; v_precio numeric;
begin
  if not public.es_admin() then raise exception 'Solo el administrador puede cambiar el inventario.' using errcode = '42501'; end if;
  if p_cantidad is null or p_cantidad < 0 or p_precio < 0 or p_costo < 0 then raise exception 'Revisa la cantidad, el precio y el costo.'; end if;

  if p_tipo = 'carta' then select stock, precio into v_stock, v_precio from cartas where id = p_id for update;
  elsif p_tipo = 'accesorio' then select stock, precio into v_stock, v_precio from accesorios where id = p_id for update;
  else raise exception 'Tipo de producto desconocido.'; end if;
  if not found then raise exception 'Ese producto ya no está en la tienda.'; end if;

  if p_cantidad is distinct from p_cantidad_vista and v_stock is distinct from p_cantidad_vista then
    raise exception 'La cantidad cambió mientras contabas: ahora hay %. Revisa y guarda de nuevo.', coalesce(v_stock, 0);
  end if;
  if p_precio is distinct from p_precio_visto and v_precio is distinct from p_precio_visto then
    raise exception 'El precio cambió mientras contabas. Revisa y guarda de nuevo.';
  end if;

  if p_tipo = 'carta' then
    if p_cantidad is distinct from p_cantidad_vista then update cartas set stock = p_cantidad where id = p_id; end if;
    if p_precio is distinct from p_precio_visto then update cartas set precio = round(p_precio) where id = p_id; end if;
    insert into inventario (carta_id, costo, contado_en) values (p_id, p_costo, now())
      on conflict (carta_id) do update set costo = excluded.costo, contado_en = excluded.contado_en;
  else
    if p_cantidad is distinct from p_cantidad_vista then update accesorios set stock = p_cantidad where id = p_id; end if;
    if p_precio is distinct from p_precio_visto then update accesorios set precio = p_precio where id = p_id; end if;
    insert into inventario (accesorio_id, costo, contado_en) values (p_id, p_costo, now())
      on conflict (accesorio_id) do update set costo = excluded.costo, contado_en = excluded.contado_en;
  end if;
end $$;

-- Pasa un producto privado a la tienda. Sin juego va a accesorios. El costo se queda en privado.
create function public.publicar_inventario(p_id bigint, p_juego bigint, p_expansion text, p_kilos numeric)
returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare v inventario; v_nuevo bigint;
begin
  if not public.es_admin() then raise exception 'Solo el administrador puede publicar.' using errcode = '42501'; end if;
  select * into v from inventario where id = p_id and nombre is not null for update;
  if not found then raise exception 'Ese producto ya se publicó o se borró.'; end if;
  if coalesce(v.precio, 0) <= 0 then raise exception 'Ponle precio antes de publicarlo.'; end if;
  if p_kilos is null or p_kilos <= 0 or p_kilos > 50 then raise exception 'Revisa el peso para el envío.'; end if;

  if p_juego is null then
    insert into accesorios (nombre, precio, stock, imagen, estado, kilos)
      values (v.nombre, v.precio, v.cantidad, v.imagen, 'activo', p_kilos) returning id into v_nuevo;
    update inventario set accesorio_id = v_nuevo, nombre = null, categoria = null, imagen = null, cantidad = null, precio = null where id = p_id;
  else
    insert into cartas (juego_id, nombre, precio, stock, imagen, expansion, kilos)
      values (p_juego, v.nombre, round(v.precio), v.cantidad, v.imagen, nullif(btrim(p_expansion), ''), p_kilos) returning id into v_nuevo;
    update inventario set carta_id = v_nuevo, nombre = null, categoria = null, imagen = null, cantidad = null, precio = null where id = p_id;
  end if;
end $$;

revoke execute on function public.guardar_conteo(text, bigint, integer, integer, numeric, numeric, numeric) from public, anon;
revoke execute on function public.publicar_inventario(bigint, bigint, text, numeric) from public, anon;
grant execute on function public.guardar_conteo(text, bigint, integer, integer, numeric, numeric, numeric) to authenticated;
grant execute on function public.publicar_inventario(bigint, bigint, text, numeric) to authenticated;
