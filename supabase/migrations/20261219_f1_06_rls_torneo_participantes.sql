drop policy "Gestionar participantes (Admin o autenticado)" on public.torneo_participantes;
drop policy "Participantes públicos para lectura"           on public.torneo_participantes;
create policy participantes_admin_todo on public.torneo_participantes for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy participantes_ver_propio on public.torneo_participantes for select to authenticated
  using (user_id = (select auth.uid()));
-- El cliente puede inscribirse solo a si mismo, sin puntos, wins, coins ni pago marcado
create policy participantes_inscribirse on public.torneo_participantes for insert to authenticated
  with check (user_id = (select auth.uid()) and coalesce(puntos,0)=0 and coalesce(wins,0)=0
              and coalesce(cc_coins,0)=0 and coalesce(monto_pagado,0)=0 and estado_pago = 'pendiente');
