-- Supabase (safeupdate) rechaza un UPDATE sin WHERE cuando llega por la API. La migración anterior ya quedó corregida;
-- esto arregla las funciones en la base donde se aplicó antes de corregirla. Repetirla no cambia nada.
do $do$
begin
  execute replace(pg_get_functiondef('public.recibir_precios(jsonb,timestamptz,text)'::regprocedure),
    'p_fuente else fuente_en end;', 'p_fuente else fuente_en end where id;');
  execute replace(pg_get_functiondef('public.precios_configurar(boolean,numeric,numeric)'::regprocedure),
    'ganancia = p_ganancia;', 'ganancia = p_ganancia where id;');
end $do$;
