"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { esEstadoEditor } from "@/lib/disenador/tipos";
import { urlPublica } from "@/lib/env";
import { avisarAdministradorPedido, avisarCambioEstado } from "@/lib/email/avisos";
import { ESTADOS_DISENO_EN_CURSO } from "@/lib/pedidos/estados";
import { ErrorPedido, calcularPedido, filasParaGuardar } from "@/lib/pedidos/servidor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { PreviewUrls } from "@/lib/tipos";

type Resultado<T> = ({ ok: true } & T) | { ok: false; error: string; requiereConfirmacion?: boolean };

const MAX_ESTADO_BYTES = 1_500_000;

async function usuarioActual() {
  const db = await supabaseServidor();
  const { data } = await db.auth.getUser();
  return { db, usuario: data.user };
}

const esquemaGuardar = z.object({
  equipoId: z.uuid(),
  tipo: z.enum(["jugador", "arquero"]),
  estado: z.unknown(),
  previews: z
    .object({ frente: z.string(), espalda: z.string(), frente_limpia: z.string(), espalda_limpia: z.string() })
    .partial()
    .default({}),
  confirmarRevision: z.boolean().default(false),
});

export async function guardarDiseno(entrada: z.input<typeof esquemaGuardar>): Promise<Resultado<{ disenoId: string; volvioARevision: number | null }>> {
  const { db, usuario } = await usuarioActual();
  if (!usuario) return { ok: false, error: "Iniciá sesión para guardar el diseño." };
  const datos = esquemaGuardar.safeParse(entrada);
  if (!datos.success || !esEstadoEditor(datos.data.estado)) return { ok: false, error: "El diseño no es válido." };
  const { equipoId, tipo, previews, confirmarRevision } = datos.data;
  const estado = { ...datos.data.estado, tipo };
  if (JSON.stringify(estado).length > MAX_ESTADO_BYTES) {
    return { ok: false, error: "El diseño es demasiado pesado. Quitá alguna imagen grande y probá de nuevo." };
  }
  // Las imágenes del diseño tienen que estar subidas (no se guardan imágenes embebidas en la base).
  if (JSON.stringify(estado.lienzos).includes('"src":"data:')) return { ok: false, error: "Faltan subir imágenes del diseño." };

  const { data: equipo } = await db.from("equipos").select("id").eq("id", equipoId).maybeSingle();
  if (!equipo) return { ok: false, error: "No encontramos el equipo." };

  const { data: variante } = await db
    .from("variantes_prenda")
    .select("id")
    .eq("prenda", "camiseta")
    .eq("cuello", estado.cuello)
    .eq("manga", estado.manga)
    .eq("activa", true)
    .maybeSingle();
  if (!variante) return { ok: false, error: "La combinación de cuello y manga elegida no está disponible." };

  // Diseño bloqueado mientras su pedido está en revisión o aprobado: si cambia, vuelve a revisión.
  const { data: pedidoAbierto } = await db
    .from("pedidos")
    .select("id, numero, estado, tela_id, telefono, localidad, copia_disenos")
    .eq("equipo_id", equipoId)
    .in("estado", ESTADOS_DISENO_EN_CURSO)
    .maybeSingle();
  if (pedidoAbierto && !confirmarRevision) {
    return {
      ok: false,
      requiereConfirmacion: true,
      error: `Este diseño está en el pedido #${pedidoAbierto.numero}. Si guardás los cambios, el pedido vuelve a revisión.`,
    };
  }

  const prefijo = `${usuario.id}/`;
  const rutaValida = (r?: string) => !r || r.startsWith(prefijo);
  if (!Object.values(previews).every(rutaValida)) return { ok: false, error: "Imágenes del diseño no válidas." };
  const previewUrls: PreviewUrls = {
    ...(previews.frente && { frente: urlPublica("recursos", previews.frente) }),
    ...(previews.espalda && { espalda: urlPublica("recursos", previews.espalda) }),
    ...(previews.frente_limpia && { frente_limpia: previews.frente_limpia }),
    ...(previews.espalda_limpia && { espalda_limpia: previews.espalda_limpia }),
  };

  const { data: existente } = await db.from("disenos").select("id, preview_urls").eq("equipo_id", equipoId).eq("tipo", tipo).maybeSingle();
  let disenoId: string;
  const cambios = {
    variante_id: variante.id,
    plantilla_id: estado.plantillaId,
    estado_editor: estado,
    preview_urls: { ...(existente?.preview_urls ?? {}), ...previewUrls },
  };
  if (existente) {
    const { error } = await db.from("disenos").update(cambios).eq("id", existente.id);
    if (error) return { ok: false, error: "No se pudo guardar el diseño." };
    disenoId = existente.id;
  } else {
    const { data, error } = await db
      .from("disenos")
      .insert({ ...cambios, usuario_id: usuario.id, equipo_id: equipoId, tipo })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: "No se pudo guardar el diseño." };
    disenoId = data.id;
  }

  let volvioARevision: number | null = null;
  if (pedidoAbierto) {
    try {
      const { data: jugadores } = await db.from("pedido_jugadores").select("*").eq("pedido_id", pedidoAbierto.id).order("orden");
      const filas = (jugadores ?? []).map((j) => ({
        tipo: j.tipo,
        nombre: j.nombre,
        numero: String(j.numero),
        talle_camiseta: j.talle_camiseta,
        talle_short: j.talle_short,
      }));
      const calc = await calcularPedido(db, {
        equipoId,
        telaId: pedidoAbierto.tela_id,
        jugadores: filas,
        arqueroUsaJugador: Boolean(pedidoAbierto.copia_disenos?.arquero_usa_jugador),
      });
      const { data: talles } = await db.from("talles").select("prenda, etiqueta");
      const t = { camiseta: (talles ?? []).filter((x) => x.prenda === "camiseta").map((x) => x.etiqueta), short: (talles ?? []).filter((x) => x.prenda === "short").map((x) => x.etiqueta) };
      const { error } = await supabaseAdmin().rpc("guardar_pedido", {
        p_pedido_id: pedidoAbierto.id,
        p_pedido: {
          usuario_id: usuario.id,
          diseno_jugador_id: calc.disenos.jugador.id,
          diseno_arquero_id: calc.disenos.arquero?.id ?? "",
          copia_disenos: calc.copia,
          tela_id: calc.tela.id,
          total: calc.total.total,
          telefono: pedidoAbierto.telefono,
          localidad: pedidoAbierto.localidad,
        },
        p_jugadores: filasParaGuardar(calc, t),
      });
      if (error) throw error;
      volvioARevision = pedidoAbierto.numero;
      await avisarCambioEstado(pedidoAbierto.id, "en_revision");
      await avisarAdministradorPedido(pedidoAbierto.id, "el cliente cambió el diseño y volvió a revisión");
    } catch (e) {
      console.error("No se pudo actualizar el pedido abierto", e);
      return { ok: false, error: e instanceof ErrorPedido ? e.message : "Se guardó el diseño, pero no se pudo actualizar el pedido. Escribinos por WhatsApp." };
    }
  }

  revalidatePath("/cuenta");
  return { ok: true, disenoId, volvioARevision };
}

export async function compartirDiseno(disenoId: string): Promise<Resultado<{ codigo: string }>> {
  const { db, usuario } = await usuarioActual();
  if (!usuario) return { ok: false, error: "Iniciá sesión para compartir el diseño." };
  if (!z.uuid().safeParse(disenoId).success) return { ok: false, error: "Diseño no válido." };
  const { data: diseno } = await db.from("disenos").select("id, codigo_publico").eq("id", disenoId).maybeSingle();
  if (!diseno) return { ok: false, error: "No encontramos el diseño." };
  if (diseno.codigo_publico) return { ok: true, codigo: diseno.codigo_publico };
  const codigo = randomBytes(9).toString("base64url");
  const { error } = await db.from("disenos").update({ codigo_publico: codigo }).eq("id", disenoId);
  if (error) return { ok: false, error: "No se pudo generar el enlace." };
  return { ok: true, codigo };
}

export async function crearEquipo(nombre: string): Promise<Resultado<{ equipoId: string }>> {
  const { db, usuario } = await usuarioActual();
  if (!usuario) return { ok: false, error: "Iniciá sesión." };
  const limpio = z.string().trim().min(1).max(80).safeParse(nombre);
  if (!limpio.success) return { ok: false, error: "Ingresá un nombre de equipo (hasta 80 caracteres)." };
  const { data, error } = await db.from("equipos").insert({ usuario_id: usuario.id, nombre: limpio.data }).select("id").single();
  if (error || !data) return { ok: false, error: "No se pudo crear el equipo." };
  revalidatePath("/cuenta");
  return { ok: true, equipoId: data.id };
}

export async function renombrarEquipo(equipoId: string, nombre: string): Promise<Resultado<object>> {
  const { db, usuario } = await usuarioActual();
  if (!usuario) return { ok: false, error: "Iniciá sesión." };
  const limpio = z.string().trim().min(1).max(80).safeParse(nombre);
  if (!limpio.success || !z.uuid().safeParse(equipoId).success) return { ok: false, error: "Nombre no válido." };
  const { error } = await db.from("equipos").update({ nombre: limpio.data }).eq("id", equipoId);
  if (error) return { ok: false, error: "No se pudo renombrar el equipo." };
  revalidatePath("/cuenta");
  return { ok: true };
}

export async function eliminarEquipo(equipoId: string): Promise<Resultado<object>> {
  const { db, usuario } = await usuarioActual();
  if (!usuario) return { ok: false, error: "Iniciá sesión." };
  const { count } = await db.from("pedidos").select("id", { count: "exact", head: true }).eq("equipo_id", equipoId);
  if (count) return { ok: false, error: "El equipo tiene pedidos: no se puede borrar." };
  const { error } = await db.from("equipos").delete().eq("id", equipoId);
  if (error) return { ok: false, error: "No se pudo borrar el equipo." };
  revalidatePath("/cuenta");
  return { ok: true };
}

export async function registrarTipografia(nombre: string, ruta: string): Promise<Resultado<{ id: string; url: string }>> {
  const { db, usuario } = await usuarioActual();
  if (!usuario) return { ok: false, error: "Iniciá sesión para subir una tipografía." };
  const limpio = z.string().trim().min(1).max(60).safeParse(nombre);
  if (!limpio.success || !ruta.startsWith(`${usuario.id}/archivos/`) || !/\.(ttf|otf|woff)$/.test(ruta)) {
    return { ok: false, error: "Tipografía no válida." };
  }
  const url = urlPublica("recursos", ruta);
  const { data, error } = await db.from("tipografias").insert({ nombre: limpio.data, archivo_url: url, usuario_id: usuario.id }).select("id").single();
  if (error || !data) return { ok: false, error: "No se pudo registrar la tipografía." };
  return { ok: true, id: data.id, url };
}
