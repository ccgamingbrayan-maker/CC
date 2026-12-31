-- Precios según TCGplayer: se revisan cada 6 horas. Empieza apagado: propone, pero no cambia ningún precio solo.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table public.precios_config (
  id boolean primary key default true check (id),
  activo boolean not null default false,
  tasa numeric not null default 3500 check (tasa between 500 and 20000),
  ganancia numeric not null default 0 check (ganancia between -50 and 200),
  minimo integer not null default 1000 check (minimo between 100 and 100000),
  limite integer not null default 20 check (limite between 1 and 100),
  fuente_en timestamptz,
  revisado_en timestamptz,
  error text
);
insert into public.precios_config default values;

create table public.precios_cartas (
  carta_id bigint primary key references public.cartas (id) on delete cascade,
  opciones jsonb not null default '[]',
  producto text,
  version text,
  usd numeric,
  propuesto bigint,
  fijo boolean not null default false,
  estado text not null default 'elegir' check (estado in ('elegir', 'aprobar', 'al_dia', 'fijo', 'sin_precio')),
  actualizado_en timestamptz not null default now()
);

create table public.precios_historial (
  id bigint generated always as identity primary key,
  carta_id bigint not null references public.cartas (id) on delete cascade,
  antes bigint,
  despues bigint not null,
  usd numeric not null,
  automatico boolean not null,
  creado_en timestamptz not null default now()
);
create index precios_historial_carta_idx on public.precios_historial (carta_id, creado_en desc);

-- Solo la cuenta de administración los ve; se cambian únicamente con las funciones de abajo.
alter table public.precios_config enable row level security;
alter table public.precios_cartas enable row level security;
alter table public.precios_historial enable row level security;
revoke all on public.precios_config, public.precios_cartas, public.precios_historial from anon, authenticated;
grant select on public.precios_config, public.precios_cartas, public.precios_historial to authenticated;
create policy precios_config_admin on public.precios_config for select to authenticated using ((select public.es_admin()));
create policy precios_cartas_admin on public.precios_cartas for select to authenticated using ((select public.es_admin()));
create policy precios_historial_admin on public.precios_historial for select to authenticated using ((select public.es_admin()));

-- Calcula el precio de una carta y lo aplica si el cambio es pequeño o si fue aprobado.
create function public.evaluar_precio(p_carta bigint, p_aprobado boolean default false) returns text
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  f public.precios_cartas;
  c public.precios_config;
  v_precio bigint;
  v_nuevo bigint;
  v_estado text;
begin
  select * into c from public.precios_config;
  select precio into v_precio from public.cartas where id = p_carta for update;
  select * into f from public.precios_cartas where carta_id = p_carta for update;
  if not found then return null; end if;

  v_nuevo := case when f.usd > 0
    then greatest(c.minimo, round(f.usd * c.tasa * (1 + c.ganancia / 100) / 100) * 100) end;

  if f.fijo then v_estado := 'fijo';
  elsif f.version is null then v_estado := case when jsonb_array_length(f.opciones) > 0 then 'elegir' else 'sin_precio' end;
  elsif v_nuevo is null then v_estado := 'sin_precio';
  elsif v_nuevo = v_precio then v_estado := 'al_dia';
  elsif p_aprobado or (c.activo and v_precio > 0 and abs(v_nuevo - v_precio) <= v_precio * c.limite / 100.0) then
    perform set_config('app.precio_calculado', 'si', true);
    update public.cartas set precio = v_nuevo where id = p_carta;
    perform set_config('app.precio_calculado', '', true);
    insert into public.precios_historial (carta_id, antes, despues, usd, automatico)
    values (p_carta, v_precio, v_nuevo, f.usd, not p_aprobado);
    v_estado := 'al_dia';
  else v_estado := 'aprobar';
  end if;

  update public.precios_cartas set propuesto = v_nuevo, estado = v_estado, actualizado_en = now() where carta_id = p_carta;
  return v_estado;
end $$;
revoke all on function public.evaluar_precio(bigint, boolean) from public, anon, authenticated;

-- La llama el programa que lee los precios. p_filas: [{ carta_id, opciones: [{ producto, version, usd, … }] }]
create function public.recibir_precios(p_filas jsonb, p_fuente timestamptz, p_error text default null) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  x record;
  v_o jsonb;
  n integer := 0;
begin
  for x in
    select a.carta_id, a.opciones, ca.condicion
    from jsonb_to_recordset(p_filas) as a (carta_id bigint, opciones jsonb)
    join public.cartas ca on ca.id = a.carta_id
    order by a.carta_id
  loop
    -- El precio de mercado es de cartas en buen estado: las demás empiezan fijas.
    insert into public.precios_cartas (carta_id, fijo)
    values (x.carta_id, coalesce(x.condicion, 'Near Mint') not ilike 'near mint%')
    on conflict (carta_id) do nothing;

    if jsonb_array_length(x.opciones) = 1 then
      update public.precios_cartas
         set producto = x.opciones -> 0 ->> 'producto', version = x.opciones -> 0 ->> 'version'
       where carta_id = x.carta_id and version is null;
    end if;

    select o into v_o
    from public.precios_cartas p, jsonb_array_elements(x.opciones) o
    where p.carta_id = x.carta_id and o ->> 'producto' = p.producto and o ->> 'version' = p.version;

    update public.precios_cartas set opciones = x.opciones, usd = (v_o ->> 'usd')::numeric where carta_id = x.carta_id;
    v_o := null;
    perform public.evaluar_precio(x.carta_id);
    n := n + 1;
  end loop;

  update public.precios_config
     set revisado_en = now(), error = p_error, fuente_en = case when p_error is null then p_fuente else fuente_en end where id;
  return n;
end $$;
revoke all on function public.recibir_precios(jsonb, timestamptz, text) from public, anon, authenticated;
grant execute on function public.recibir_precios(jsonb, timestamptz, text) to service_role;

-- Acciones de la pantalla Precios
create function public.precio_elegir_version(p_carta bigint, p_producto text, p_version text) returns text
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v_usd numeric;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  select (o ->> 'usd')::numeric into v_usd
  from public.precios_cartas p, jsonb_array_elements(p.opciones) o
  where p.carta_id = p_carta and o ->> 'producto' = p_producto and o ->> 'version' = p_version;
  if v_usd is null then raise exception 'Esa versión ya no está disponible'; end if;
  update public.precios_cartas set producto = p_producto, version = p_version, usd = v_usd where carta_id = p_carta;
  return public.evaluar_precio(p_carta);
end $$;

-- Aprueba solo si el precio propuesto sigue siendo el que se vio en pantalla. Devuelve cuántos cambió.
create function public.precio_aprobar(p_filas jsonb) returns integer
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare x record; n integer := 0;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  for x in
    select p.carta_id from jsonb_to_recordset(p_filas) as a (carta bigint, precio bigint)
    join public.precios_cartas p on p.carta_id = a.carta and p.propuesto = a.precio and p.estado = 'aprobar'
    order by p.carta_id
  loop
    if public.evaluar_precio(x.carta_id, true) = 'al_dia' then n := n + 1; end if;
  end loop;
  return n;
end $$;

create function public.precio_fijar(p_carta bigint, p_fijo boolean) returns text
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  update public.precios_cartas set fijo = p_fijo where carta_id = p_carta;
  return public.evaluar_precio(p_carta);
end $$;

create function public.precios_configurar(p_activo boolean, p_tasa numeric, p_ganancia numeric) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare x record;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  update public.precios_config set activo = p_activo, tasa = p_tasa, ganancia = p_ganancia where id;
  for x in select carta_id from public.precios_cartas order by carta_id loop
    perform public.evaluar_precio(x.carta_id);
  end loop;
end $$;

revoke all on function public.precio_elegir_version(bigint, text, text), public.precio_aprobar(jsonb),
  public.precio_fijar(bigint, boolean), public.precios_configurar(boolean, numeric, numeric) from public, anon;
grant execute on function public.precio_elegir_version(bigint, text, text), public.precio_aprobar(jsonb),
  public.precio_fijar(bigint, boolean), public.precios_configurar(boolean, numeric, numeric) to authenticated;

-- Un precio escrito a mano manda: la carta queda fija hasta que se vuelva a poner en automático.
create function public.fijar_precio_manual() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if coalesce(current_setting('app.precio_calculado', true), '') <> 'si' then
    update public.precios_cartas set fijo = true, estado = 'fijo' where carta_id = new.id;
  end if;
  return new;
end $$;
revoke all on function public.fijar_precio_manual() from public, anon, authenticated;
create trigger cartas_precio_manual after update of precio on public.cartas
  for each row when (old.precio is distinct from new.precio) execute function public.fijar_precio_manual();

-- Cada 6 horas se llama a la función "actualizar-precios" con una clave que solo conoce la base.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'clave_precios');

create function public.clave_precios_valida(p_clave text) returns boolean
language sql stable security definer set search_path to 'pg_temp' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'clave_precios' and decrypted_secret = p_clave)
$$;
revoke all on function public.clave_precios_valida(text) from public, anon, authenticated;
grant execute on function public.clave_precios_valida(text) to service_role;

create function public.pedir_revision_precios() returns bigint
language sql security definer set search_path to 'pg_temp' as $$
  select net.http_post(
    url := 'https://xpaqitzeyfrmhzqawlzz.supabase.co/functions/v1/actualizar-precios',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-clave',
      (select decrypted_secret from vault.decrypted_secrets where name = 'clave_precios')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000)
$$;
revoke all on function public.pedir_revision_precios() from public, anon, authenticated;

-- Hora UTC: 9:30 p. m., 3:30 a. m., 9:30 a. m. y 3:30 p. m. en Colombia (la fuente se renueva hacia las 3 p. m.).
select cron.schedule('precios-cada-6-horas', '30 2,8,14,20 * * *', 'select public.pedir_revision_precios()');
