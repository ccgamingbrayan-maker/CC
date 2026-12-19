drop policy "Gestion prizewall_canjes"         on public.prizewall_canjes;
drop policy "Lectura publica prizewall_canjes" on public.prizewall_canjes;
create policy canjes_admin_todo on public.prizewall_canjes for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy canjes_ver_propios on public.prizewall_canjes for select to authenticated
  using (jugador_id = (select auth.uid()));
-- Sin INSERT para clientes: un canje debe validar saldo de CC Coins y stock en el servidor (pendiente de aprobar)
