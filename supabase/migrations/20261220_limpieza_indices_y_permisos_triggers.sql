-- Limpieza aplicada en CCShop el 2026-12-20
drop index if exists public.jugadores_bandai_id_uk;
drop index if exists public.jugadores_user_id_uk;

create index if not exists cuenta_movimientos_torneo_id_idx on public.cuenta_movimientos (torneo_id);
create index if not exists prestamos_jugador_id_idx on public.prestamos (jugador_id);
create index if not exists torneo_inscripciones_jugador_id_idx on public.torneo_inscripciones (jugador_id);

revoke execute on function public.crear_jugador_desde_participante() from public, anon, authenticated;
revoke execute on function public.crear_jugador_desde_perfil() from public, anon, authenticated;
