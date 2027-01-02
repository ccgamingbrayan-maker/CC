alter table public.catalogo_premios add column if not exists piezas jsonb;
comment on column public.catalogo_premios.piezas is 'Piezas de un producto divisible: [{ nombre, imagen, valorCop }]. Se reparten de la más cara a la más barata.';
alter table public.torneos add column if not exists premio_adicional_id text references public.catalogo_premios (id) on delete set null;
comment on column public.torneos.premio_adicional_id is 'Producto divisible que se suma a los premios del torneo.';
