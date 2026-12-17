import { NextResponse, type NextRequest } from "next/server";
import { avisarAdministrador } from "@/lib/email/avisos";
import { obtenerPago } from "@/lib/mercadopago/api";
import { verificarFirma } from "@/lib/mercadopago/firma";
import { procesarNotificacionPago } from "@/lib/mercadopago/notificaciones";
import { alConfirmarPago } from "@/lib/pedidos/al-pagar";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Notificaciones de Mercado Pago (webhooks). Se verifica la firma, se consulta el pago en la API
// y cada evento se procesa una sola vez (tabla eventos_pago).
export async function POST(request: NextRequest) {
  const url = request.nextUrl;
  const cuerpo = await request.json().catch(() => ({}) as Record<string, unknown>);
  const tipo = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? (cuerpo as { type?: string }).type;
  const dataId = url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? String((cuerpo as { data?: { id?: unknown } }).data?.id ?? "");

  const secreto = process.env.MP_WEBHOOK_SECRET ?? "";
  if (!verificarFirma({ xSignature: request.headers.get("x-signature"), xRequestId: request.headers.get("x-request-id"), dataId }, secreto)) {
    console.warn("Notificación de Mercado Pago con firma inválida", { dataId, tipo });
    return NextResponse.json({ error: "firma inválida" }, { status: 401 });
  }
  if (tipo !== "payment" || !dataId) return NextResponse.json({ ok: true, resultado: "ignorada" });

  const db = supabaseAdmin();
  try {
    const resultado = await procesarNotificacionPago(dataId, {
      obtenerPago,
      registrarEvento: async ({ paymentId, estado, pedidoId, payload }) => {
        const { error } = await db.from("eventos_pago").insert({
          mp_payment_id: paymentId,
          estado,
          pedido_id: pedidoId && /^[0-9a-f-]{36}$/.test(pedidoId) ? pedidoId : null,
          payload,
        });
        if (error?.code === "23505") return false; // ya procesada
        if (error) throw error;
        return true;
      },
      obtenerPedido: async (pedidoId) => {
        if (!/^[0-9a-f-]{36}$/.test(pedidoId)) return null;
        const { data } = await db.from("pedidos").select("id, estado, total").eq("id", pedidoId).maybeSingle();
        return data ? { ...data, total: Number(data.total) } : null;
      },
      marcarPagado: async (pedidoId, paymentId) => {
        const { data } = await db
          .from("pedidos")
          .update({ estado: "pagado", pagado_en: new Date().toISOString(), mp_payment_id: paymentId })
          .eq("id", pedidoId)
          .eq("estado", "aprobado_pendiente_pago")
          .select("id");
        return (data ?? []).length > 0;
      },
      alConfirmarPago,
      alertar: async (mensaje, datos) => {
        console.error(mensaje, datos);
        await avisarAdministrador(`Revisar pago: ${mensaje}`, Object.entries(datos).map(([k, v]) => `${k}: ${String(v)}`));
      },
    });
    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error("Error procesando la notificación de pago", e);
    // 500: Mercado Pago reintenta más tarde.
    return NextResponse.json({ error: "error interno" }, { status: 500 });
  }
}
