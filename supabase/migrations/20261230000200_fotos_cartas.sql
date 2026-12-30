-- Copia propia de las fotos de las cartas. Todos las ven; solo el admin las cambia.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-cartas', 'fotos-cartas', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy fotos_cartas_lectura on storage.objects
  for select using (bucket_id = 'fotos-cartas');
create policy fotos_cartas_escritura on storage.objects
  for insert with check (bucket_id = 'fotos-cartas' and (select es_admin()));
create policy fotos_cartas_actualizar on storage.objects
  for update using (bucket_id = 'fotos-cartas' and (select es_admin()))
  with check (bucket_id = 'fotos-cartas' and (select es_admin()));
create policy fotos_cartas_borrar on storage.objects
  for delete using (bucket_id = 'fotos-cartas' and (select es_admin()));
