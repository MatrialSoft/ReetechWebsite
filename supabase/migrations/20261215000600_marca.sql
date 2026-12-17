-- Ajustes por el manual de marca v1.0.
-- Tipografía por defecto del diseñador: Saira Condensed Bold (dorsales). El archivo va incluido en el sitio.
update tipografias
set nombre = 'Saira Condensed Bold'
where usuario_id is null and archivo_url is null and nombre = 'Oswald';

-- Bajada del inicio con el tono de la marca (solo si nadie la cambió desde el panel).
update contenido_sitio
set valor = 'Camisetas y shorts fabricados a pedido para cada equipo. Los diseñás en 3D, cargás la lista de jugadores y pagás cuando aprobamos el diseño.'
where clave = 'inicio_bajada'
  and valor = 'Camiseta y short personalizados para equipos, clubes y escuelitas de fútbol. Armalo en 3D, cargá la lista y pagá online.';
