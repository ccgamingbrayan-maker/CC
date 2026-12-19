drop policy "Gestion de notificaciones (Admin o autor)"      on public.notificaciones;
drop policy "Lectura de notificaciones propias o globales"   on public.notificaciones;
create policy notif_admin_todo on public.notificaciones for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy notif_ver on public.notificaciones for select to authenticated
  using (es_global = true or user_id = (select auth.uid())
         or lower(email) = lower((select auth.jwt() ->> 'email')));
create policy notif_marcar_leida on public.notificaciones for update to authenticated
  using (user_id = (select auth.uid()) or lower(email) = lower((select auth.jwt() ->> 'email')))
  with check (user_id = (select auth.uid()) or lower(email) = lower((select auth.jwt() ->> 'email')));
-- Los clientes solo pueden tocar la columna "leido"
revoke update on public.notificaciones from authenticated;
grant  update (leido) on public.notificaciones to authenticated;
