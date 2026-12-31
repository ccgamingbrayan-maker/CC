-- Permisos mínimos. No borra datos.

-- 1) Nadie sin permiso puede listar los archivos. Las fotos se siguen viendo por su enlace (buckets públicos).
alter policy fotos_jugadores_lectura on storage.objects to authenticated
  using (bucket_id = 'fotos-jugadores' and (select public.es_admin()));
alter policy fotos_cartas_lectura on storage.objects to authenticated
  using (bucket_id = 'fotos-cartas' and (select public.es_admin()));
update storage.buckets set file_size_limit = 10485760, allowed_mime_types = array['image/*'] where id = 'fotos-jugadores';

-- 2) Los visitantes sin cuenta solo leen el catálogo.
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
revoke select on public.jugadores, public.jugadores_saldo, public.jugadores_coins, public.cuenta_movimientos,
  public.prestamos, public.torneos, public.torneo_inscripciones, public.torneo_participantes,
  public.catalogo_premios, public.prizewall_canjes, public.reparto_items, public.reparto_productos from anon;

-- 3) El carrito solo se llena con agregar_al_carrito(), que revisa el stock.
revoke insert, update on public.carrito from authenticated;

-- 4) En los mensajes solo se puede cambiar si está leído.
revoke update on public.notificaciones from authenticated;
grant update (leido) on public.notificaciones to authenticated;

-- 5) Una sola regla de administrador: es_admin().
drop policy "admin actualiza cartas" on public.cartas;
drop policy "admin elimina cartas" on public.cartas;
alter policy cartas_escritura_admin on public.cartas using ((select public.es_admin())) with check ((select public.es_admin()));
alter policy accesorios_escritura_admin on public.accesorios using ((select public.es_admin())) with check ((select public.es_admin()));
alter policy "admin elimina wishlist de cartas" on public.wishlist using ((select public.es_admin()));
alter policy juegos_admin_insert on public.juegos to authenticated with check ((select public.es_admin()));
alter policy expansiones_admin_insert on public.expansiones to authenticated with check ((select public.es_admin()));

-- 6) Reglas de "solo lo mío": se calculan una vez por consulta.
do $$
declare p record;
begin
  for p in select * from pg_policies where schemaname = 'public'
      and tablename in ('carrito', 'wishlist', 'coleccion_usuario', 'decks_usuario')
      and (qual = '(auth.uid() = user_id)' or with_check = '(auth.uid() = user_id)') loop
    execute format('alter policy %I on public.%I to authenticated', p.policyname, p.tablename)
      || case when p.qual is not null then ' using ((select auth.uid()) = user_id)' else '' end
      || case when p.with_check is not null then ' with check ((select auth.uid()) = user_id)' else '' end;
  end loop;
end $$;

-- 7) Lo que se cree en adelante nace cerrado para los visitantes.
alter default privileges in schema public revoke insert, update, delete, truncate, references, trigger on tables from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;
alter default privileges in schema public revoke execute on functions from anon;
alter default privileges revoke execute on functions from public;
