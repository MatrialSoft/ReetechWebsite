"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { avisarAdministradorPedido, avisarCambioEstado } from "@/lib/email/avisos";
import { MINIMO_CONJUNTOS } from "@/lib/lista";
import { ESTADOS_ABIERTOS } from "@/lib/pedidos/estados";
import { ErrorPedido, calcularPedido, esquemaEnvio, filasParaGuardar } from "@/lib/pedidos/servidor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";

export type ResultadoEnvio = { ok: true; pedidoId: string } | { ok: false; error: string; confirmarRepetidos?: number[] };

/** Flujo 4, pasos 1 y 2: el servidor recalcula el total y guarda el pedido "En revisión". */
export async function enviarPedido(entrada: z.input<typeof esquemaEnvio>): Promise<ResultadoEnvio> {
  const db = await supabaseServidor();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return { ok: false, error: "Iniciá sesión para enviar el pedido." };

  const datos = esquemaEnvio.safeParse(entrada);
  if (!datos.success) return { ok: false, error: datos.error.issues[0]?.message ?? "Revisá los datos del pedido." };

  try {
    const calc = await calcularPedido(db, datos.data);
    if (calc.lista.hayErrores) return { ok: false, error: "Hay filas incompletas o con talles que no existen. Corregilas antes de enviar." };
    if (!calc.lista.minimoAlcanzado) return { ok: false, error: `El pedido tiene que tener al menos ${MINIMO_CONJUNTOS} conjuntos.` };
    if (calc.lista.numerosRepetidos.length && !datos.data.confirmarRepetidos) {
      return { ok: false, error: "Hay números repetidos.", confirmarRepetidos: calc.lista.numerosRepetidos };
    }

    const { data: perfil } = await db.from("perfiles").select("nombre, apellido, email").eq("id", auth.user.id).single();
    if (!perfil) return { ok: false, error: "No encontramos tu perfil." };

    const { data: abierto } = await db.from("pedidos").select("id, numero, estado").eq("equipo_id", calc.equipo.id).in("estado", ESTADOS_ABIERTOS).maybeSingle();
    if (abierto && abierto.estado !== "cambios_pedidos") {
      return { ok: false, error: `Ya hay un pedido en curso para este equipo (#${abierto.numero}). Podés verlo en Mis pedidos.` };
    }

    const { data: talles } = await db.from("talles").select("prenda, etiqueta");
    const t = {
      camiseta: (talles ?? []).filter((x) => x.prenda === "camiseta").map((x) => x.etiqueta),
      short: (talles ?? []).filter((x) => x.prenda === "short").map((x) => x.etiqueta),
    };

    const { data: pedidoId, error } = await supabaseAdmin().rpc("guardar_pedido", {
      p_pedido_id: abierto?.id ?? null,
      p_pedido: {
        usuario_id: auth.user.id,
        equipo_id: calc.equipo.id,
        diseno_jugador_id: calc.disenos.jugador.id,
        diseno_arquero_id: calc.disenos.arquero?.id ?? "",
        copia_disenos: calc.copia,
        tela_id: calc.tela.id,
        total: calc.total.total,
        nombre_cliente: perfil.nombre,
        apellido_cliente: perfil.apellido,
        email_cliente: perfil.email,
        nombre_equipo: calc.equipo.nombre,
        telefono: datos.data.telefono,
        localidad: datos.data.localidad,
      },
      p_jugadores: filasParaGuardar(calc, t),
    });
    if (error || !pedidoId) {
      console.error("guardar_pedido", error);
      return { ok: false, error: "No se pudo guardar el pedido. Probá de nuevo." };
    }

    await avisarCambioEstado(pedidoId, "en_revision");
    await avisarAdministradorPedido(pedidoId, abierto ? "el cliente reenvió el pedido con cambios" : "nuevo pedido para revisar");
    revalidatePath("/cuenta/pedidos");
    return { ok: true, pedidoId };
  } catch (e) {
    if (e instanceof ErrorPedido) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "No se pudo enviar el pedido." };
  }
}
