import "server-only";
import { avisarAdministradorPedido, avisarCambioEstado } from "../email/avisos";
import { pdfDePedido } from "../pdf/pedido";
import { supabaseAdmin } from "../supabase/admin";
import type { Pedido } from "../tipos";

/**
 * Flujo 4, paso 7: con el pago confirmado se genera el PDF del pedido (para producción) y se envían
 * los emails. Los archivos de producción por pieza (SVG/PNG) son la etapa 10: mientras se use el
 * modelo provisorio, el panel los marca como "referencia".
 */
export async function alConfirmarPago(pedidoId: string): Promise<void> {
  const db = supabaseAdmin();
  const { data: pedido } = await db.from("pedidos").select("*").eq("id", pedidoId).single();
  if (pedido) {
    try {
      const pdf = await pdfDePedido(db, pedido as Pedido, true);
      const ruta = `pedidos/${pedidoId}/pedido-${pedido.numero}.pdf`;
      const { error } = await db.storage.from("privado").upload(ruta, pdf, { contentType: "application/pdf", upsert: true });
      if (!error) await db.from("pedidos").update({ pdf_url: ruta }).eq("id", pedidoId);
    } catch (e) {
      console.error("No se pudo generar el PDF del pedido pagado", e);
    }
  }
  await avisarCambioEstado(pedidoId, "pagado");
  await avisarAdministradorPedido(pedidoId, "pago confirmado");
}
