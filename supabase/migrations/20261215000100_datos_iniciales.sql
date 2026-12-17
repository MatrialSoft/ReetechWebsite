-- Datos iniciales editables desde el panel. Los valores marcados "(ejemplo)" o vacíos
-- corresponden a decisiones abiertas del Anexo C y deben completarse en el panel.

insert into categorias (nombre, slug, orden) values
  ('Fútbol 11', 'futbol-11', 1),
  ('Fútbol 5', 'futbol-5', 2),
  ('Escuelitas', 'escuelitas', 3);

insert into plantillas_diseno (nombre, svg_url, zonas_color, activa, orden) values
  ('Lisa', '/plantillas/lisa.svg', '[{"id":"zona_1","nombre":"Base","color":"#0ea5e9"}]', true, 1),
  ('Franjas verticales', '/plantillas/franjas.svg', '[{"id":"zona_1","nombre":"Base","color":"#ffffff"},{"id":"zona_2","nombre":"Franjas","color":"#1d4ed8"}]', true, 2),
  ('Bandas horizontales', '/plantillas/bandas.svg', '[{"id":"zona_1","nombre":"Base","color":"#111827"},{"id":"zona_2","nombre":"Bandas","color":"#f59e0b"}]', true, 3),
  ('Banda diagonal', '/plantillas/diagonal.svg', '[{"id":"zona_1","nombre":"Base","color":"#ffffff"},{"id":"zona_2","nombre":"Banda","color":"#dc2626"},{"id":"zona_3","nombre":"Filete","color":"#111827"}]', true, 4),
  ('Mitades', '/plantillas/mitades.svg', '[{"id":"zona_1","nombre":"Lado A","color":"#16a34a"},{"id":"zona_2","nombre":"Lado B","color":"#ffffff"}]', true, 5);

-- Modelo provisorio (Anexo A): solo la camiseta de cuello V y manga corta y el short tienen modelo.
-- El resto se activa desde el panel al subir su .glb.
insert into variantes_prenda (prenda, cuello, manga, modelo_url, plantilla_uv_url, activa) values
  ('camiseta', 'v', 'corta', '/modelos/camiseta_v_corta.glb', '/plantillas-uv/camiseta_v_corta.svg', true),
  ('camiseta', 'redondo', 'corta', null, null, false),
  ('camiseta', 'polo', 'corta', null, null, false),
  ('camiseta', 'redondo', 'larga', null, null, false),
  ('camiseta', 'v', 'larga', null, null, false),
  ('camiseta', 'polo', 'larga', null, null, false),
  ('short', null, null, '/modelos/short.glb', '/plantillas-uv/short.svg', true);

insert into telas (nombre, descripcion, precio_conjunto, activa, orden) values
  ('Dry-fit (ejemplo)', 'Tela liviana de secado rápido. Precio de ejemplo: editalo en el panel.', 30000, true, 1),
  ('Micro-panal (ejemplo)', 'Tela con textura y mayor respirabilidad. Precio de ejemplo: editalo en el panel.', 36000, true, 2);

insert into adicionales_precio (variable, opcion, monto) values
  ('cuello', 'redondo', 0),
  ('cuello', 'v', 0),
  ('cuello', 'polo', 0),
  ('manga', 'corta', 0),
  ('manga', 'larga', 0);

-- Lista provisoria (Anexo C: lista exacta de talles a confirmar).
insert into talles (prenda, etiqueta, orden)
select p.prenda::tipo_prenda, t.etiqueta, t.orden
from (values ('camiseta'), ('short')) as p (prenda)
cross join (values
  ('4', 1), ('6', 2), ('8', 3), ('10', 4), ('12', 5), ('14', 6), ('16', 7),
  ('XS', 8), ('S', 9), ('M', 10), ('L', 11), ('XL', 12), ('XXL', 13), ('XXXL', 14)
) as t (etiqueta, orden);

-- Tipografía provisoria (Anexo C: falta el archivo del manual de marca con licencia web).
-- archivo_url null = incluida en el sitio (Oswald, licencia SIL Open Font).
insert into tipografias (nombre, archivo_url, usuario_id, por_defecto) values ('Oswald', null, null, true);

insert into contenido_sitio (clave, valor) values
  ('inicio_titulo', 'Diseñá el conjunto de tu equipo'),
  ('inicio_bajada', 'Camiseta y short personalizados para equipos, clubes y escuelitas de fútbol. Armalo en 3D, cargá la lista y pagá online.'),
  ('quienes_somos_texto', 'Somos Reetech, un emprendimiento de indumentaria deportiva personalizada. Diseñamos y producimos conjuntos para equipos, clubes y escuelitas de fútbol.

Editá este texto desde el panel de administración.'),
  ('quienes_somos_imagenes', '[]'),
  ('contacto_texto', 'Escribinos por el formulario, por WhatsApp o por Instagram y te respondemos a la brevedad.'),
  ('whatsapp', ''),
  ('instagram', 'reetech.ind'),
  ('plazo_entrega_semanas', '4'),
  ('email_avisos', '');
