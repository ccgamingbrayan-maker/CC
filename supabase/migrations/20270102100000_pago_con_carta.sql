-- Un cliente puede pagar con una carta o un producto: baja su deuda, pero no entra plata.
alter table public.cuenta_movimientos drop constraint if exists cuenta_movimientos_metodo_check;
alter table public.cuenta_movimientos add constraint cuenta_movimientos_metodo_check
  check (metodo in ('efectivo', 'bre_b', 'otro', 'carta'));
