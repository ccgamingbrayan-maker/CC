-- current_date usa la hora de Londres: después de las 7 p. m. en Colombia guardaba el día siguiente.
alter table public.prestamos alter column fecha_prestamo set default ((now() at time zone 'America/Bogota')::date);
