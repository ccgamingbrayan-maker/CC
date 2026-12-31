-- Los torneos se llaman OPCC#1, OPCC#2… (One Piece) y RBCC#1, RBCC#2… (Riftbound). El número lo pone la base.
alter table public.torneos alter column costo_inscripcion set default 27000;
alter table public.torneos add column numero integer;

create function public.nombre_torneo(p_juego text, p_numero integer) returns text
language sql immutable set search_path to 'public', 'pg_temp' as $$
  select case when p_juego = 'Riftbound TCG' then 'RBCC#' else 'OPCC#' end || p_numero
$$;

-- Los que ya existen, en orden de creación.
with orden as (
  select id, nombre as antes, public.nombre_torneo(juego, n::integer) as nuevo, n::integer as numero
  from (select id, nombre, juego, row_number() over (partition by juego order by creado_en, id) as n from public.torneos) t
), movimientos as (
  update public.cuenta_movimientos m
     set descripcion = replace(m.descripcion, o.antes, o.nuevo)
    from orden o
   where m.torneo_id = o.id and m.descripcion in ('Inscripción ' || o.antes, 'Pago inscripción ' || o.antes)
), saldos as (
  update public.caja_saldos_torneos s set nombre_torneo = o.nuevo from orden o where s.torneo_id = o.id
)
update public.torneos t set numero = o.numero, nombre = o.nuevo from orden o where t.id = o.id;

alter table public.torneos alter column numero set not null;
create unique index torneos_juego_numero_idx on public.torneos (juego, numero);

create function public.torneos_numerar() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $$
begin
  if tg_op = 'UPDATE' and new.juego = old.juego then
    new.numero := old.numero;
  else
    -- Guardar cambios es un upsert: si el torneo ya existe, este insert termina siendo un update.
    if tg_op = 'INSERT' and exists (select 1 from public.torneos where id = new.id) then
      new.numero := 0;
      return new;
    end if;
    -- De a uno, para que dos torneos creados a la vez no tomen el mismo número.
    perform pg_advisory_xact_lock(hashtext('torneos_numerar'));
    select coalesce(max(numero), 0) + 1 into new.numero from public.torneos where juego = new.juego;
  end if;
  new.nombre := public.nombre_torneo(new.juego, new.numero);
  return new;
end $$;
revoke all on function public.torneos_numerar() from public, anon, authenticated;
revoke all on function public.nombre_torneo(text, integer) from public, anon;
grant execute on function public.nombre_torneo(text, integer) to authenticated;
create trigger torneos_numerar before insert or update on public.torneos
  for each row execute function public.torneos_numerar();
