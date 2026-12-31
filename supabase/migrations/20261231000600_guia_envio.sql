-- Transportadora y número de guía de los pedidos con envío.
alter table public.pedidos
  add column if not exists transportadora text,
  add column if not exists guia text;

-- Guarda la guía. Si el pedido estaba pagado, también lo pasa a enviado.
create or replace function public.admin_guardar_guia(p_pedido_id bigint, p_transportadora text, p_guia text)
returns public.pedidos
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_p public.pedidos;
  v_transportadora text := btrim(coalesce(p_transportadora, ''));
  v_guia text := upper(regexp_replace(coalesce(p_guia, ''), '\s', '', 'g'));
begin
  if not public.es_admin() then raise exception 'No autorizado'; end if;
  if v_transportadora = '' or length(v_transportadora) > 40 then raise exception 'Elige la transportadora'; end if;
  if v_guia !~ '^[A-Z0-9-]{4,40}$' then raise exception 'Revisa el número de guía: solo lleva letras, números y guiones'; end if;

  select * into v_p from public.pedidos where id = p_pedido_id for update;
  if not found then raise exception 'Pedido no encontrado'; end if;
  if v_p.metodo_entrega <> 'envio' then raise exception 'Este pedido se recoge en la tienda'; end if;
  if v_p.estado not in ('pagado', 'enviado', 'entregado') then raise exception 'El pedido todavía no está pagado'; end if;

  update public.pedidos
  set transportadora = v_transportadora,
      guia = v_guia,
      estado = case when estado = 'pagado' then 'enviado' else estado end
  where id = p_pedido_id
  returning * into v_p;
  return v_p;
end $function$;
revoke all on function public.admin_guardar_guia(bigint, text, text) from public, anon;
grant execute on function public.admin_guardar_guia(bigint, text, text) to authenticated;
