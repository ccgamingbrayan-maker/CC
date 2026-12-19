-- Nadie (salvo el admin o el sistema) puede cambiar o fijar su propio rol
create or replace function public.proteger_rol_profiles()
returns trigger language plpgsql
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(),'') in ('anon','authenticated') and not public.es_admin() then
    if tg_op = 'INSERT' then
      new.rol := 'cliente';
    elsif new.rol is distinct from old.rol then
      raise exception 'No puedes cambiar tu rol';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.proteger_rol_profiles() from public, anon, authenticated;

drop trigger if exists proteger_rol_profiles on public.profiles;
create trigger proteger_rol_profiles before insert or update on public.profiles
for each row execute function public.proteger_rol_profiles();

-- handle_new_user: el rol ya no se toma de lo que mande el usuario al registrarse
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public, pg_temp
as $$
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

  update public.torneo_participantes set user_id = new.id
  where user_id is null and (
    (new.raw_user_meta_data->>'nickname' is not null and lower(nickname) = lower(new.raw_user_meta_data->>'nickname'))
    or (new.raw_user_meta_data->>'bandai_id' is not null and bandai_id = new.raw_user_meta_data->>'bandai_id')
    or lower(email) = lower(new.email));
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
