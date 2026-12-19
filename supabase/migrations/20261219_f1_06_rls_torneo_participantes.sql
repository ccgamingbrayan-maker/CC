drop policy "Gestionar participantes (Admin o autenticado)" on public.torneo_participantes;
drop policy "Participantes públicos para lectura"           on public.torneo_participantes;
create policy participantes_admin_todo on public.torneo_participantes for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy participantes_ver_propio on public.torneo_participantes for select to authenticated
  using (user_id = (select auth.uid()));

-- Historial de torneos del jugador conectado: solo sus propias inscripciones + datos publicos del torneo.
-- Nunca devuelve datos de otros jugadores.
create or replace function public.mis_torneos()
returns table (
  torneo_id text, nombre text, juego text, fecha timestamptz, lugar text, estado text,
  costo_inscripcion numeric, premios text,
  participante_id text, deck text, puesto text, premio_ganado text, productos_premios jsonb,
  monto_pagado numeric, estado_pago text, notas text, puntos integer, wins integer, cc_coins integer)
language sql stable security definer
set search_path = public, pg_temp
as $$
  select t.id, t.nombre, t.juego, t.fecha, t.lugar, t.estado, t.costo_inscripcion, t.premios,
         p.id, p.deck, p.puesto, p.premio_ganado, p.productos_premios,
         p.monto_pagado, p.estado_pago, p.notas, p.puntos, p.wins, p.cc_coins
  from public.torneo_participantes p
  join public.torneos t on t.id = p.torneo_id
  where p.user_id = auth.uid()
  order by t.fecha desc
$$;
revoke execute on function public.mis_torneos() from public, anon;
grant  execute on function public.mis_torneos() to authenticated;
