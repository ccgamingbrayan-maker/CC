-- 01. Funcion es_admin (mismo criterio que las politicas actuales: correo en el token)
create or replace function public.es_admin()
returns boolean language sql stable
set search_path = public, pg_temp
as $$ select lower(coalesce(auth.jwt() ->> 'email','')) = 'ccgamingbrayan@gmail.com' $$;
revoke execute on function public.es_admin() from public;
grant execute on function public.es_admin() to anon, authenticated;

-- 02. Funciones que no deben ser publicas
revoke execute on function public.confirmar_pago_pedido(bigint,text,text) from public, anon, authenticated;
revoke execute on function public.descontar_stock(text,bigint,integer)   from public, anon, authenticated;
revoke execute on function public.handle_new_user()                      from public, anon, authenticated;
revoke execute on function public.sync_torneo_participantes()            from public, anon, authenticated;
revoke execute on function public.agregar_al_carrito(text,bigint,integer) from public, anon;
grant  execute on function public.agregar_al_carrito(text,bigint,integer) to authenticated;

-- 03. search_path fijo en todas las SECURITY DEFINER
alter function public.agregar_al_carrito(text,bigint,integer) set search_path = public, pg_temp;
alter function public.confirmar_pago_pedido(bigint,text,text)  set search_path = public, pg_temp;
alter function public.descontar_stock(text,bigint,integer)     set search_path = public, pg_temp;
alter function public.handle_new_user()                        set search_path = public, pg_temp;
alter function public.sync_torneo_participantes()              set search_path = public, pg_temp;
