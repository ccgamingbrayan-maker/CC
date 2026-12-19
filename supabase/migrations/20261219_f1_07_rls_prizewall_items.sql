drop policy "Gestion prizewall_items"        on public.prizewall_items;
drop policy "Lectura publica prizewall_items" on public.prizewall_items;
create policy prizewall_items_lectura on public.prizewall_items for select to anon, authenticated using (true);
create policy prizewall_items_admin_todo on public.prizewall_items for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
