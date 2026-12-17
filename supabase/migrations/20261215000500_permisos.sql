-- Permisos explícitos de tablas y funciones.
-- Los proyectos nuevos de Supabase no dan acceso automático a anon/authenticated/service_role sobre
-- las tablas que se crean en public. Qué filas ve cada uno lo sigue decidiendo RLS (migración inicial).

grant usage on schema public to anon, authenticated, service_role;

-- Servidor (service role): acceso completo; RLS no le aplica.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Lectura pública (catálogo, galería y textos). RLS filtra lo inactivo u oculto.
grant select on categorias, galeria_imagenes, plantillas_diseno, variantes_prenda, telas,
  adicionales_precio, talles, tipografias, contenido_sitio
  to anon, authenticated;

-- Usuarios con sesión: lectura de lo suyo (y de todo, si es administrador, según RLS).
grant select on perfiles, equipos, disenos, pedidos, pedido_jugadores, pedido_notas,
  pedido_historial, eventos_pago, mensajes_contacto
  to authenticated;

-- Escrituras permitidas a usuarios con sesión (RLS limita a lo propio o al administrador).
grant insert, update, delete on equipos to authenticated;
grant insert, delete on disenos to authenticated;           -- el update va por columnas (migración inicial)
grant insert, delete on tipografias to authenticated;
grant insert, update, delete on categorias, galeria_imagenes, plantillas_diseno, variantes_prenda,
  telas, adicionales_precio, talles, contenido_sitio, pedido_notas
  to authenticated;
grant update on tipografias to authenticated;               -- elegir la tipografía por defecto (solo admin por RLS)
grant update on pedidos to authenticated;                   -- solo admin por RLS; "pagado" bloqueado por disparador
grant update, delete on mensajes_contacto to authenticated;

-- Funciones usadas por políticas y por el sitio.
grant execute on function es_admin() to anon, authenticated;
grant execute on function diseno_publico(text) to anon, authenticated;
grant execute on function contar_subidas_recientes() to authenticated;
