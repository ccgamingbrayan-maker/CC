-- profiles: cada usuario ve y edita solo lo suyo; el admin ve y edita todo
drop policy "Perfiles públicos para lectura"      on public.profiles;
drop policy "Usuarios editan su propio perfil"    on public.profiles;
create policy profiles_admin_todo on public.profiles for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy profiles_ver_propio on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_insertar_propio on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_editar_propio on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
