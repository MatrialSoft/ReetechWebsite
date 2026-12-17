import { NextResponse, type NextRequest } from "next/server";
import { avisarCambioEstado } from "@/lib/email/avisos";
import { cancelarVencidos } from "@/lib/pedidos/cancelacion";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Tarea diaria (Vercel Cron): cancela los pedidos aprobados que llevan 3 días sin pago.
export async function GET(request: NextRequest) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "no autorizado" }, { status: 401 });
  }
  const db = supabaseAdmin();
  const cancelados = await cancelarVencidos(new Date(), {
    buscarPendientes: async () => {
      const { data } = await db.from("pedidos").select("id, estado, aprobado_en").eq("estado", "aprobado_pendiente_pago");
      return data ?? [];
    },
    cancelar: async (id) => {
      const { data } = await db.from("pedidos").update({ estado: "cancelado" }).eq("id", id).eq("estado", "aprobado_pendiente_pago").select("id");
      return (data ?? []).length > 0;
    },
    avisar: (id) => avisarCambioEstado(id, "cancelado"),
  });
  return NextResponse.json({ ok: true, cancelados });
}
