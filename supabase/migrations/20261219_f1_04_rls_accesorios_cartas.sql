-- accesorios: quitar escritura anonima y la lectura duplicada. Quedan: lectura publica + escritura admin
drop policy "actualizar accesorios"       on public.accesorios;
drop policy "insertar accesorios"         on public.accesorios;
drop policy "lectura publica accesorios"  on public.accesorios;
-- cartas: quitar insercion anonima "temporal" y la lectura duplicada
drop policy "Insertar cartas (temporal)"  on public.cartas;
drop policy "Lectura publica de cartas"   on public.cartas;
