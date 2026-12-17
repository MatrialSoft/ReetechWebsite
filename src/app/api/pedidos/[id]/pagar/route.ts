import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { SITE_URL } from "@/lib/env";
import { crearPreferencia } from "@/lib/mercadopago/api";
import { puedePagar, venceElPago } from "@/lib/pedidos/cancelacion";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";

// Flujo 4, paso 5: el servidor crea la preferencia con el total guardado (nunca con datos del navegador).
export async function POST(_: NextRequest, ctx: RouteContext<"/api/pedidos/[id]/pagar">) {
  const { id } = await ctx.params;
  const volver = (motivo: string) => NextResponse.redirect(`${SITE_URL}/cuenta/pedidos/${id}?pago=${motivo}`, 303);
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "Pedido no válido" }, { status: 400 });

  const db = await supabaseServidor();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.redirect(`${SITE_URL}/ingresar?next=/cuenta/pedidos/${id}`, 303);

  const { data: pedido } = await db.from("pedidos").select("id, numero, estado, total, aprobado_en, email_cliente, nombre_equipo, usuario_id").eq("id", id).maybeSingle();
  if (!pedido || pedido.usuario_id !== auth.user.id) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  if (!puedePagar(pedido, new Date())) return volver("no_disponible");

  try {
    const preferencia = await crearPreferencia({
      pedidoId: pedido.id,
      numero: pedido.numero,
      equipo: pedido.nombre_equipo,
      total: Number(pedido.total),
      email: pedido.email_cliente,
      urlBase: SITE_URL,
      vence: venceElPago(pedido.aprobado_en!),
    });
    await supabaseAdmin().from("pedidos").update({ mp_preference_id: preferencia.id }).eq("id", pedido.id);
    return NextResponse.redirect(preferencia.init_point, 303);
  } catch (e) {
    console.error("No se pudo crear la preferencia", e);
    return volver("error");
  }
}
