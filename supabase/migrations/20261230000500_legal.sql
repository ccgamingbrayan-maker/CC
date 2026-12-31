-- Prueba de la autorización de datos y canal de solicitudes con radicado. No borra ni cambia datos existentes.

-- 1) Quién aceptó, qué documento y cuándo (Decreto 1377 de 2013, art. 8).
create table public.autorizaciones (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  documento text not null check (documento in ('datos', 'terminos')),
  version text not null check (char_length(version) between 1 and 20),
  aceptado_en timestamptz not null default now(),
  unique (user_id, documento, version)
);
alter table public.autorizaciones enable row level security;
revoke all on public.autorizaciones from anon, authenticated;
grant select on public.autorizaciones to authenticated;
create policy autorizaciones_lectura on public.autorizaciones for select to authenticated
  using (user_id = (select auth.uid()) or (select public.es_admin()));

create function public.aceptar_documentos(p_version text) returns void
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  insert into public.autorizaciones (user_id, documento, version)
  values (auth.uid(), 'datos', p_version), (auth.uid(), 'terminos', p_version)
  on conflict (user_id, documento, version) do nothing;
end $$;
revoke all on function public.aceptar_documentos(text) from public, anon;
grant execute on function public.aceptar_documentos(text) to authenticated;

-- Al crear la cuenta aún no hay sesión: la autorización llega con los datos del registro.
create function public.guardar_autorizacion_registro() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare v text := left(nullif(btrim(new.raw_user_meta_data ->> 'politica_version'), ''), 20);
begin
  if v is not null then
    insert into public.autorizaciones (user_id, documento, version)
    values (new.id, 'datos', v), (new.id, 'terminos', v) on conflict do nothing;
  end if;
  return new;
end $$;
revoke all on function public.guardar_autorizacion_registro() from public, anon, authenticated;
create trigger on_auth_user_autorizacion after insert on auth.users
  for each row execute function public.guardar_autorizacion_registro();

-- 2) Peticiones, quejas, reclamos, retracto, garantía y datos personales (Ley 1480, art. 50, literal g).
create table public.solicitudes (
  id bigint generated always as identity primary key,
  radicado text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  tipo text not null check (tipo in ('peticion', 'queja', 'retracto', 'garantia', 'reversion', 'datos_consulta', 'datos_reclamo')),
  nombre text not null check (char_length(nombre) between 3 and 120),
  correo text not null check (char_length(correo) between 5 and 160),
  telefono text check (char_length(telefono) <= 20),
  pedido text check (char_length(pedido) <= 20),
  detalle text not null check (char_length(detalle) between 10 and 2000),
  estado text not null default 'recibida' check (estado in ('recibida', 'respondida')),
  respuesta text check (char_length(respuesta) <= 4000),
  respondido_en timestamptz,
  creado_en timestamptz not null default now()
);
create index solicitudes_creado_idx on public.solicitudes (creado_en desc);
create index solicitudes_user_idx on public.solicitudes (user_id);
alter table public.solicitudes enable row level security;
revoke all on public.solicitudes from anon, authenticated;
grant select, update (estado, respuesta, respondido_en) on public.solicitudes to authenticated;
create policy solicitudes_admin_lectura on public.solicitudes for select to authenticated using ((select public.es_admin()));
create policy solicitudes_admin_respuesta on public.solicitudes for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create function public.crear_solicitud(p_tipo text, p_nombre text, p_correo text, p_telefono text, p_pedido text, p_detalle text)
returns text language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_correo text := lower(btrim(coalesce(p_correo, '')));
  v_nombre text := btrim(coalesce(p_nombre, ''));
  v_detalle text := btrim(coalesce(p_detalle, ''));
  v_radicado text;
begin
  if p_tipo is null or p_tipo not in ('peticion', 'queja', 'retracto', 'garantia', 'reversion', 'datos_consulta', 'datos_reclamo') then
    raise exception 'Elige el tipo de solicitud';
  end if;
  if char_length(v_nombre) not between 3 and 120 then raise exception 'Escribe tu nombre completo'; end if;
  if char_length(v_correo) > 160 or v_correo !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Escribe un correo válido'; end if;
  if char_length(v_detalle) not between 10 and 2000 then raise exception 'Cuéntanos un poco más, entre 10 y 2.000 letras'; end if;

  -- Freno contra envíos masivos.
  if (select count(*) from public.solicitudes where correo = v_correo and creado_en > now() - interval '1 hour') >= 5
     or (select count(*) from public.solicitudes where creado_en > now() - interval '1 hour') >= 100 then
    raise exception 'Recibimos muchas solicitudes seguidas. Intenta más tarde o escríbenos por WhatsApp';
  end if;

  v_radicado := to_char(now() at time zone 'America/Bogota', 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.solicitudes (radicado, user_id, tipo, nombre, correo, telefono, pedido, detalle)
  values (v_radicado, auth.uid(), p_tipo, v_nombre, v_correo,
    left(nullif(btrim(p_telefono), ''), 20), left(nullif(btrim(p_pedido), ''), 20), v_detalle);
  return v_radicado;
end $$;

-- Seguimiento: hacen falta el radicado y el correo.
create function public.consultar_solicitud(p_radicado text, p_correo text)
returns table (radicado text, tipo text, estado text, creado_en timestamptz, respuesta text, respondido_en timestamptz)
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select s.radicado, s.tipo, s.estado, s.creado_en, s.respuesta, s.respondido_en
  from public.solicitudes s
  where s.radicado = upper(btrim(p_radicado)) and s.correo = lower(btrim(p_correo))
$$;
revoke all on function public.crear_solicitud(text, text, text, text, text, text), public.consultar_solicitud(text, text) from public;
grant execute on function public.crear_solicitud(text, text, text, text, text, text), public.consultar_solicitud(text, text) to anon, authenticated;
