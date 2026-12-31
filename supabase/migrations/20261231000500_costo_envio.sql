-- Costo del envío según destino, peso y valor. Tarifas de Servientrega desde Cali (agosto de 2026),
-- con las ciudades cotizadas en su página el 31 de diciembre de 2026.
create table public.envio_zonas (
  zona text primary key,
  primer_kilo integer not null check (primer_kilo > 0), -- transporte y seguro mínimo
  kilo_extra integer not null check (kilo_extra > 0),
  empaque integer not null default 2900 check (empaque >= 0)
);
create table public.envio_destinos (
  id bigint generated always as identity primary key,
  zona text not null references public.envio_zonas (zona),
  departamento text not null,
  ciudad text not null,
  unique (departamento, ciudad)
);
create index envio_destinos_zona_idx on public.envio_destinos (zona);
alter table public.envio_zonas enable row level security;
alter table public.envio_destinos enable row level security;
revoke all on public.envio_zonas, public.envio_destinos from anon, authenticated;
grant select on public.envio_destinos to authenticated;
create policy envio_destinos_leer on public.envio_destinos for select to authenticated using (true);
create policy envio_zonas_nadie on public.envio_zonas for select to authenticated using (false);

insert into public.envio_zonas (zona, primer_kilo, kilo_extra) values
  ('cali', 9000, 5000),
  ('valle', 13000, 5000),
  ('pais', 19000, 5000),
  ('lejano', 21000, 5000),
  ('especial', 37000, 12000);
insert into public.envio_destinos (zona, departamento, ciudad) values
  ('cali', 'Valle del Cauca', 'Cali'),
  ('cali', 'Valle del Cauca', 'Palmira'),
  ('cali', 'Valle del Cauca', 'Jamundí'),
  ('cali', 'Valle del Cauca', 'Yumbo'),
  ('valle', 'Valle del Cauca', 'Buenaventura'),
  ('valle', 'Valle del Cauca', 'Buga'),
  ('valle', 'Valle del Cauca', 'Dagua'),
  ('valle', 'Valle del Cauca', 'El Cerrito'),
  ('valle', 'Valle del Cauca', 'Florida'),
  ('valle', 'Valle del Cauca', 'Ginebra'),
  ('valle', 'Valle del Cauca', 'Guacarí'),
  ('valle', 'Valle del Cauca', 'La Cumbre'),
  ('valle', 'Valle del Cauca', 'Pradera'),
  ('valle', 'Valle del Cauca', 'Tuluá'),
  ('valle', 'Cauca', 'Popayán'),
  ('valle', 'Cauca', 'Santander de Quilichao'),
  ('valle', 'Cauca', 'Puerto Tejada'),
  ('valle', 'Cauca', 'Miranda'),
  ('valle', 'Cauca', 'Corinto'),
  ('valle', 'Cauca', 'Caloto'),
  ('valle', 'Cauca', 'Padilla'),
  ('valle', 'Cauca', 'Villa Rica'),
  ('valle', 'Cauca', 'Piendamó'),
  ('valle', 'Cauca', 'Timbío'),
  ('valle', 'Cauca', 'Silvia'),
  ('pais', 'Valle del Cauca', 'Cartago'),
  ('pais', 'Quindío', 'Armenia'),
  ('pais', 'Quindío', 'Calarcá'),
  ('pais', 'Caldas', 'Manizales'),
  ('pais', 'Risaralda', 'Pereira'),
  ('pais', 'Risaralda', 'Dosquebradas'),
  ('pais', 'Risaralda', 'Santa Rosa de Cabal'),
  ('pais', 'Tolima', 'Ibagué'),
  ('pais', 'Huila', 'Neiva'),
  ('pais', 'Huila', 'Pitalito'),
  ('pais', 'Santander', 'Bucaramanga'),
  ('pais', 'Santander', 'Barrancabermeja'),
  ('pais', 'Santander', 'Floridablanca'),
  ('pais', 'Santander', 'Girón'),
  ('pais', 'Norte de Santander', 'Cúcuta'),
  ('pais', 'Norte de Santander', 'Pamplona'),
  ('pais', 'Bolívar', 'Cartagena'),
  ('pais', 'Magdalena', 'Santa Marta'),
  ('pais', 'Atlántico', 'Barranquilla'),
  ('pais', 'Atlántico', 'Soledad'),
  ('pais', 'Córdoba', 'Montería'),
  ('pais', 'Sucre', 'Sincelejo'),
  ('pais', 'Cesar', 'Valledupar'),
  ('pais', 'Cesar', 'Aguachica'),
  ('pais', 'La Guajira', 'Riohacha'),
  ('pais', 'La Guajira', 'Maicao'),
  ('pais', 'Meta', 'Villavicencio'),
  ('pais', 'Meta', 'Acacías'),
  ('pais', 'Boyacá', 'Tunja'),
  ('pais', 'Boyacá', 'Sogamoso'),
  ('pais', 'Boyacá', 'Duitama'),
  ('pais', 'Boyacá', 'Chiquinquirá'),
  ('pais', 'Boyacá', 'Villa de Leyva'),
  ('pais', 'Casanare', 'Yopal'),
  ('pais', 'Caquetá', 'Florencia'),
  ('pais', 'Putumayo', 'Mocoa'),
  ('pais', 'Putumayo', 'La Dorada'),
  ('pais', 'Nariño', 'Pasto'),
  ('pais', 'Nariño', 'Ipiales'),
  ('pais', 'Cundinamarca', 'Bogotá'),
  ('pais', 'Cundinamarca', 'Soacha'),
  ('pais', 'Cundinamarca', 'Chía'),
  ('pais', 'Cundinamarca', 'Zipaquirá'),
  ('pais', 'Cundinamarca', 'Girardot'),
  ('pais', 'Cundinamarca', 'Fusagasugá'),
  ('pais', 'Cundinamarca', 'Facatativá'),
  ('pais', 'Antioquia', 'Medellín'),
  ('pais', 'Antioquia', 'Bello'),
  ('pais', 'Antioquia', 'Envigado'),
  ('pais', 'Antioquia', 'Itagüí'),
  ('pais', 'Antioquia', 'Rionegro'),
  ('pais', 'Antioquia', 'Apartadó'),
  ('pais', 'Antioquia', 'Caucasia'),
  ('lejano', 'Valle del Cauca', 'Zarzal'),
  ('lejano', 'Valle del Cauca', 'Roldanillo'),
  ('lejano', 'Valle del Cauca', 'Caicedonia'),
  ('lejano', 'Valle del Cauca', 'Sevilla'),
  ('lejano', 'Cauca', 'El Bordo'),
  ('lejano', 'Arauca', 'Arauca'),
  ('lejano', 'Arauca', 'Saravena'),
  ('lejano', 'Arauca', 'Tame'),
  ('lejano', 'Guaviare', 'San José del Guaviare'),
  ('lejano', 'Norte de Santander', 'Ocaña'),
  ('lejano', 'Huila', 'Garzón'),
  ('lejano', 'Tolima', 'Espinal'),
  ('lejano', 'Tolima', 'Honda'),
  ('lejano', 'Nariño', 'Tumaco'),
  ('lejano', 'Meta', 'Granada'),
  ('lejano', 'Meta', 'Puerto López'),
  ('lejano', 'Meta', 'Restrepo'),
  ('lejano', 'Bolívar', 'Magangué'),
  ('lejano', 'Bolívar', 'Mompós'),
  ('lejano', 'Córdoba', 'Lorica'),
  ('lejano', 'Santander', 'Barichara'),
  ('lejano', 'Quindío', 'Salento'),
  ('lejano', 'Putumayo', 'Puerto Asís'),
  ('lejano', 'Putumayo', 'Orito'),
  ('lejano', 'Caquetá', 'San Vicente del Caguán'),
  ('lejano', 'La Guajira', 'Uribia'),
  ('lejano', 'Caldas', 'Chinchiná'),
  ('especial', 'Cauca', 'Guapi'),
  ('especial', 'Cauca', 'Timbiquí'),
  ('especial', 'Chocó', 'Quibdó'),
  ('especial', 'Chocó', 'Istmina'),
  ('especial', 'Chocó', 'Condoto'),
  ('especial', 'Chocó', 'Tadó'),
  ('especial', 'Chocó', 'Bahía Solano'),
  ('especial', 'Chocó', 'Nuquí'),
  ('especial', 'Chocó', 'Acandí'),
  ('especial', 'Nariño', 'Barbacoas'),
  ('especial', 'Nariño', 'El Charco'),
  ('especial', 'Vaupés', 'Mitú'),
  ('especial', 'Guainía', 'Inírida'),
  ('especial', 'Vichada', 'Puerto Carreño'),
  ('especial', 'Amazonas', 'Leticia'),
  ('especial', 'Amazonas', 'Puerto Nariño'),
  ('especial', 'San Andrés', 'San Andrés'),
  ('especial', 'San Andrés', 'Providencia'),
  ('especial', 'Sucre', 'La Unión'),
  ('especial', 'Antioquia', 'Jardín'),
  ('especial', 'Meta', 'La Macarena');

-- Peso de cada producto ya protegido. Si es muy voluminoso, largo x ancho x alto en cm / 6.000.
alter table public.cartas add column kilos numeric not null default 0.01 check (kilos > 0 and kilos <= 50);
alter table public.accesorios add column kilos numeric not null default 0.5 check (kilos > 0 and kilos <= 50);
update public.cartas set kilos = case when nombre ilike '%case de 8%' then 1.8 when nombre ilike 'Preventa Double Pack%' then 0.25 else 0.6 end
where nombre ilike 'Preventa %' or nombre ilike 'Caja sellada %' or nombre ilike 'Showdown Decks %';
update public.accesorios set kilos = case
  when nombre ilike '%2.400 cartas%' then 2.9
  when nombre ilike '%800 cartas%' or nombre ilike 'Carpeta %' then 0.9
  when nombre ilike 'Deck box %' then 0.3
  when nombre ilike '%Sleeves%' then 0.2
  else 0.5 end
where true;

-- El primer kilo va incluido, cada kilo empezado se cobra completo y el seguro es el 1% de lo que pase de $80.000.
create function public.costo_de_envio(p_destino bigint, p_peso numeric, p_valor numeric) returns numeric
language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select z.primer_kilo + z.empaque
    + z.kilo_extra * (ceil(p_peso + 0.1) - 1)
    + ceil(greatest(p_valor - 80000, 0) / 10000) * 100
  from public.envio_destinos d join public.envio_zonas z using (zona) where d.id = p_destino
$$;
revoke all on function public.costo_de_envio(bigint, numeric, numeric) from public, anon, authenticated;

-- Lo que costaría enviar el carrito a esa ciudad.
create function public.cotizar_envio(p_destino bigint) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $$
declare
  v_peso numeric;
  v_valor numeric;
  v_costo numeric;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para ver el costo del envío'; end if;
  select coalesce(sum(k.cantidad * coalesce(c.kilos, a.kilos)), 0), coalesce(sum(k.cantidad * coalesce(c.precio, a.precio)), 0)
  into v_peso, v_valor
  from public.carrito k
  left join public.cartas c on k.tipo = 'carta' and c.id = k.item_id
  left join public.accesorios a on k.tipo <> 'carta' and a.id = k.item_id
  where k.user_id = auth.uid();
  v_costo := public.costo_de_envio(p_destino, v_peso, v_valor);
  if v_costo is null then raise exception 'No encontramos esa ciudad. Elígela otra vez'; end if;
  return jsonb_build_object('costo', v_costo, 'kilos', ceil(v_peso + 0.1));
end $$;
revoke all on function public.cotizar_envio(bigint) from public, anon;
grant execute on function public.cotizar_envio(bigint) to authenticated;

-- Crear pedido: igual que antes, más el costo del envío dentro del total.
drop function public.crear_pedido(text, text, text, text, text, text, text, numeric);
create function public.crear_pedido(p_nombre text, p_telefono text, p_metodo_entrega text, p_ciudad text, p_direccion text, p_notas text,
  p_cupon text default null, p_total numeric default null, p_destino bigint default null)
returns public.pedidos
language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare
  v_uid uuid := auth.uid();
  v_items jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_fila record;
  v_nombre text; v_precio numeric; v_stock bigint; v_imagen text;
  v_dir jsonb := null;
  v_cupon_id bigint; v_cupon text; v_descuento numeric := 0;
  v_kilos numeric; v_peso numeric := 0; v_envio numeric := 0;
  v_pedido public.pedidos;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión para hacer un pedido'; end if;

  p_nombre := btrim(coalesce(p_nombre, ''));
  p_telefono := btrim(coalesce(p_telefono, ''));
  p_ciudad := btrim(coalesce(p_ciudad, ''));
  p_direccion := btrim(coalesce(p_direccion, ''));
  p_notas := nullif(btrim(coalesce(p_notas, '')), '');

  if char_length(p_nombre) not between 3 and 120 then raise exception 'Escribe tu nombre completo'; end if;
  if char_length(p_telefono) not between 7 and 20 then raise exception 'Escribe un teléfono válido'; end if;
  if p_metodo_entrega is null or p_metodo_entrega not in ('tienda','envio') then raise exception 'Método de entrega inválido'; end if;
  if p_notas is not null and char_length(p_notas) > 500 then raise exception 'Las notas son demasiado largas'; end if;
  if p_metodo_entrega = 'envio' then
    if p_destino is not null then
      select d.ciudad || ', ' || d.departamento into p_ciudad from public.envio_destinos d where d.id = p_destino;
      if not found then raise exception 'No encontramos esa ciudad. Elígela otra vez'; end if;
    end if;
    if char_length(p_ciudad) not between 2 and 80 or char_length(p_direccion) not between 5 and 200 then
      raise exception 'Completa la ciudad y la dirección de envío';
    end if;
    v_dir := jsonb_build_object('ciudad', p_ciudad, 'direccion', p_direccion);
  end if;

  for v_fila in select tipo, item_id, cantidad from public.carrito where user_id = v_uid order by id loop
    if v_fila.tipo = 'carta' then
      select c.nombre, c.precio, c.stock, c.imagen, c.kilos into v_nombre, v_precio, v_stock, v_imagen, v_kilos
      from public.cartas c where c.id = v_fila.item_id for update;
    else
      select a.nombre, a.precio, a.stock, a.imagen, a.kilos into v_nombre, v_precio, v_stock, v_imagen, v_kilos
      from public.accesorios a where a.id = v_fila.item_id for update;
    end if;
    if not found then raise exception 'Un producto de tu carrito ya no está disponible'; end if;
    if v_precio is null or v_precio <= 0 then raise exception '% no tiene precio disponible', v_nombre; end if;
    if coalesce(v_stock, 0) < v_fila.cantidad then raise exception 'No hay stock suficiente de %', v_nombre; end if;

    if v_fila.tipo = 'carta' then
      update public.cartas set stock = stock - v_fila.cantidad where id = v_fila.item_id;
    else
      update public.accesorios set stock = stock - v_fila.cantidad where id = v_fila.item_id;
    end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'tipo', v_fila.tipo, 'item_id', v_fila.item_id, 'nombre', v_nombre,
      'precio', v_precio, 'cantidad', v_fila.cantidad, 'imagen', coalesce(v_imagen, '')));
    v_total := v_total + v_precio * v_fila.cantidad;
    v_peso := v_peso + v_kilos * v_fila.cantidad;
  end loop;

  if jsonb_array_length(v_items) = 0 then raise exception 'Tu carrito está vacío'; end if;

  -- Sin destino (otro municipio) el envío queda en cero y se confirma por WhatsApp.
  if p_metodo_entrega = 'envio' and p_destino is not null then
    v_envio := public.costo_de_envio(p_destino, v_peso, v_total);
  end if;

  if btrim(coalesce(p_cupon, '')) <> '' then
    select d.cupon_id, d.codigo, d.descuento into v_cupon_id, v_cupon, v_descuento
    from public.descuento_de_cupon(p_cupon, v_total, v_uid) d;
    v_total := v_total - v_descuento;
  end if;
  v_total := v_total + v_envio;
  if p_total is not null and p_total <> v_total then
    raise exception 'El total cambió. Revísalo y vuelve a hacer el pedido';
  end if;

  insert into public.pedidos (user_id, estado, items, total, metodo_entrega, direccion, nombre_cliente, telefono, notas, metodo_pago, cupon_id, cupon, descuento, costo_envio)
  values (v_uid, 'pendiente', v_items, v_total, p_metodo_entrega, v_dir, p_nombre, p_telefono, p_notas, 'transferencia_bre_b', v_cupon_id, v_cupon, v_descuento, v_envio)
  returning * into v_pedido;

  delete from public.carrito where user_id = v_uid;
  return v_pedido;
end $function$;
revoke all on function public.crear_pedido(text, text, text, text, text, text, text, numeric, bigint) from public, anon;
grant execute on function public.crear_pedido(text, text, text, text, text, text, text, numeric, bigint) to authenticated;
