-- Finanzas personales del administrador: una fila por usuario, que solo ve su dueño.
create table public.finanzas (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) < 5000000),
  -- Sube en cada guardado: evita que un equipo borre lo que se anotó en otro.
  revision integer not null default 1 check (revision > 0),
  actualizado_en timestamptz not null default now()
);

alter table public.finanzas enable row level security;

revoke all on public.finanzas from public, anon, authenticated;
grant select on public.finanzas to authenticated;
grant insert (datos, revision), update (datos, revision, actualizado_en) on public.finanzas to authenticated;

create policy finanzas_leer on public.finanzas for select to authenticated
  using ((select auth.uid()) = user_id and (select public.es_admin()));
create policy finanzas_crear on public.finanzas for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.es_admin()));
create policy finanzas_cambiar on public.finanzas for update to authenticated
  using ((select auth.uid()) = user_id and (select public.es_admin()))
  with check ((select auth.uid()) = user_id and (select public.es_admin()));
