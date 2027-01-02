alter table public.prizewall_items add column if not exists coleccion text;
comment on column public.prizewall_items.coleccion is 'Sección del prize wall. Sin ella se usa la categoría.';
