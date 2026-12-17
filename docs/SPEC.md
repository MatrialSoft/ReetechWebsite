# Spec-First — Sitio web Reetech

Dec 15, 2026 · @Matrial

## Cómo usar esta spec con Claude Code

Esta spec define el sitio web de Reetech antes de escribir código: qué hace, para quién, cómo se usa y con qué se construye. Lo marcado como **a confirmar** está propuesto pero no decidido: Claude Code debe preguntar antes de implementarlo.

1. Exportá este doc a Markdown y guardalo en el repo como `docs/SPEC.md`.
2. En el `CLAUDE.md` del repo, indicá que toda tarea parte de `docs/SPEC.md` y que se trabaja una etapa del Anexo B por vez.
3. En cada etapa, pedile a Claude Code que primero proponga un plan y recién después implemente.
4. Cuando cambie una decisión, actualizá primero la spec y después el código.

## 1. Visión del producto

Un sitio web donde equipos, clubes y escuelitas de fútbol diseñan su conjunto de camiseta y short, lo ven en 3D, cargan la lista de jugadores y, una vez que Reetech aprueba el diseño, pagan el pedido online.

- **Qué hace:** muestra el trabajo de Reetech (galería, quiénes somos, contacto) y convierte una idea de diseño en un pedido pagado, con todos los datos que necesita la producción.
- **Para quién:** responsables de equipos (delegados, capitanes, coordinadores de escuelitas) que encargan conjuntos personalizados, y el equipo de Reetech que los produce.
- **Qué problema resuelve:** junta en un pedido único el diseño, la lista de talles y números y el cobro, y entrega el diseño en un archivo listo para producir.

## 2. Usuarios y casos de uso

El sitio tiene tres tipos de usuario: el visitante, que navega y diseña sin cuenta; el cliente, que se registra para diseñar y comprar; y el administrador de Reetech, que entra al panel.

| Usuario | Quién es | Acciones principales |
| --- | --- | --- |
| Visitante | Cualquier persona que entra sin iniciar sesión; suele llegar desde Instagram o Marketplace. | Mira la galería, lee Quiénes somos y escribe por Contacto · diseña un conjunto y lo ve en 3D, sin guardarlo ni exportarlo · crea su cuenta |
| Cliente | Responsable de uno o más equipos, clubes o escuelitas, con cuenta propia. | Guarda, comparte y exporta sus diseños · carga la lista de jugadores y envía el pedido a revisión · paga el pedido aprobado y sigue su estado |
| Administrador | Dueño o equipo de Reetech, con acceso al panel. | Aprueba los diseños antes del pago · gestiona los pedidos y su estado · carga la galería y edita precios, plantillas, variantes y textos |

Para registrarse, el cliente carga nombre, apellido, email y contraseña, o ingresa con Google; el nombre del equipo es opcional. Cada cliente puede tener uno o más equipos, y cada equipo tiene un diseño de jugador y, si quiere, uno de arquero.

## 3. Funcionalidades

El sistema tiene siete módulos. Precios, telas, talles, plantillas y textos se administran desde el panel, nunca desde el código.

### Módulo 1 — Sitio institucional

- El usuario puede ver un inicio con acceso directo a "Diseñá tu conjunto" y a la galería.
- El usuario puede leer Quiénes somos (texto e imágenes editables desde el panel).
- El usuario puede enviar un mensaje desde Contacto (nombre, email o WhatsApp, mensaje) y abrir WhatsApp o el Instagram reetech.ind con un clic.
- El sistema envía cada mensaje de contacto por email al administrador y lo guarda en el panel.

### Módulo 2 — Galería

- El usuario puede ver fotos de diseños y prendas en una grilla y ampliarlas.
- El usuario puede filtrar la galería por categoría.
- Cada imagen pertenece a una sola categoría: el sistema no guarda una imagen sin categoría.

### Módulo 3 — Cuentas de cliente

- El usuario puede registrarse con nombre, apellido, email y contraseña; el nombre del equipo es opcional.
- El usuario puede ingresar con su cuenta de Google; el sistema toma nombre, apellido y email de esa cuenta.
- Apenas se crea una cuenta con email, el sistema envía un enlace de verificación; la cuenta queda activa cuando el usuario lo confirma. Las cuentas de Google llegan ya verificadas.
- El usuario puede iniciar sesión, cerrar sesión y recuperar la contraseña con un enlace por email.
- Diseñar y ver el 3D no requiere cuenta. El sistema pide iniciar sesión para guardar, compartir o exportar un diseño, subir una tipografía, cargar la lista de jugadores, enviar el pedido a revisión y pagar.
- Al ingresar o registrarse, el sistema guarda en la cuenta el diseño que el usuario estaba haciendo y lo lleva a la acción que había elegido.
- El usuario puede crear y editar sus equipos desde Mi cuenta; cada equipo tiene un diseño de jugador y, si quiere, uno de arquero.
- El usuario puede editar su nombre y apellido desde Mi cuenta.
- El usuario puede ver en Mis pedidos todos sus pedidos, con el estado actual y el detalle de cada uno.
- El sistema avisa por email cada cambio de estado del pedido.
- El sistema asocia cada diseño y cada pedido a la cuenta que lo creó: un cliente nunca ve diseños ni pedidos de otro.

### Módulo 4 — Diseñador de conjuntos (2D + 3D)

Base y variantes:

- El usuario puede elegir el cuello (redondo, en V o polo) y la manga (corta o larga) de la camiseta; el precio por conjunto se actualiza con cada elección.
- El usuario puede diseñar el conjunto de jugador y, aparte, el del arquero del mismo equipo.
- El usuario puede elegir una plantilla base (lisa, a franjas, con bandas, etc.) cargada por el administrador.
- El usuario puede cambiar el color de cada zona de la plantilla.

Elementos:

- El usuario puede subir el escudo del equipo (PNG, JPG o SVG) y moverlo, escalarlo y rotarlo.
- El usuario puede agregar logos de sponsors en frente, espalda, mangas y short.
- El usuario puede agregar textos (nombre del equipo, frases) eligiendo color y contorno.
- El usuario puede definir el estilo del número y del nombre del jugador (color y posición en espalda, frente y short) y verlo con un jugador de ejemplo.
- Textos, nombres y números usan por defecto la tipografía del manual de marca de Reetech. Con la sesión iniciada, el usuario puede subir su propia tipografía (TTF, OTF o WOFF) y usarla en su lugar.

Diseño libre:

- El usuario puede agregar patrones, degradados y formas, y ordenar los elementos en capas.
- El usuario puede deshacer y rehacer cambios.

Vista 3D:

- El usuario ve cada cambio aplicado al modelo 3D de camiseta y short en tiempo real.
- El usuario puede girar el modelo, hacer zoom y saltar a vistas de frente, espalda y costado, con mouse o con gestos táctiles.
- El usuario puede ver solo la camiseta, solo el short o el conjunto completo.

Protección del diseño:

- El sistema muestra una marca de agua de Reetech sobre la vista 2D y 3D, en las imágenes del conjunto y en el PDF del cliente.
- El sitio no ofrece descargar imágenes del diseño, y el clic derecho y el arrastre de imágenes están desactivados sobre el lienzo.
- Una captura de pantalla del sistema operativo o del celular no se puede bloquear desde una página web: la marca de agua es la protección principal.

Guardado:

- El sistema guarda el diseño en curso en el navegador, aunque el usuario no tenga cuenta, para no perderlo al recargar.
- Con la sesión iniciada, el usuario puede guardar el diseño en uno de sus equipos, retomarlo desde Mi cuenta y obtener un enlace para compartirlo; ver un diseño compartido no requiere cuenta.
- El sistema genera imágenes del conjunto (frente y espalda) para el PDF, el pedido y Mi cuenta; el panel las ve sin marca de agua.

### Módulo 5 — Lista de jugadores y PDF

- Para cargar la lista, el usuario inicia sesión y elige el equipo del pedido (o lo crea).
- El usuario puede cargar una fila por integrante: nombre para estampar, número, talle de camiseta, talle de short y si es jugador o arquero.
- El usuario puede pegar la lista desde Excel o Google Sheets, o importar un CSV.
- El sistema avisa si hay números repetidos, filas incompletas o talles que no existen.
- El sistema exige un mínimo de 5 conjuntos por pedido, sumando jugadores y arqueros.
- El sistema muestra el total de conjuntos y el resumen por talle, separado en jugadores y arqueros.
- El usuario puede exportar un PDF con las imágenes de los diseños, la lista completa, la tela elegida y el total.

### Módulo 6 — Pedido y pago

- El precio de cada conjunto es el precio de la tela más los adicionales del cuello y de la manga elegidos; cada valor se define desde el panel y puede ser 0.
- El sistema calcula el total sumando el precio de cada conjunto (jugadores y arqueros, cada uno con su variante), siempre en el servidor.
- El sistema completa nombre, apellido y email desde la cuenta y el nombre del equipo desde el equipo elegido; el usuario agrega teléfono o WhatsApp y localidad.
- El usuario envía el pedido a revisión. Reetech aprueba el diseño antes de que se pueda pagar; las consultas sobre el diseño se hacen por WhatsApp, con un botón directo desde el pedido.
- Mientras el pedido está en revisión, el diseño queda bloqueado; si el usuario lo cambia, el pedido vuelve a revisión.
- Con el diseño aprobado, el usuario puede pagar el total con Mercado Pago (Checkout Pro) dentro de los 3 días desde la aprobación; si no paga, el sistema cancela el pedido.
- El sistema confirma el pago con la notificación de Mercado Pago, cambia el estado del pedido y envía un email de confirmación al cliente y al administrador.
- El envío se coordina aparte con Reetech y no se cobra en el checkout.
- El sistema muestra el plazo de entrega estimado: 4 semanas desde el pago, editable desde el panel.
- Al confirmarse el pago, el sistema genera los archivos de producción del diseño: SVG y PNG en alta resolución por pieza (ver Anexo A).

### Módulo 7 — Panel de administración

- El administrador puede iniciar sesión con email y contraseña.
- El administrador puede revisar los pedidos enviados y aprobar el diseño o pedir cambios con una nota; el cliente recibe un email en los dos casos.
- El administrador puede ver los pedidos, filtrarlos por estado y abrir el detalle: diseños, lista de jugadores, PDF, archivos de producción y datos del pago.
- El administrador puede cambiar el estado de un pedido y dejar notas internas.
- El administrador puede ver los clientes registrados, con sus equipos y sus pedidos.
- El administrador puede subir, ordenar, ocultar y borrar fotos de la galería (con categoría obligatoria) y crear o editar categorías.
- El administrador puede crear y editar telas con su precio por conjunto, y los adicionales de cada cuello y cada manga.
- El administrador puede administrar plantillas de diseño, variantes de prenda (modelo 3D y plantilla UV), talles y la tipografía por defecto.
- El administrador puede editar los textos de Quiénes somos y Contacto, el número de WhatsApp y el plazo de entrega.
- El administrador puede leer los mensajes de contacto.

### Fuera de alcance en v1

- Medias u otras prendas.
- Más de un diseño de jugador y uno de arquero por equipo.
- Cálculo de envío en el sitio (el envío se coordina aparte) y facturación electrónica.
- Bloquear capturas de pantalla del sistema operativo (no es posible desde una web).

## 4. Flujos de usuario

Los seis flujos principales son ingresar, diseñar, cargar la lista, enviar a revisión y pagar, gestionar un pedido y cargar la galería. Reetech aprueba cada diseño antes del pago, y el pago se confirma siempre en el servidor con la notificación de Mercado Pago, nunca con la vuelta del navegador.

### Flujo 1 — Registrarse e ingresar

1. El visitante toca "Guardar", "Compartir", "Exportar PDF", "Continuar con la lista" o "Ingresar".
2. El sistema muestra las opciones: ingresar con Google, ingresar con email o crear una cuenta.
3. Para crear la cuenta con email, completa nombre, apellido, email, contraseña y, si quiere, el nombre del equipo.
4. El sistema envía el email de verificación; la cuenta queda activa cuando el usuario toca el enlace.
5. Con la sesión iniciada, el sistema guarda en la cuenta el diseño que estaba haciendo y lo lleva a la acción que había elegido.

Si algo falla:

- Email ya registrado: el sistema ofrece ingresar o recuperar la contraseña.
- Contraseña débil (menos de 8 caracteres): el sistema lo indica antes de enviar el formulario.
- Email o contraseña incorrectos: el sistema muestra un mensaje que no dice cuál de los dos falló y, después de varios intentos, pide esperar antes de reintentar.
- Enlace de verificación vencido: el usuario puede pedir uno nuevo.
- Ingreso con Google cancelado: el usuario vuelve a la pantalla anterior sin perder el diseño.
- Contraseña olvidada: el cliente recibe un enlace por email para crear una nueva.

### Flujo 2 — Diseñar un conjunto

1. El visitante o cliente toca "Diseñá tu conjunto" en el inicio; no necesita cuenta.
2. Elige si diseña el conjunto de jugador o el de arquero, y el cuello y la manga; el sistema carga el modelo 3D de esa variante y muestra el precio por conjunto.
3. Elige una plantilla y cambia los colores de cada zona.
4. Sube el escudo y agrega sponsors y textos; los ve en el 3D al instante, con marca de agua.
5. Define el estilo de número y nombre y lo revisa con el jugador de ejemplo.
6. Gira el modelo para revisar frente, espalda y short, y toca "Continuar con la lista"; si no inició sesión, pasa por el Flujo 1.

Si algo falla:

- Archivo no válido (escudo o logo que no sea PNG, JPG o SVG; tipografía que no sea TTF, OTF o WOFF; más de 5 MB): el sistema lo rechaza y explica por qué.
- Escudo de baja resolución: el sistema avisa que puede verse pixelado al estampar, pero deja continuar.
- El navegador no soporta 3D (WebGL): el sistema muestra la plantilla 2D y una imagen fija del conjunto.
- Se cierra la pestaña: al volver, el sistema ofrece retomar el diseño guardado en el navegador.

### Flujo 3 — Cargar la lista de jugadores y exportar el PDF

1. El cliente, con la sesión iniciada, elige el equipo del pedido o crea uno nuevo.
2. Agrega filas a mano o pega la lista desde una planilla, y marca quiénes son arqueros.
3. Si pega o importa, el sistema muestra una vista previa para confirmar qué columna es cada dato.
4. El sistema valida cada fila y marca los problemas en la tabla.
5. El cliente elige la tela; el sistema muestra el precio por conjunto y el total.
6. El cliente toca "Exportar PDF" y descarga el resumen.

Si algo falla:

- Número repetido: el sistema marca las filas; el cliente lo corrige o confirma que es intencional.
- Fila incompleta o talle inexistente: el sistema no deja enviar el pedido hasta corregirla.
- Menos de 5 conjuntos: el sistema no deja enviar el pedido a revisión.
- Hay arqueros en la lista pero no hay diseño de arquero: el sistema avisa y ofrece crearlo o usar el de jugador.

### Flujo 4 — Enviar a revisión y pagar el pedido

1. El cliente completa teléfono o WhatsApp y localidad, y toca "Enviar a revisión".
2. El servidor recalcula el total y guarda el pedido como "En revisión"; el diseño queda bloqueado.
3. Reetech revisa el diseño; las consultas se resuelven por WhatsApp.
4. Si lo aprueba, el pedido pasa a "Aprobado, pendiente de pago" y el cliente recibe un email con el enlace para pagar.
5. El cliente toca "Pagar con Mercado Pago" dentro de los 3 días; el servidor crea la preferencia de pago.
6. Mercado Pago notifica al servidor; el servidor consulta el pago y, si está aprobado, marca el pedido como "Pagado".
7. El sistema genera el PDF y los archivos de producción, envía los emails de confirmación y muestra el número de pedido y el plazo estimado.

Si algo falla:

- Reetech pide cambios: el pedido pasa a "Cambios pedidos", el cliente recibe la nota por email, ajusta el diseño y lo vuelve a enviar.
- Pago rechazado: el cliente puede reintentar mientras no venzan los 3 días; el pedido sigue "Aprobado, pendiente de pago".
- Pago pendiente (por ejemplo, en efectivo): el pedido espera la notificación de aprobación de Mercado Pago.
- El cliente cierra la ventana antes de volver: la notificación de Mercado Pago confirma el pedido igual.
- Notificación repetida: el servidor la procesa una sola vez.
- Pasan 3 días desde la aprobación sin pago: el sistema pasa el pedido a "Cancelado" y avisa por email.

*Diagram: Reetech aprueba el diseño antes de que el cliente pueda pagar (pedido · revisión y pago, 2 decisiones)*

Si Reetech pide cambios, el cliente ajusta el diseño y lo vuelve a enviar. Un pedido aprobado que no se paga en 3 días se cancela; solo un pago aprobado, consultado por el servidor, lo pasa a Pagado.

### Flujo 5 — Gestionar un pedido (administrador)

1. El administrador inicia sesión y abre Pedidos.
2. Filtra por "En revisión" y abre un pedido.
3. Revisa los diseños y la lista; aprueba el diseño o pide cambios con una nota, y si hace falta escribe al cliente por WhatsApp.
4. Cuando el pedido está "Pagado", descarga el PDF y los archivos de producción.
5. Cambia el estado a "En producción" y, al terminar, a "Listo para entregar" y "Entregado"; el cliente recibe un email en cada cambio.

Si algo falla:

- Sesión vencida: el sistema pide iniciar sesión otra vez y vuelve a la misma pantalla.
- El diseño no se puede producir (por ejemplo, un escudo ilegible): el administrador pide cambios antes de aprobar y lo coordina con el cliente por WhatsApp.

### Flujo 6 — Cargar fotos a la galería (administrador)

1. El administrador abre Galería y toca "Subir fotos".
2. Elige una o varias imágenes y la categoría de cada una.
3. El sistema optimiza las imágenes y las publica en el orden elegido.

Si algo falla:

- Imagen sin categoría: el sistema no la guarda.
- Formato o tamaño no válido: el sistema la rechaza con el motivo.

## 5. Arquitectura

Stack confirmado: una sola app web Next.js desplegada en Vercel, con Supabase para datos, archivos y login del administrador, y Mercado Pago Checkout Pro para cobrar. No hace falta un backend aparte: la API vive en el mismo proyecto.

### Stack

| Capa | Tecnología propuesta | Para qué |
| --- | --- | --- |
| Frontend y API | Next.js (App Router) + TypeScript + Tailwind CSS | Sitio, diseñador, pedido, panel y endpoints en un solo proyecto |
| Editor 2D | Fabric.js | Plantilla plana editable: colores, escudo, sponsors, textos, diseño libre |
| Vista 3D | Three.js con React Three Fiber y drei | Modelo .glb con el lienzo 2D como textura, rotación y zoom |
| Base de datos | Supabase (PostgreSQL) con Row Level Security | Pedidos, jugadores, galería, telas, plantillas, variantes |
| Archivos | Supabase Storage | Fotos de galería, escudos y logos subidos, modelos 3D, PDF y archivos de producción |
| Autenticación | Supabase Auth con email y Google (clientes y administrador, con roles) | Registro e ingreso de clientes, acceso al panel |
| Pagos | Mercado Pago Checkout Pro + notificaciones (webhooks) | Cobro del total del pedido |
| PDF | @react-pdf/renderer en el servidor | Resumen del pedido con diseño y lista |
| Emails | Brevo (SMTP para Supabase Auth y API para los avisos) | Verificación de cuenta, recuperación de contraseña y avisos de cada pedido |
| Validación | Zod | Mismas reglas en formularios y en la API |
| Hosting | Vercel | Despliegue, previsualizaciones y dominio |

### Cómo se comunican las partes

- El lienzo de Fabric.js es la textura del modelo 3D: cada cambio en el editor 2D actualiza el modelo.
- Sin sesión, el diseño en curso vive solo en el navegador; al ingresar, se guarda en la cuenta.
- El navegador nunca usa credenciales de Mercado Pago: el servidor crea la preferencia de pago y recibe las notificaciones.
- Escudos, logos y tipografías se suben directo a Supabase Storage con URL firmada; el servidor valida tipo y tamaño.
- El panel lee y escribe a través de Supabase con la sesión del administrador. Las reglas RLS hacen que cada cliente solo lea y modifique sus propios equipos, diseños y pedidos, y que solo el rol administrador entre al panel.
- Una tarea programada cancela cada día los pedidos aprobados que llevan más de 3 días sin pago.

*Diagram: Una sola app Next.js en Vercel, con Supabase, Mercado Pago y Brevo (arquitectura · app Next.js y 3 servicios externos)*

El cliente paga directamente en Mercado Pago, pero solo el servidor crea la preferencia y confirma el pago; el navegador lee y sube archivos en Supabase con permisos limitados.

### Modelo de datos

| Tabla | Campos principales | Notas |
| --- | --- | --- |
| perfiles | id (usuario de Supabase Auth), nombre, apellido, email, proveedor (email o Google), rol | rol = cliente o administrador |
| equipos | id, usuario\_id, nombre | Un cliente puede tener varios |
| categorias | id, nombre, slug, orden |  |
| galeria\_imagenes | id, url, texto\_alt, categoria\_id, orden, visible | categoria\_id obligatorio |
| plantillas\_diseno | id, nombre, svg\_url, zonas\_color (json), miniatura\_url, activa |  |
| variantes\_prenda | id, prenda (camiseta o short), cuello, manga, modelo\_url (.glb), plantilla\_uv\_url (.svg), activa | Solo se activa con su modelo 3D cargado |
| telas | id, nombre, descripcion, precio\_conjunto, activa | Precio base en ARS |
| adicionales\_precio | id, variable (cuello o manga), opcion (redondo, v, polo, corta, larga), monto | Monto en ARS; puede ser 0 |
| talles | id, prenda, etiqueta, orden |  |
| tipografias | id, nombre, archivo\_url, usuario\_id, por\_defecto | La del manual de marca es la por defecto; sin usuario\_id = de Reetech |
| disenos | id, usuario\_id, equipo\_id, tipo (jugador o arquero), codigo\_publico, variante\_id, plantilla\_id, estado\_editor (json), preview\_urls, archivos\_produccion (json) | Un diseño de cada tipo por equipo |
| pedidos | id, numero, usuario\_id, equipo\_id, diseno\_jugador\_id, diseno\_arquero\_id, copia\_disenos (json), tela\_id, total, estado, nota\_revision, aprobado\_en, telefono, localidad, mp\_preference\_id, mp\_payment\_id, pdf\_url | Guarda una copia de los diseños enviados a revisión |
| pedido\_jugadores | id, pedido\_id, tipo (jugador o arquero), nombre, numero, talle\_camiseta, talle\_short, precio\_unitario | El precio se copia al enviar el pedido |
| eventos\_pago | id, pedido\_id, mp\_payment\_id, estado, payload, recibido\_en | Evita procesar dos veces la misma notificación |
| mensajes\_contacto | id, nombre, contacto, mensaje, leido |  |
| contenido\_sitio | clave, valor | Quiénes somos, Contacto, WhatsApp, plazo de entrega |

Estados del pedido: En revisión → Aprobado, pendiente de pago → Pagado → En producción → Listo para entregar → Entregado. Desde En revisión puede pasar a Cambios pedidos y volver a En revisión; un pedido aprobado sin pago a los 3 días pasa a Cancelado.

## 6. Requisitos no funcionales

El sitio tiene que andar bien en el celular, porque muchos clientes llegan desde Instagram y Marketplace, y nunca debe confiar en precios ni pagos que vengan del navegador.

| Categoría | Requisito |
| --- | --- |
| Rendimiento | Páginas institucionales en menos de 3 s con 4G. Cada modelo 3D pesa como máximo 5 MB comprimido (Draco o meshopt). La vista 3D refleja cada cambio en menos de 100 ms y se mueve fluida en un celular de gama media. |
| Mobile first | Todo el recorrido (diseñar, cargar lista, pagar) funciona en pantallas desde 360 px, con gestos táctiles para girar y hacer zoom. |
| Compatibilidad | Últimas dos versiones de Chrome, Safari (incluido iPhone), Firefox y Edge. Sin WebGL, el diseñador funciona en 2D. |
| Seguridad de pagos | El total se calcula en el servidor. La notificación de Mercado Pago se verifica (firma) y el pago se consulta en la API antes de marcar un pedido como pagado. Las credenciales de Mercado Pago viven solo en variables de entorno del servidor. |
| Seguridad general | Ingreso de clientes (email o Google) y administrador con Supabase Auth: las contraseñas nunca se guardan en texto plano y hay un límite de intentos. RLS para que cada cliente vea solo lo suyo y solo el administrador entre al panel. Archivos subidos validados por tipo y tamaño (máximo 5 MB); los SVG se sanitizan antes de usarlos. Límite de envíos en Contacto y en subidas para frenar abusos. Todo por HTTPS. |
| Protección del diseño | Marca de agua de Reetech en la vista 2D y 3D, en las imágenes y en el PDF del cliente; sin opción de descargar imágenes; clic derecho y arrastre desactivados sobre el lienzo. Las capturas de pantalla del sistema operativo no se pueden bloquear desde una web. |
| Datos personales | Se pide solo lo necesario: datos de la cuenta (nombre, apellido, email), equipos, teléfono y localidad del pedido, y nombre, número y talles de los jugadores. El cliente puede pedir la baja de su cuenta. Los datos de pedidos nunca son públicos. Política de privacidad conforme a la Ley 25.326 (a revisar con un profesional). |
| Escalabilidad | Pensado para el volumen de un emprendimiento: decenas de pedidos por mes (estimación a confirmar). Sin servidores propios que mantener. |
| Idioma y región | Español de Argentina, precios en ARS, horario de Buenos Aires. |
| SEO y difusión | Títulos y descripciones por página, imágenes para compartir en WhatsApp e Instagram, sitemap. |
| Accesibilidad | Texto alternativo en las fotos de la galería, contraste suficiente, formularios usables con teclado. |
| Mantenimiento | TypeScript estricto. Tests automáticos para el cálculo del total, la validación de la lista, la cancelación a los 3 días y el procesamiento de notificaciones de pago. |

## Anexo A — Contrato del modelo 3D y la plantilla UV

El MVP usa el modelo .glb de camiseta manga corta que ya tiene Reetech (o uno gratuito si no cumple este contrato). Después del MVP se reemplaza por modelos hechos a partir de los moldes de Reetech. Cualquier modelo que cumpla este contrato se cambia sin tocar el código: se sube desde el panel, en Variantes de prenda.

### Cómo funciona

El cliente diseña sobre una plantilla plana (SVG) con las piezas de la prenda. Ese lienzo se aplica como textura al modelo 3D. Para que el diseño caiga en el lugar correcto, el mapa UV del modelo tiene que coincidir exactamente con la plantilla SVG.

### Reglas del archivo 3D

| Regla | Valor |
| --- | --- |
| Formato | .glb (glTF binario), comprimido con Draco o meshopt |
| Peso máximo | 5 MB por archivo |
| Archivos | Uno por variante de camiseta (cuello redondo, en V o polo × manga corta o larga = 6) y uno para el short |
| Nombres | `camiseta_{cuello}_{manga}.glb` y `short.glb` (por ejemplo, `camiseta_v_larga.glb`) |
| Material | Un solo material por prenda, con una sola textura |
| Mapa UV | Dentro del rango 0 a 1, sin piezas superpuestas, todas las piezas en una textura cuadrada |
| Orientación | Eje Y hacia arriba, frente mirando a +Z, centrado en el origen, unidades en metros |

### Reglas de la plantilla SVG

- Mismo encuadre que el mapa UV del modelo (cuadrada, misma posición de cada pieza).
- Cada pieza es un grupo con id fijo: `frente`, `espalda`, `manga_izq`, `manga_der`, `cuello` para la camiseta; `delantero_izq`, `delantero_der`, `trasero_izq`, `trasero_der`, `cintura` para el short.
- Las áreas de estampado son rectángulos con id: `escudo`, `numero_espalda`, `nombre_espalda`, `numero_frente`, `numero_short`, `sponsor_frente`.
- Las zonas de color de cada plantilla de diseño usan ids `zona_1`, `zona_2`, etc.

### Modelo provisorio y modelo definitivo

|  | Provisorio (MVP) | Definitivo (después del MVP) |
| --- | --- | --- |
| Origen | Camiseta: el .glb de manga corta de Reetech, adaptado al contrato. Short: modelo gratuito con licencia Royalty Free. | Modelado en CLO3D o encargado, a partir de los moldes de Corel de Reetech |
| Mapa UV | Propio de cada modelo, distinto de los moldes reales | Igual a los moldes de producción |
| Archivos de producción | Sirven solo como referencia visual | Se usan directo para producir |
| Variantes activas | Solo las que tienen modelo cargado; el resto se activa desde el panel al subir su modelo | Las 6 de camiseta y el short |

Mientras se use el modelo provisorio, el panel marca los archivos de producción como "referencia" para que no se manden a producir por error.

## Anexo B — Plan de desarrollo por etapas

El desarrollo va en 10 etapas y cada una termina con algo que se puede probar en el navegador. El diseñador va primero (etapas 2 a 4) porque es la parte más compleja: conviene saber pronto si funciona bien antes de construir el resto.

1. **Base del proyecto y cuentas.** Next.js + TypeScript + Tailwind, proyecto en Supabase, despliegue en Vercel, `CLAUDE.md` apuntando a esta spec. Registro con email (con verificación) y con Google, inicio de sesión, recuperación de contraseña y envío de emails con Brevo.
   - Terminado cuando: en la versión publicada, un cliente se registra con email o Google, verifica su email e ingresa.
2. **Editor 2D.** Plantilla SVG provisoria en Fabric.js: elegir plantilla, cambiar colores, subir escudo, agregar sponsors y textos con la tipografía del manual de marca o una subida por el usuario.
   - Terminado cuando: se arma un diseño completo en 2D, en computadora y en celular.
3. **Vista 3D.** React Three Fiber con el modelo .glb de manga corta y el lienzo 2D como textura; rotación, zoom, vistas rápidas, cambio de variante y marca de agua.
   - Terminado cuando: cada cambio en 2D se ve en el 3D en menos de 100 ms.
4. **Diseño libre, equipos y guardado.** Patrones, degradados, capas, deshacer y rehacer; autoguardado en el navegador; equipos con diseño de jugador y de arquero; guardar, compartir y exportar solo con sesión.
   - Terminado cuando: un diseño hecho sin cuenta se guarda al ingresar y se reabre igual desde su enlace en otro dispositivo.
5. **Sitio institucional y galería.** Inicio, Quiénes somos, Contacto y galería con filtro por categoría.
   - Terminado cuando: el formulario de contacto llega por email y la galería filtra bien.
6. **Lista de jugadores y PDF.** Elección de equipo, tabla con jugadores y arqueros, pegado desde planilla, validaciones (mínimo 5 conjuntos), elección de tela, total con adicionales de cuello y manga, y exportación a PDF.
   - Terminado cuando: una lista pegada de 25 jugadores y 2 arqueros se valida y sale en el PDF.
7. **Pedido, aprobación y Mercado Pago.** Envío a revisión, aprobación o pedido de cambios, preferencia de pago, notificaciones, cancelación a los 3 días, estados y emails, probado con credenciales de prueba.
   - Terminado cuando: un pedido de prueba pasa por revisión, aprobación y pago, y uno sin pagar se cancela a los 3 días.
8. **Panel de administración.** Login, revisión de diseños, pedidos, clientes, galería y categorías, telas y adicionales de precio, plantillas, variantes, talles, tipografía por defecto y textos.
   - Terminado cuando: el administrador opera un pedido de punta a punta sin tocar la base de datos.
9. **Salida del MVP.** Pruebas en celulares reales, rendimiento, SEO, textos legales, credenciales reales de Mercado Pago y dominio.
   - Terminado cuando: se hace un pedido real de punta a punta.
10. **Archivos de producción (después del MVP).** Modelos definitivos hechos desde los moldes y exportación SVG y PNG por pieza al confirmarse el pago.
    - Terminado cuando: los archivos se abren en Corel con las piezas en su lugar.

## Anexo C — Decisiones abiertas

Ninguna de estas decisiones frena el arranque, pero cada una tiene que estar resuelta antes de la etapa que se indica.

- [ ] Conectar Brevo como SMTP de Supabase Auth y verificar el dominio de envío: el servicio que trae Supabase solo sirve para pruebas (antes de la etapa 1).
- [ ] Dominio del sitio, que también se usa para enviar los emails (antes de la etapa 1).
- [ ] Archivo de la tipografía del manual de marca, con licencia de uso web (antes de la etapa 2).
- [ ] Revisar el .glb de manga corta (cuello, peso y mapa UV) y conseguir un modelo de short (antes de la etapa 3).
- [ ] Lista exacta de talles de camiseta y de short, infantiles y adultos (antes de la etapa 6).
- [ ] Número de WhatsApp de Reetech para las consultas sobre el diseño (antes de la etapa 7).
- [ ] Términos y condiciones, política de privacidad y obligaciones de la venta online en Argentina, a revisar con un profesional (antes de la etapa 9).
- [ ] Modelos 3D definitivos desde los moldes de Corel: hacerlos en CLO3D o encargarlos (antes de la etapa 10).
