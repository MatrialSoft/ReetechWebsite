# Reetech — sitio web

Sitio institucional y diseñador 3D de conjuntos de fútbol para Reetech (indumentaria personalizada). La especificación completa está en `docs/SPEC.md` y es la fuente de verdad del producto.

## Cómo trabajamos

- Antes de cada tarea, leé las secciones de `docs/SPEC.md` que la afectan.
- Trabajamos una etapa del Anexo B por vez. No adelantes funcionalidades de etapas siguientes.
- Proponé un plan antes de escribir código y esperá mi OK.
- Lo marcado como "a confirmar" o listado en el Anexo C no está decidido: preguntame antes de implementarlo.
- Si el código y la spec no coinciden, avisame. No cambies la spec por tu cuenta.
- Al terminar una etapa, verificá su criterio "Terminado cuando" y contame cómo lo probaste.

## Stack

- Next.js (App Router) + TypeScript estricto + Tailwind CSS
- Fabric.js (editor 2D) + Three.js con React Three Fiber y drei (vista 3D)
- Supabase: PostgreSQL con RLS, Storage y Auth (email con verificación + Google)
- Mercado Pago Checkout Pro + notificaciones (webhooks)
- Brevo: SMTP de Supabase Auth y emails de pedidos
- @react-pdf/renderer para los PDF, Zod para validación
- Hosting en Vercel

## Reglas que no se negocian

- Precios y totales se calculan siempre en el servidor.
- Un pedido pasa a "Pagado" solo después de que el servidor consulta el pago en la API de Mercado Pago.
- Las credenciales (Mercado Pago, service role de Supabase, Brevo) viven solo en variables de entorno del servidor: nunca en el cliente ni en el repo.
- Toda tabla con datos de clientes tiene RLS: cada cliente ve solo lo suyo y solo el rol administrador entra al panel.
- Precios, telas, talles, plantillas y textos se administran desde el panel, no en el código.
- Textos de la interfaz en español de Argentina; precios en ARS.

## Convenciones

- Tablas y columnas en español y snake_case, como en la sección 5 de la spec.
- Migraciones de base de datos versionadas en `supabase/migrations/`.
- Tests obligatorios para: cálculo del total, validación de la lista de jugadores, cancelación a los 3 días y procesamiento de notificaciones de pago.

## Comandos

- `npm run dev`: servidor de desarrollo
- `npm run build`: build de producción
- `npm test`: tests con Vitest
- `npm run lint`: ESLint
- `npm run typecheck`: TypeScript (antes, `npx next typegen` si se agregaron rutas)
- `npm run adaptar-modelo -- <modelo.glb> public`: regenera los modelos y plantillas UV provisorios
