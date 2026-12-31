-- Quita lo que la página ya no usa (tablas vacías, vistas y funciones viejas).
-- Los 34 movimientos anulados de torneos eliminados se borraron en la misma migración.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
begin
  insert into public.profiles (id,email,nombre,nickname,bandai_id,telefono,rol,created_at,updated_at)
  values (new.id,new.email,
    coalesce(new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)),
    nullif(trim(new.raw_user_meta_data->>'nickname'),''),
    nullif(trim(new.raw_user_meta_data->>'bandai_id'),''),
    nullif(trim(new.raw_user_meta_data->>'telefono'),''),
    case when lower(new.email) = 'ccgamingbrayan@gmail.com' then 'admin' else 'cliente' end,
    now(), now())
  on conflict (id) do update set
    email = excluded.email,
    nombre = coalesce(excluded.nombre, public.profiles.nombre),
    nickname = coalesce(excluded.nickname, public.profiles.nickname),
    bandai_id = coalesce(excluded.bandai_id, public.profiles.bandai_id),
    telefono = coalesce(excluded.telefono, public.profiles.telefono),
    updated_at = now();
  return new;
end $function$;

drop trigger if exists trigger_sync_torneo_participantes on public.torneos;
drop table if exists public.torneo_participantes;
drop table if exists public.reparto_items;
drop table if exists public.reparto_productos;
drop function if exists public.sync_torneo_participantes();
drop function if exists public.crear_jugador_desde_participante();
drop function if exists public.descontar_stock(text, bigint, integer);
drop view if exists public.carrito_conteo;
drop view if exists public.wishlist_conteo;
alter table public.torneos drop column if exists participantes;
