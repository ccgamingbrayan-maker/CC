-- torneos: solo el admin (la tabla guarda correos y telefonos de jugadores dentro de "participantes")
drop policy "Gestionar torneos (Admin o autenticado)" on public.torneos;
drop policy "Torneos públicos para lectura"           on public.torneos;
create policy torneos_admin_todo on public.torneos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
