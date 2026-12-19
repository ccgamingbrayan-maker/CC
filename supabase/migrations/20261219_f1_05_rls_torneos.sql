drop policy "Gestionar torneos (Admin o autenticado)" on public.torneos;
drop policy "Torneos públicos para lectura"           on public.torneos;
create policy torneos_admin_todo on public.torneos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
-- Lectura solo con sesion iniciada (el perfil del cliente muestra sus torneos)
create policy torneos_lectura_autenticados on public.torneos for select to authenticated using (true);
