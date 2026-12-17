"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { avisarCambioEstado } from "@/lib/email/avisos";
import { SUPABASE_URL } from "@/lib/env";
import { puedeTransicionar } from "@/lib/pedidos/estados";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { EstadoPedido } from "@/lib/tipos";

export type Resultado = { ok: true } | { ok: false; error: string };

/** Toda acción del panel verifica el rol en el servidor; además, RLS solo deja escribir al administrador. */
async function sesionAdmin() {
  const db = await supabaseServidor();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return null;
  const { data: perfil } = await db.from("perfiles").select("id, rol").eq("id", auth.user.id).maybeSingle();
  if (perfil?.rol !== "administrador") return null;
  return { db, uid: auth.user.id };
}

const NO_AUTORIZADO: Resultado = { ok: false, error: "Tu sesión venció o no tenés permiso. Volvé a ingresar." };
const id = z.uuid();
const ok = (...rutas: string[]): Resultado => {
  for (const r of rutas) revalidatePath(r);
  return { ok: true };
};

function errorDb(error: { code?: string; message: string } | null, duplicado = "Ya existe un registro con esos datos."): Resultado | null {
  if (!error) return null;
  if (error.code === "23505") return { ok: false, error: duplicado };
  if (error.code === "23503") return { ok: false, error: "No se puede borrar: está en uso." };
  if (error.code === "23514") return { ok: false, error: "Los datos no cumplen las reglas (revisá los campos)." };
  console.error("[admin]", error);
  return { ok: false, error: "No se pudo guardar. Probá de nuevo." };
}

// ---------------------------------------------------------------------------
// Pedidos
// ---------------------------------------------------------------------------

async function estadoActual(db: Awaited<ReturnType<typeof supabaseServidor>>, pedidoId: string): Promise<EstadoPedido | null> {
  const { data } = await db.from("pedidos").select("estado").eq("id", pedidoId).maybeSingle();
  return (data?.estado as EstadoPedido | undefined) ?? null;
}

export async function aprobarPedido(pedidoId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  if (!id.safeParse(pedidoId).success) return { ok: false, error: "Pedido no válido." };
  const { data, error } = await s.db
    .from("pedidos")
    .update({ estado: "aprobado_pendiente_pago", aprobado_en: new Date().toISOString(), nota_revision: null })
    .eq("id", pedidoId)
    .eq("estado", "en_revision")
    .select("id");
  if (error) return errorDb(error)!;
  if (!data?.length) return { ok: false, error: "Solo se aprueban pedidos en revisión." };
  await avisarCambioEstado(pedidoId, "aprobado_pendiente_pago");
  return ok(`/admin/pedidos/${pedidoId}`, "/admin/pedidos");
}

export async function pedirCambios(pedidoId: string, nota: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const texto = nota.trim();
  if (!id.safeParse(pedidoId).success) return { ok: false, error: "Pedido no válido." };
  if (texto.length < 3 || texto.length > 2000) return { ok: false, error: "Escribí qué cambios necesita el diseño (hasta 2000 caracteres)." };
  const { data, error } = await s.db
    .from("pedidos")
    .update({ estado: "cambios_pedidos", nota_revision: texto, aprobado_en: null })
    .eq("id", pedidoId)
    .eq("estado", "en_revision")
    .select("id");
  if (error) return errorDb(error)!;
  if (!data?.length) return { ok: false, error: "Solo se piden cambios sobre pedidos en revisión." };
  await avisarCambioEstado(pedidoId, "cambios_pedidos");
  return ok(`/admin/pedidos/${pedidoId}`, "/admin/pedidos");
}

const ESTADOS_MANUALES = ["en_revision", "en_produccion", "listo_para_entregar", "entregado", "cancelado"] as const;

/** Cambios de estado que no son aprobar ni pedir cambios. "Pagado" nunca se asigna a mano. */
export async function cambiarEstado(pedidoId: string, hacia: EstadoPedido): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  if (!id.safeParse(pedidoId).success || !z.enum(ESTADOS_MANUALES).safeParse(hacia).success) return { ok: false, error: "Cambio no válido." };
  const desde = await estadoActual(s.db, pedidoId);
  if (!desde || !puedeTransicionar(desde, hacia)) return { ok: false, error: "Ese cambio de estado no está permitido desde el estado actual." };
  const cambios: Record<string, unknown> = { estado: hacia };
  if (hacia === "en_revision") cambios.aprobado_en = null;
  const { data, error } = await s.db.from("pedidos").update(cambios).eq("id", pedidoId).eq("estado", desde).select("id");
  if (error) return errorDb(error)!;
  if (!data?.length) return { ok: false, error: "El pedido cambió mientras tanto. Recargá la página." };
  await avisarCambioEstado(pedidoId, hacia);
  return ok(`/admin/pedidos/${pedidoId}`, "/admin/pedidos");
}

export async function agregarNotaInterna(pedidoId: string, texto: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const t = texto.trim();
  if (!id.safeParse(pedidoId).success || t.length < 1 || t.length > 4000) return { ok: false, error: "Escribí la nota (hasta 4000 caracteres)." };
  const { error } = await s.db.from("pedido_notas").insert({ pedido_id: pedidoId, autor_id: s.uid, texto: t });
  return errorDb(error) ?? ok(`/admin/pedidos/${pedidoId}`);
}

// ---------------------------------------------------------------------------
// Galería y categorías
// ---------------------------------------------------------------------------

const esquemaCategoria = z.object({
  id: z.uuid().optional(),
  nombre: z.string().trim().min(1, "Poné un nombre").max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "El identificador solo admite letras sin tilde, números y guiones"),
  orden: z.coerce.number().int().min(0).max(9999),
});

export async function guardarCategoria(datos: z.input<typeof esquemaCategoria>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaCategoria.safeParse(datos);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const { id: cid, ...fila } = v.data;
  const { error } = cid ? await s.db.from("categorias").update(fila).eq("id", cid) : await s.db.from("categorias").insert(fila);
  return errorDb(error, "Ya hay una categoría con ese identificador.") ?? ok("/admin/galeria", "/galeria");
}

export async function borrarCategoria(categoriaId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { error } = await s.db.from("categorias").delete().eq("id", categoriaId);
  if (error?.code === "23503") return { ok: false, error: "La categoría tiene fotos: movelas o borralas primero." };
  return errorDb(error) ?? ok("/admin/galeria", "/galeria");
}

const esquemaFoto = z.object({
  ruta: z.string().regex(/^galeria\/[a-zA-Z0-9._-]+\.webp$/),
  texto_alt: z.string().trim().max(200),
  categoria_id: z.uuid("Elegí una categoría"),
});

/** Registra fotos ya subidas al bucket público (las sube el navegador del admin, optimizadas a WebP). */
export async function registrarFotos(fotos: z.input<typeof esquemaFoto>[]): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = z.array(esquemaFoto).min(1).max(50).safeParse(fotos);
  if (!v.success) return { ok: false, error: "Cada foto necesita una categoría." };
  const { data: ultima } = await s.db.from("galeria_imagenes").select("orden").order("orden", { ascending: false }).limit(1).maybeSingle();
  const base = (ultima?.orden ?? 0) + 1;
  const filas = v.data.map((f, i) => ({ url: f.ruta, texto_alt: f.texto_alt, categoria_id: f.categoria_id, orden: base + i, visible: true }));
  const { error } = await s.db.from("galeria_imagenes").insert(filas);
  return errorDb(error) ?? ok("/admin/galeria", "/galeria", "/");
}

const esquemaCambioFoto = z.object({
  texto_alt: z.string().trim().max(200).optional(),
  categoria_id: z.uuid().optional(),
  visible: z.boolean().optional(),
  orden: z.number().int().min(0).max(1_000_000).optional(),
});

export async function actualizarFoto(fotoId: string, cambios: z.input<typeof esquemaCambioFoto>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaCambioFoto.safeParse(cambios);
  if (!v.success || !id.safeParse(fotoId).success) return { ok: false, error: "Datos no válidos." };
  const { error } = await s.db.from("galeria_imagenes").update(v.data).eq("id", fotoId);
  return errorDb(error) ?? ok("/admin/galeria", "/galeria", "/");
}

/** Intercambia el orden de dos fotos (botones subir/bajar). */
export async function intercambiarOrdenFotos(a: string, b: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { data } = await s.db.from("galeria_imagenes").select("id, orden").in("id", [a, b]);
  if (data?.length !== 2) return { ok: false, error: "No se encontraron las fotos." };
  const [x, y] = data;
  // Si tenían el mismo orden, se separan para que el cambio se note.
  const ordenX = x.orden === y.orden ? y.orden + 1 : y.orden;
  const r1 = await s.db.from("galeria_imagenes").update({ orden: ordenX }).eq("id", x.id);
  const r2 = await s.db.from("galeria_imagenes").update({ orden: x.orden }).eq("id", y.id);
  return errorDb(r1.error ?? r2.error) ?? ok("/admin/galeria", "/galeria", "/");
}

export async function borrarFoto(fotoId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { data } = await s.db.from("galeria_imagenes").select("url").eq("id", fotoId).maybeSingle();
  const { error } = await s.db.from("galeria_imagenes").delete().eq("id", fotoId);
  if (error) return errorDb(error)!;
  if (data?.url && data.url.startsWith("galeria/")) await s.db.storage.from("publico").remove([data.url]);
  return ok("/admin/galeria", "/galeria", "/");
}

// ---------------------------------------------------------------------------
// Precios: telas y adicionales
// ---------------------------------------------------------------------------

const esquemaTela = z.object({
  id: z.uuid().optional(),
  nombre: z.string().trim().min(1, "Poné un nombre").max(80),
  descripcion: z.string().trim().max(500),
  precio_conjunto: z.coerce.number().min(0, "El precio no puede ser negativo").max(100_000_000),
  activa: z.boolean(),
  orden: z.coerce.number().int().min(0).max(9999),
});

export async function guardarTela(datos: z.input<typeof esquemaTela>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaTela.safeParse(datos);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const { id: tid, ...fila } = v.data;
  const { error } = tid ? await s.db.from("telas").update(fila).eq("id", tid) : await s.db.from("telas").insert(fila);
  return errorDb(error) ?? ok("/admin/precios");
}

export async function borrarTela(telaId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { error } = await s.db.from("telas").delete().eq("id", telaId);
  if (error?.code === "23503") return { ok: false, error: "La tela está en pedidos: desactivala en lugar de borrarla." };
  return errorDb(error) ?? ok("/admin/precios");
}

const esquemaAdicional = z.discriminatedUnion("variable", [
  z.object({ variable: z.literal("cuello"), opcion: z.enum(["redondo", "v", "polo"]), monto: z.coerce.number().min(0).max(100_000_000) }),
  z.object({ variable: z.literal("manga"), opcion: z.enum(["corta", "larga"]), monto: z.coerce.number().min(0).max(100_000_000) }),
]);

export async function guardarAdicional(datos: z.input<typeof esquemaAdicional>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaAdicional.safeParse(datos);
  if (!v.success) return { ok: false, error: "Monto no válido." };
  const { error } = await s.db.from("adicionales_precio").upsert({ variable: v.data.variable, opcion: v.data.opcion as string, monto: v.data.monto }, { onConflict: "variable,opcion" });
  return errorDb(error) ?? ok("/admin/precios");
}

// ---------------------------------------------------------------------------
// Catálogo del diseñador: plantillas, variantes, talles, tipografía
// ---------------------------------------------------------------------------

/** Archivo del sitio (/plantillas/…) o del bucket público de Supabase. */
const rutaPublica = z
  .string()
  .max(400)
  .refine(
    (v) => /^\/[a-zA-Z0-9/_.-]+$/.test(v) || (!!SUPABASE_URL && v.startsWith(`${SUPABASE_URL}/storage/v1/object/public/publico/`) && !v.includes("..")),
    "Ruta de archivo no válida",
  );

const esquemaPlantilla = z.object({
  id: z.uuid().optional(),
  nombre: z.string().trim().min(1, "Poné un nombre").max(60),
  svg_url: rutaPublica,
  zonas_color: z
    .array(z.object({ id: z.string().regex(/^zona_\d+$/), nombre: z.string().trim().min(1).max(40), color: z.string().regex(/^#[0-9a-fA-F]{6}$/) }))
    .min(1, "La plantilla necesita al menos una zona (elementos con id zona_1, zona_2…)")
    .max(12),
  activa: z.boolean(),
  orden: z.coerce.number().int().min(0).max(9999),
});

export async function guardarPlantilla(datos: z.input<typeof esquemaPlantilla>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaPlantilla.safeParse(datos);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const { id: pid, ...fila } = v.data;
  const { error } = pid ? await s.db.from("plantillas_diseno").update(fila).eq("id", pid) : await s.db.from("plantillas_diseno").insert(fila);
  return errorDb(error) ?? ok("/admin/catalogo", "/disenar");
}

export async function borrarPlantilla(plantillaId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { error } = await s.db.from("plantillas_diseno").delete().eq("id", plantillaId);
  if (error?.code === "23503") return { ok: false, error: "Hay diseños que usan esta plantilla: desactivala en lugar de borrarla." };
  return errorDb(error) ?? ok("/admin/catalogo", "/disenar");
}

const esquemaVariante = z.object({
  id: z.uuid(),
  modelo_url: rutaPublica.nullable(),
  plantilla_uv_url: rutaPublica.nullable(),
  activa: z.boolean(),
});

export async function guardarVariante(datos: z.input<typeof esquemaVariante>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaVariante.safeParse(datos);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Datos no válidos." };
  if (v.data.activa && (!v.data.modelo_url || !v.data.plantilla_uv_url))
    return { ok: false, error: "Para activar la variante cargá su modelo 3D (.glb) y su plantilla UV (.svg)." };
  const { id: vid, ...fila } = v.data;
  const { error } = await s.db.from("variantes_prenda").update(fila).eq("id", vid);
  return errorDb(error) ?? ok("/admin/catalogo", "/disenar");
}

const esquemaTalle = z.object({
  id: z.uuid().optional(),
  prenda: z.enum(["camiseta", "short"]),
  etiqueta: z.string().trim().min(1, "Poné el talle").max(12),
  orden: z.coerce.number().int().min(0).max(9999),
});

export async function guardarTalle(datos: z.input<typeof esquemaTalle>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaTalle.safeParse(datos);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const { id: tid, ...fila } = v.data;
  const { error } = tid ? await s.db.from("talles").update(fila).eq("id", tid) : await s.db.from("talles").insert(fila);
  return errorDb(error, "Ese talle ya existe para esa prenda.") ?? ok("/admin/catalogo");
}

export async function borrarTalle(talleId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { error } = await s.db.from("talles").delete().eq("id", talleId);
  return errorDb(error) ?? ok("/admin/catalogo");
}

/** Registra una tipografía de Reetech ya subida al bucket público y la deja por defecto si se pide. */
export async function guardarTipografia(datos: { nombre: string; archivo_url: string | null; por_defecto: boolean }): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = z
    .object({ nombre: z.string().trim().min(1, "Poné el nombre de la tipografía").max(60), archivo_url: rutaPublica.nullable(), por_defecto: z.boolean() })
    .safeParse(datos);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Datos no válidos." };
  if (v.data.por_defecto) await s.db.from("tipografias").update({ por_defecto: false }).eq("por_defecto", true);
  const { error } = await s.db.from("tipografias").insert({ ...v.data, usuario_id: null });
  return errorDb(error) ?? ok("/admin/catalogo", "/disenar");
}

export async function definirTipografiaDefecto(tipografiaId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { data } = await s.db.from("tipografias").select("id").eq("id", tipografiaId).is("usuario_id", null).maybeSingle();
  if (!data) return { ok: false, error: "Solo se puede elegir una tipografía de Reetech." };
  await s.db.from("tipografias").update({ por_defecto: false }).eq("por_defecto", true);
  const { error } = await s.db.from("tipografias").update({ por_defecto: true }).eq("id", tipografiaId);
  return errorDb(error) ?? ok("/admin/catalogo", "/disenar");
}

// ---------------------------------------------------------------------------
// Textos del sitio y mensajes
// ---------------------------------------------------------------------------

const esquemaContenido = z.object({
  inicio_titulo: z.string().trim().max(120),
  inicio_bajada: z.string().trim().max(400),
  quienes_somos_texto: z.string().trim().max(8000),
  quienes_somos_imagenes: z.string().refine((s) => {
    try {
      const v = JSON.parse(s);
      return Array.isArray(v) && v.every((x) => typeof x === "string");
    } catch {
      return false;
    }
  }),
  contacto_texto: z.string().trim().max(4000),
  whatsapp: z
    .string()
    .trim()
    .regex(/^(\+?\d[\d\s-]{6,20})?$/, "El WhatsApp va solo con números, con código de país (ej.: 5493411234567)"),
  instagram: z.string().trim().max(60),
  plazo_entrega_semanas: z.string().regex(/^\d{1,2}$/, "El plazo de entrega va en semanas (número)"),
  email_avisos: z.union([z.literal(""), z.email("El email de avisos no es válido")]),
});

export async function guardarContenido(datos: Record<string, string>): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const v = esquemaContenido.safeParse(datos);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "Datos no válidos." };
  const filas = Object.entries(v.data).map(([clave, valor]) => ({ clave, valor }));
  const { error } = await s.db.from("contenido_sitio").upsert(filas, { onConflict: "clave" });
  return errorDb(error) ?? ok("/admin/textos", "/", "/quienes-somos", "/contacto");
}

export async function marcarMensaje(mensajeId: string, leido: boolean): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { error } = await s.db.from("mensajes_contacto").update({ leido }).eq("id", mensajeId);
  return errorDb(error) ?? ok("/admin/mensajes", "/admin");
}

export async function borrarMensaje(mensajeId: string): Promise<Resultado> {
  const s = await sesionAdmin();
  if (!s) return NO_AUTORIZADO;
  const { error } = await s.db.from("mensajes_contacto").delete().eq("id", mensajeId);
  return errorDb(error) ?? ok("/admin/mensajes", "/admin");
}
