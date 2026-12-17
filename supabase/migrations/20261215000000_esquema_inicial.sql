-- Esquema inicial de Reetech (docs/SPEC.md, sección 5).
-- Toda tabla con datos de clientes tiene RLS: cada cliente ve solo lo suyo
-- y solo el rol administrador entra al panel.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type rol_usuario as enum ('cliente', 'administrador');
create type proveedor_auth as enum ('email', 'google');
create type tipo_diseno as enum ('jugador', 'arquero');
create type tipo_prenda as enum ('camiseta', 'short');
create type opcion_cuello as enum ('redondo', 'v', 'polo');
create type opcion_manga as enum ('corta', 'larga');
create type variable_precio as enum ('cuello', 'manga');
create type estado_pedido as enum (
  'en_revision',
  'cambios_pedidos',
  'aprobado_pendiente_pago',
  'pagado',
  'en_produccion',
  'listo_para_entregar',
  'entregado',
  'cancelado'
);

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  apellido text not null default '',
  email text not null,
  proveedor proveedor_auth not null default 'email',
  rol rol_usuario not null default 'cliente',
  creado_en timestamptz not null default now()
);

create table equipos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references perfiles (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  creado_en timestamptz not null default now()
);
create index equipos_usuario_idx on equipos (usuario_id);

create table categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  orden int not null default 0
);

create table galeria_imagenes (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  texto_alt text not null default '',
  categoria_id uuid not null references categorias (id) on delete restrict,
  orden int not null default 0,
  visible boolean not null default true,
  creado_en timestamptz not null default now()
);
create index galeria_categoria_idx on galeria_imagenes (categoria_id, orden);

-- zonas_color: [{"id": "zona_1", "nombre": "Base", "color": "#0ea5e9"}, ...]
create table plantillas_diseno (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  svg_url text not null,
  zonas_color jsonb not null default '[]'::jsonb,
  miniatura_url text,
  activa boolean not null default true,
  orden int not null default 0
);

create table variantes_prenda (
  id uuid primary key default gen_random_uuid(),
  prenda tipo_prenda not null,
  cuello opcion_cuello,
  manga opcion_manga,
  modelo_url text,
  plantilla_uv_url text,
  activa boolean not null default false,
  -- Solo se activa con su modelo 3D y su plantilla UV cargados (Anexo A).
  constraint variante_activa_con_modelo check (not activa or (modelo_url is not null and plantilla_uv_url is not null)),
  constraint variante_camiseta_completa check (prenda = 'short' or (cuello is not null and manga is not null)),
  constraint variante_short_sin_opciones check (prenda = 'camiseta' or (cuello is null and manga is null)),
  unique nulls not distinct (prenda, cuello, manga)
);

create table telas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text not null default '',
  precio_conjunto numeric(12, 2) not null check (precio_conjunto >= 0),
  activa boolean not null default true,
  orden int not null default 0
);

create table adicionales_precio (
  id uuid primary key default gen_random_uuid(),
  variable variable_precio not null,
  opcion text not null,
  monto numeric(12, 2) not null default 0 check (monto >= 0),
  constraint adicional_opcion_valida check (
    (variable = 'cuello' and opcion in ('redondo', 'v', 'polo'))
    or (variable = 'manga' and opcion in ('corta', 'larga'))
  ),
  unique (variable, opcion)
);

create table talles (
  id uuid primary key default gen_random_uuid(),
  prenda tipo_prenda not null,
  etiqueta text not null check (char_length(btrim(etiqueta)) between 1 and 12),
  orden int not null default 0,
  unique (prenda, etiqueta)
);

-- Sin usuario_id = tipografía de Reetech. archivo_url null = incluida en el sitio.
create table tipografias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  archivo_url text,
  usuario_id uuid references perfiles (id) on delete cascade,
  por_defecto boolean not null default false,
  creado_en timestamptz not null default now(),
  constraint tipografia_defecto_de_reetech check (not por_defecto or usuario_id is null)
);
create unique index tipografias_una_por_defecto on tipografias (por_defecto) where por_defecto;

create table disenos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references perfiles (id) on delete cascade,
  equipo_id uuid not null references equipos (id) on delete cascade,
  tipo tipo_diseno not null,
  codigo_publico text unique,
  variante_id uuid references variantes_prenda (id),
  plantilla_id uuid references plantillas_diseno (id),
  estado_editor jsonb not null,
  preview_urls jsonb not null default '{}'::jsonb,
  archivos_produccion jsonb not null default '{}'::jsonb,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique (equipo_id, tipo)
);
create index disenos_usuario_idx on disenos (usuario_id);

create table pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated by default as identity (start with 1001) unique,
  usuario_id uuid not null references perfiles (id) on delete restrict,
  equipo_id uuid not null references equipos (id) on delete restrict,
  diseno_jugador_id uuid references disenos (id) on delete set null,
  diseno_arquero_id uuid references disenos (id) on delete set null,
  -- Copia de los diseños enviados a revisión (estado_editor, variante y previews).
  copia_disenos jsonb not null,
  tela_id uuid not null references telas (id),
  total numeric(12, 2) not null check (total > 0),
  estado estado_pedido not null default 'en_revision',
  nota_revision text,
  aprobado_en timestamptz,
  pagado_en timestamptz,
  nombre_cliente text not null,
  apellido_cliente text not null,
  email_cliente text not null,
  nombre_equipo text not null,
  telefono text not null,
  localidad text not null,
  mp_preference_id text,
  mp_payment_id text,
  pdf_url text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index pedidos_usuario_idx on pedidos (usuario_id, creado_en desc);
create index pedidos_estado_idx on pedidos (estado, aprobado_en);

create table pedido_jugadores (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references pedidos (id) on delete cascade,
  tipo tipo_diseno not null,
  nombre text not null,
  numero int not null check (numero between 0 and 999),
  talle_camiseta text not null,
  talle_short text not null,
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  orden int not null default 0
);
create index pedido_jugadores_pedido_idx on pedido_jugadores (pedido_id, orden);

-- Notas internas del administrador: tabla aparte para que el cliente nunca las lea.
create table pedido_notas (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references pedidos (id) on delete cascade,
  autor_id uuid references perfiles (id) on delete set null,
  texto text not null check (char_length(btrim(texto)) between 1 and 4000),
  creado_en timestamptz not null default now()
);

-- Historial de estados (para el detalle del pedido y auditoría).
create table pedido_historial (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references pedidos (id) on delete cascade,
  estado estado_pedido not null,
  nota text,
  creado_en timestamptz not null default now()
);
create index pedido_historial_pedido_idx on pedido_historial (pedido_id, creado_en);

-- Evita procesar dos veces la misma notificación de Mercado Pago.
create table eventos_pago (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid references pedidos (id) on delete set null,
  mp_payment_id text not null,
  estado text not null,
  payload jsonb not null default '{}'::jsonb,
  recibido_en timestamptz not null default now(),
  unique (mp_payment_id, estado)
);

create table mensajes_contacto (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  contacto text not null,
  mensaje text not null,
  leido boolean not null default false,
  ip_hash text,
  creado_en timestamptz not null default now()
);
create index mensajes_contacto_ip_idx on mensajes_contacto (ip_hash, creado_en);

create table contenido_sitio (
  clave text primary key,
  valor text not null default ''
);

-- ---------------------------------------------------------------------------
-- Funciones y disparadores
-- ---------------------------------------------------------------------------
create or replace function es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'administrador');
$$;

create or replace function tocar_actualizado_en() returns trigger
language plpgsql as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

create trigger disenos_actualizado before update on disenos
  for each row execute function tocar_actualizado_en();
create trigger pedidos_actualizado before update on pedidos
  for each row execute function tocar_actualizado_en();

create or replace function registrar_historial_pedido() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.estado is distinct from old.estado then
    insert into pedido_historial (pedido_id, estado, nota)
    values (new.id, new.estado, case when new.estado = 'cambios_pedidos' then new.nota_revision end);
  end if;
  return new;
end;
$$;

create trigger pedidos_historial after insert or update of estado on pedidos
  for each row execute function registrar_historial_pedido();

-- Crea el perfil (y el equipo opcional) al registrarse, con email o con Google.
create or replace function crear_perfil_nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  nombre_completo text := coalesce(meta ->> 'full_name', meta ->> 'name', '');
  v_nombre text;
  v_apellido text;
  v_equipo text := btrim(coalesce(meta ->> 'nombre_equipo', ''));
begin
  v_nombre := coalesce(nullif(meta ->> 'nombre', ''), nullif(meta ->> 'given_name', ''), split_part(nombre_completo, ' ', 1), '');
  v_apellido := coalesce(
    nullif(meta ->> 'apellido', ''),
    nullif(meta ->> 'family_name', ''),
    nullif(btrim(substr(nombre_completo, char_length(split_part(nombre_completo, ' ', 1)) + 1)), ''),
    ''
  );
  insert into public.perfiles (id, nombre, apellido, email, proveedor)
  values (
    new.id,
    left(v_nombre, 80),
    left(v_apellido, 80),
    coalesce(new.email, ''),
    case when new.raw_app_meta_data ->> 'provider' = 'google' then 'google'::proveedor_auth else 'email'::proveedor_auth end
  )
  on conflict (id) do nothing;

  if v_equipo <> '' then
    insert into public.equipos (usuario_id, nombre) values (new.id, left(v_equipo, 80));
  end if;
  return new;
end;
$$;

create trigger al_crear_usuario after insert on auth.users
  for each row execute function crear_perfil_nuevo_usuario();

-- Diseño compartido: se puede ver sin cuenta, sin exponer datos del cliente.
create or replace function diseno_publico(codigo text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tipo', d.tipo,
    'estado_editor', d.estado_editor,
    'equipo', e.nombre
  )
  from disenos d join equipos e on e.id = d.equipo_id
  where d.codigo_publico = codigo
  limit 1;
$$;

-- Límite de subidas por usuario (frena abusos).
create or replace function contar_subidas_recientes() returns int
language sql stable security definer set search_path = public, storage as $$
  select count(*)::int from storage.objects
  where owner = auth.uid() and created_at > now() - interval '1 hour';
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table perfiles enable row level security;
alter table equipos enable row level security;
alter table categorias enable row level security;
alter table galeria_imagenes enable row level security;
alter table plantillas_diseno enable row level security;
alter table variantes_prenda enable row level security;
alter table telas enable row level security;
alter table adicionales_precio enable row level security;
alter table talles enable row level security;
alter table tipografias enable row level security;
alter table disenos enable row level security;
alter table pedidos enable row level security;
alter table pedido_jugadores enable row level security;
alter table pedido_notas enable row level security;
alter table pedido_historial enable row level security;
alter table eventos_pago enable row level security;
alter table mensajes_contacto enable row level security;
alter table contenido_sitio enable row level security;

-- perfiles: cada uno ve y edita el suyo (solo nombre y apellido); el admin ve todos.
create policy perfiles_select on perfiles for select using (id = auth.uid() or es_admin());
create policy perfiles_update on perfiles for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on perfiles from anon, authenticated;
grant update (nombre, apellido) on perfiles to authenticated;

-- equipos: del dueño; el admin los ve.
create policy equipos_select on equipos for select using (usuario_id = auth.uid() or es_admin());
create policy equipos_insert on equipos for insert with check (usuario_id = auth.uid());
create policy equipos_update on equipos for update using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
create policy equipos_delete on equipos for delete using (usuario_id = auth.uid());

-- Catálogos públicos: lectura para todos (lo activo/visible), escritura solo admin.
create policy categorias_select on categorias for select using (true);
create policy categorias_admin on categorias for all using (es_admin()) with check (es_admin());

create policy galeria_select on galeria_imagenes for select using (visible or es_admin());
create policy galeria_admin on galeria_imagenes for all using (es_admin()) with check (es_admin());

create policy plantillas_select on plantillas_diseno for select using (activa or es_admin());
create policy plantillas_admin on plantillas_diseno for all using (es_admin()) with check (es_admin());

create policy variantes_select on variantes_prenda for select using (activa or es_admin());
create policy variantes_admin on variantes_prenda for all using (es_admin()) with check (es_admin());

create policy telas_select on telas for select using (activa or es_admin());
create policy telas_admin on telas for all using (es_admin()) with check (es_admin());

create policy adicionales_select on adicionales_precio for select using (true);
create policy adicionales_admin on adicionales_precio for all using (es_admin()) with check (es_admin());

create policy talles_select on talles for select using (true);
create policy talles_admin on talles for all using (es_admin()) with check (es_admin());

create policy contenido_select on contenido_sitio for select using (true);
create policy contenido_admin on contenido_sitio for all using (es_admin()) with check (es_admin());

-- tipografías: las de Reetech para todos; las subidas, solo su dueño.
create policy tipografias_select on tipografias for select
  using (usuario_id is null or usuario_id = auth.uid() or es_admin());
create policy tipografias_insert on tipografias for insert
  with check (usuario_id = auth.uid() and not por_defecto);
create policy tipografias_delete on tipografias for delete using (usuario_id = auth.uid());
create policy tipografias_admin on tipografias for all using (es_admin()) with check (es_admin());

-- diseños: del dueño (y en un equipo propio); el admin los ve.
create policy disenos_select on disenos for select using (usuario_id = auth.uid() or es_admin());
create policy disenos_insert on disenos for insert with check (
  usuario_id = auth.uid() and exists (select 1 from equipos e where e.id = equipo_id and e.usuario_id = auth.uid())
);
create policy disenos_update on disenos for update using (usuario_id = auth.uid()) with check (
  usuario_id = auth.uid() and exists (select 1 from equipos e where e.id = equipo_id and e.usuario_id = auth.uid())
);
create policy disenos_delete on disenos for delete using (usuario_id = auth.uid());
-- archivos de producción y previews limpias los escribe solo el servidor.
revoke update on disenos from anon, authenticated;
grant update (equipo_id, codigo_publico, variante_id, plantilla_id, estado_editor, preview_urls) on disenos to authenticated;

-- pedidos: el cliente solo lee los suyos. Altas y cambios de estado pasan por el servidor
-- (que recalcula el total). El admin lee y actualiza.
create policy pedidos_select on pedidos for select using (usuario_id = auth.uid() or es_admin());
create policy pedidos_admin_update on pedidos for update using (es_admin()) with check (es_admin());

create policy pedido_jugadores_select on pedido_jugadores for select using (
  es_admin() or exists (select 1 from pedidos p where p.id = pedido_id and p.usuario_id = auth.uid())
);

create policy pedido_historial_select on pedido_historial for select using (
  es_admin() or exists (select 1 from pedidos p where p.id = pedido_id and p.usuario_id = auth.uid())
);

create policy pedido_notas_admin on pedido_notas for all using (es_admin()) with check (es_admin());

create policy eventos_pago_admin on eventos_pago for select using (es_admin());

create policy mensajes_admin_select on mensajes_contacto for select using (es_admin());
create policy mensajes_admin_update on mensajes_contacto for update using (es_admin()) with check (es_admin());
create policy mensajes_admin_delete on mensajes_contacto for delete using (es_admin());

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
-- publico:  galería, plantillas, modelos 3D, tipografía por defecto (escribe solo el admin)
-- recursos: escudos, logos, tipografías y previews con marca de agua de cada cliente
--           (lectura pública con rutas no adivinables, para poder ver un diseño compartido)
-- privado:  previews sin marca de agua y PDF (lee solo el admin; el servidor usa service role)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('publico', 'publico', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'model/gltf-binary', 'application/octet-stream', 'font/ttf', 'font/otf', 'font/woff']),
  ('recursos', 'recursos', true, 5242880, array['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp', 'font/ttf', 'font/otf', 'font/woff']),
  ('privado', 'privado', false, 5242880, array['image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy publico_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'publico' and es_admin());
create policy publico_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'publico' and es_admin());
create policy publico_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'publico' and es_admin());

-- Las subidas de clientes van con URL firmada emitida por el servidor (que valida tipo y tamaño);
-- estas políticas permiten además borrar lo propio.
create policy recursos_delete_propio on storage.objects for delete to authenticated
  using (bucket_id = 'recursos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy privado_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'privado' and es_admin());
