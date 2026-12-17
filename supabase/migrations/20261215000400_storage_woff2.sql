-- La tipografía por defecto puede subirse también en WOFF2 desde el panel.
update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'font/woff2')
where id = 'publico' and not ('font/woff2' = any (allowed_mime_types));
