-- Borra la ficha de un cliente. Se niega si al borrarla se perdería plata o historial real:
-- deudas o pagos vigentes, cartas prestadas o torneos jugados.
-- La cuenta de acceso y los pedidos de la página no se tocan.
create or replace function public.eliminar_cliente(p_jugador uuid)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_saldo numeric;
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;

  -- El bloqueo evita que entre un cobro nuevo mientras se borra.
  perform 1 from public.jugadores where id = p_jugador for update;
  if not found then raise exception 'Este cliente ya no existe.'; end if;

  select coalesce(sum(case when tipo = 'abono' then -monto else monto end), 0) into v_saldo
  from public.cuenta_movimientos where jugador_id = p_jugador and not anulado;
  if v_saldo > 0 then
    raise exception 'No se puede eliminar: todavía te debe plata. Registra el pago o anula la deuda en su cuenta.';
  elsif v_saldo < 0 then
    raise exception 'No se puede eliminar: tiene saldo a favor en su cuenta.';
  end if;
  if exists (select 1 from public.cuenta_movimientos where jugador_id = p_jugador and not anulado) then
    raise exception 'No se puede eliminar: tiene pagos registrados y se perderían de tus cuentas.';
  end if;
  if exists (select 1 from public.prestamos where jugador_id = p_jugador and estado = 'prestada') then
    raise exception 'No se puede eliminar: tiene cartas prestadas sin devolver.';
  end if;
  if exists (select 1 from public.torneo_inscripciones where jugador_id = p_jugador) then
    raise exception 'No se puede eliminar: está inscrito en torneos. Quítalo primero de esos torneos.';
  end if;

  delete from public.cuenta_movimientos where jugador_id = p_jugador;
  delete from public.prestamos where jugador_id = p_jugador;
  delete from public.jugadores where id = p_jugador;
end $function$;

revoke execute on function public.eliminar_cliente(uuid) from public, anon;
grant execute on function public.eliminar_cliente(uuid) to authenticated;
