-- Cupones de descuento. La base calcula y revisa el descuento; la página solo lo muestra.
create table public.cupones (
  id bigint generated always as identity primary key,
  codigo text not null unique check (codigo ~ '^[A-Z0-9]{3,20}$'),
  tipo text not null check (tipo in ('porcentaje', 'valor')),
  valor integer not null check (valor > 0),
  tope integer check (tope > 0),             -- descuento máximo en pesos, solo para porcentajes
  minimo integer not null default 0 check (minimo >= 0),
  usos_max integer check (usos_max > 0),
  uno_por_cliente boolean not null default true,
  vence_el date,                             -- sirve hasta el final de ese día en Colombia
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  check (tipo = 'valor' or valor <= 90)
);
alter table public.cupones enable row level security;
revoke all on public.cupones from anon, authenticated;
grant select, insert, update, delete on public.cupones to authenticated;
create policy cupones_admin on public.cupones for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- total ya tiene restado el descuento. Los usos se cuentan aquí: al cancelar un pedido, el cupón se libera.
alter table public.pedidos
  add column cupon_id bigint references public.cupones (id) on delete restrict,
  add column cupon text,
  add column descuento numeric not null default 0 check (descuento >= 0);
create index pedidos_cupon_idx on public.pedidos (cupon_id) where cupon_id is not null;

create function public.descuento_de_cupon(p_codigo text, p_subtotal numeric, p_uid uuid,
  out cupon_id bigint, out codigo text, out descuento numeric)
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  c public.cupones;
  v_minimo numeric;
begin
  -- Bloquea el cupón para que dos compras a la vez no pasen del límite.
  select * into c from public.cupones q where q.codigo = upper(btrim(p_codigo)) for update;
  if not found or not c.activo then raise exception 'Ese cupón no existe o ya no está disponible'; end if;
  if c.vence_el < (now() at time zone 'America/Bogota')::date then raise exception 'Ese cupón ya venció'; end if;
  if c.usos_max is not null
     and (select count(*) from public.pedidos p where p.cupon_id = c.id and p.estado <> 'cancelado') >= c.usos_max then
    raise exception 'Ese cupón ya se agotó';
  end if;
  if c.uno_por_cliente
     and exists (select 1 from public.pedidos p where p.cupon_id = c.id and p.user_id = p_uid and p.estado <> 'cancelado') then
    raise exception 'Ya usaste ese cupón';
  end if;

  -- Un cupón en pesos nunca deja el pedido en cero.
  v_minimo := greatest(c.minimo, case when c.tipo = 'valor' then c.valor + 1000 else 0 end);
  if p_subtotal < v_minimo then
    raise exception 'Ese cupón es para compras desde $%', replace(to_char(v_minimo, 'FM999,999,999'), ',', '.');
  end if;

  cupon_id := c.id;
  codigo := c.codigo;
  descuento := case when c.tipo = 'valor' then c.valor
    else least(floor(p_subtotal * c.valor / 100), coalesce(c.tope, p_subtotal)) end;
end $$;
revoke all on function public.descuento_de_cupon(text, numeric, uuid) from public, anon, authenticated;

-- Lo que el carrito pagaría con ese cupón.
create function public.revisar_cupon(p_codigo text) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_subtotal numeric;
  d record;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para usar un cupón'; end if;
  select coalesce(sum(k.cantidad * coalesce(c.precio, a.precio)), 0) into v_subtotal
  from public.carrito k
  left join public.cartas c on k.tipo = 'carta' and c.id = k.item_id
  left join public.accesorios a on k.tipo <> 'carta' and a.id = k.item_id
  where k.user_id = auth.uid();
  select * into d from public.descuento_de_cupon(p_codigo, v_subtotal, auth.uid());
  return jsonb_build_object('codigo', d.codigo, 'descuento', d.descuento, 'total', v_subtotal - d.descuento);
end $$;
revoke all on function public.revisar_cupon(text) from public, anon;
grant execute on function public.revisar_cupon(text) to authenticated;

-- Crear pedido: igual que antes, más el cupón y el total que vio el cliente.
drop function public.crear_pedido(text, text, text, text, text, text);
create function public.crear_pedido(p_nombre text, p_telefono text, p_metodo_entrega text, p_ciudad text, p_direccion text, p_notas text,
  p_cupon text default null, p_total numeric default null)
returns public.pedidos
language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid();
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_fila record;
  v_nombre text; v_precio numeric; v_stock bigint; v_imagen text;
  v_dir jsonb := null;
  v_cupon_id bigint; v_cupon text; v_descuento numeric := 0;
  v_pedido public.pedidos;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión para hacer un pedido'; end if;

  p_nombre := btrim(coalesce(p_nombre, ''));
  p_telefono := btrim(coalesce(p_telefono, ''));
  p_ciudad := btrim(coalesce(p_ciudad, ''));
  p_direccion := btrim(coalesce(p_direccion, ''));
  p_notas := nullif(btrim(coalesce(p_notas, '')), '');

  if char_length(p_nombre) not between 3 and 120 then raise exception 'Escribe tu nombre completo'; end if;
  if char_length(p_telefono) not between 7 and 20 then raise exception 'Escribe un teléfono válido'; end if;
  if p_metodo_entrega is null or p_metodo_entrega not in ('tienda','envio') then raise exception 'Método de entrega inválido'; end if;
  if p_notas is not null and char_length(p_notas) > 500 then raise exception 'Las notas son demasiado largas'; end if;
  if p_metodo_entrega = 'envio' then
    if char_length(p_ciudad) not between 2 and 80 or char_length(p_direccion) not between 5 and 200 then
      raise exception 'Completa la ciudad y la dirección de envío';
    end if;
    v_dir := jsonb_build_object('ciudad', p_ciudad, 'direccion', p_direccion);
  end if;

  for v_fila in select tipo, item_id, cantidad from public.carrito where user_id = v_uid order by id loop
    if v_fila.tipo = 'carta' then
      select c.nombre, c.precio, c.stock, c.imagen into v_nombre, v_precio, v_stock, v_imagen
      from public.cartas c where c.id = v_fila.item_id for update;
    else
      select a.nombre, a.precio, a.stock, a.imagen into v_nombre, v_precio, v_stock, v_imagen
      from public.accesorios a where a.id = v_fila.item_id for update;
    end if;
    if not found then raise exception 'Un producto de tu carrito ya no está disponible'; end if;
    if v_precio is null or v_precio <= 0 then raise exception '% no tiene precio disponible', v_nombre; end if;
    if coalesce(v_stock, 0) < v_fila.cantidad then raise exception 'No hay stock suficiente de %', v_nombre; end if;

    if v_fila.tipo = 'carta' then
      update public.cartas set stock = stock - v_fila.cantidad where id = v_fila.item_id;
    else
      update public.accesorios set stock = stock - v_fila.cantidad where id = v_fila.item_id;
    end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'tipo', v_fila.tipo, 'item_id', v_fila.item_id, 'nombre', v_nombre,
      'precio', v_precio, 'cantidad', v_fila.cantidad, 'imagen', coalesce(v_imagen, '')));
    v_total := v_total + v_precio * v_fila.cantidad;
  end loop;

  if jsonb_array_length(v_items) = 0 then raise exception 'Tu carrito está vacío'; end if;

  if btrim(coalesce(p_cupon, '')) <> '' then
    select d.cupon_id, d.codigo, d.descuento into v_cupon_id, v_cupon, v_descuento
    from public.descuento_de_cupon(p_cupon, v_total, v_uid) d;
    v_total := v_total - v_descuento;
  end if;
  if p_total is not null and p_total <> v_total then
    raise exception 'El total cambió. Revísalo y vuelve a hacer el pedido';
  end if;

  insert into public.pedidos (user_id, estado, items, total, metodo_entrega, direccion, nombre_cliente, telefono, notas, metodo_pago, cupon_id, cupon, descuento)
  values (v_uid, 'pendiente', v_items, v_total, p_metodo_entrega, v_dir, p_nombre, p_telefono, p_notas, 'transferencia_bre_b', v_cupon_id, v_cupon, v_descuento)
  returning * into v_pedido;

  delete from public.carrito where user_id = v_uid;
  return v_pedido;
end $function$;
revoke all on function public.crear_pedido(text, text, text, text, text, text, text, numeric) from public, anon;
grant execute on function public.crear_pedido(text, text, text, text, text, text, text, numeric) to authenticated;
