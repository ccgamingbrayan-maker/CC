-- Vistas con los permisos de quien consulta
alter view public.carrito_conteo  set (security_invoker = true);
alter view public.wishlist_conteo set (security_invoker = true);

-- Para que "N personas tienen esto en su carrito" siga mostrando el total real
-- (la vista ya solo ve las filas del propio usuario), una funcion que solo devuelve un numero:
create or replace function public.conteo_en_carritos(p_tipo text, p_item_id bigint)
returns integer language sql stable security definer
set search_path = public, pg_temp
as $$ select count(distinct user_id)::integer from public.carrito where tipo = p_tipo and item_id = p_item_id $$;
revoke execute on function public.conteo_en_carritos(text,bigint) from public;
grant  execute on function public.conteo_en_carritos(text,bigint) to anon, authenticated;

-- Indices en llaves foraneas
create index if not exists pedidos_user_id_idx          on public.pedidos (user_id);
create index if not exists prizewall_canjes_item_id_idx    on public.prizewall_canjes (item_id);
create index if not exists prizewall_canjes_jugador_id_idx on public.prizewall_canjes (jugador_id);
create index if not exists wishlist_carta_id_idx        on public.wishlist (carta_id);
