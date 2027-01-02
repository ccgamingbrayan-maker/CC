-- Fiar varias unidades de un producto de la tienda.
drop function public.vender_item_a_cuenta(uuid, text, bigint, numeric, text, date);
create function public.vender_item_a_cuenta(
  p_jugador uuid, p_item_tipo text, p_item_id bigint, p_monto numeric,
  p_descripcion text, p_fecha_promesa date default null, p_cantidad integer default 1)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  if p_cantidad is null or p_cantidad < 1 then raise exception 'La cantidad debe ser 1 o más.'; end if;
  if p_item_tipo = 'carta' then
    update public.cartas set stock = stock - p_cantidad where id = p_item_id and stock >= p_cantidad;
  elsif p_item_tipo = 'accesorio' then
    update public.accesorios set stock = stock - p_cantidad where id = p_item_id and stock >= p_cantidad;
  else
    raise exception 'Tipo de producto inválido';
  end if;
  if not found then raise exception 'No hay suficientes unidades de este producto.'; end if;

  insert into public.cuenta_movimientos
    (jugador_id, tipo, monto, descripcion, item_tipo, item_id, cantidad, fecha_promesa)
  values (p_jugador, 'cargo_venta', p_monto, p_descripcion, p_item_tipo, p_item_id::text, p_cantidad, p_fecha_promesa);
end $function$;
revoke execute on function public.vender_item_a_cuenta(uuid, text, bigint, numeric, text, date, integer) from public, anon;
grant execute on function public.vender_item_a_cuenta(uuid, text, bigint, numeric, text, date, integer) to authenticated;

-- Anular una venta fiada devuelve sus unidades a la tienda.
create function public.devolver_stock_de_cargo()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.item_tipo = 'carta' then
    update public.cartas set stock = stock + coalesce(new.cantidad, 1) where id = new.item_id::bigint;
  else
    update public.accesorios set stock = stock + coalesce(new.cantidad, 1) where id = new.item_id::bigint;
  end if;
  return null;
end $function$;
create trigger trg_devolver_stock_de_cargo
  after update of anulado on public.cuenta_movimientos
  for each row when (new.anulado and not old.anulado and new.tipo = 'cargo_venta'
                     and new.item_id is not null and new.item_tipo in ('carta', 'accesorio'))
  execute function public.devolver_stock_de_cargo();

-- Préstamos enlazados. De la tienda: las unidades salen del stock y vuelven al devolverlas.
-- De la colección: no cambia la cantidad, pero no se puede prestar más de lo que hay.
alter table public.prestamos drop constraint prestamos_item_tipo_check;
alter table public.prestamos add constraint prestamos_item_tipo_check
  check (item_tipo in ('carta', 'accesorio', 'coleccion', 'otro'));

create function public.sacar_item_prestado()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_hay integer;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  if new.item_tipo = 'carta' then
    update public.cartas set stock = stock - new.cantidad where id = new.item_id::bigint and stock >= new.cantidad;
  elsif new.item_tipo = 'accesorio' then
    update public.accesorios set stock = stock - new.cantidad where id = new.item_id::bigint and stock >= new.cantidad;
  elsif new.item_tipo = 'coleccion' then
    select cantidad into v_hay from public.coleccion_usuario
    where id = new.item_id::uuid and user_id = auth.uid() for update;
    if not found then raise exception 'Esa carta ya no está en tu colección.'; end if;
    select v_hay - coalesce(sum(cantidad), 0) into v_hay from public.prestamos
    where item_tipo = 'coleccion' and item_id = new.item_id and estado = 'prestada';
    if v_hay < new.cantidad then raise exception 'No te quedan suficientes de esa carta: ya las prestaste.'; end if;
    return new;
  else
    return new;
  end if;
  if not found then raise exception 'No hay suficientes unidades de este producto.'; end if;
  return new;
end $function$;
create trigger trg_sacar_item_prestado
  before insert on public.prestamos
  for each row when (new.item_id is not null and new.estado = 'prestada')
  execute function public.sacar_item_prestado();

create function public.devolver_item_prestado()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.item_tipo = 'carta' then
    update public.cartas set stock = stock + new.cantidad where id = new.item_id::bigint;
  else
    update public.accesorios set stock = stock + new.cantidad where id = new.item_id::bigint;
  end if;
  return null;
end $function$;
create trigger trg_devolver_item_prestado
  after update of estado on public.prestamos
  for each row when (old.estado = 'prestada' and new.estado = 'devuelta'
                     and new.item_id is not null and new.item_tipo in ('carta', 'accesorio'))
  execute function public.devolver_item_prestado();

revoke execute on function public.devolver_stock_de_cargo(), public.sacar_item_prestado(), public.devolver_item_prestado() from public, anon, authenticated;
