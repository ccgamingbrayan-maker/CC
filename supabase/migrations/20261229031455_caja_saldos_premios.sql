create table public.caja_saldos_torneos (
  id uuid primary key default gen_random_uuid(),
  torneo_id text unique references public.torneos(id) on delete set null,
  nombre_torneo text not null,
  fecha_torneo date not null,
  monto_cop bigint not null default 0 check (monto_cop >= 0),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

alter table public.caja_saldos_torneos enable row level security;

revoke all on table public.caja_saldos_torneos from public, anon, authenticated;
grant select, insert, update on table public.caja_saldos_torneos to authenticated;

create policy caja_saldos_torneos_solo_admin
  on public.caja_saldos_torneos
  for all
  to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));