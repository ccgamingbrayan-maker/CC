-- Lo que costó cada premio que no está unido a un producto del inventario. Solo lo lee el administrador.
-- Los unidos usan el costo del inventario. Vacío: no se sabe.
alter table public.catalogo_premios
  add column costo numeric check (costo >= 0);
