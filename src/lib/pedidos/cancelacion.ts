// Cancelación automática: un pedido aprobado que no se paga en 3 días pasa a "Cancelado" (Flujo 4).

import type { EstadoPedido } from "../tipos";

export const DIAS_PARA_PAGAR = 3;
const MS_DIA = 24 * 60 * 60 * 1000;

export interface PedidoParaVencer {
  id: string;
  estado: EstadoPedido;
  aprobado_en: string | null;
}

export function venceElPago(aprobadoEn: string | Date): Date {
  return new Date(new Date(aprobadoEn).getTime() + DIAS_PARA_PAGAR * MS_DIA);
}

/** true si el pedido sigue esperando el pago y ya pasaron 3 días desde la aprobación. */
export function debeCancelarse(pedido: PedidoParaVencer, ahora: Date): boolean {
  if (pedido.estado !== "aprobado_pendiente_pago" || !pedido.aprobado_en) return false;
  return ahora.getTime() >= venceElPago(pedido.aprobado_en).getTime();
}

/** true si el cliente todavía puede pagar (aprobado y dentro del plazo). */
export function puedePagar(pedido: PedidoParaVencer, ahora: Date): boolean {
  return pedido.estado === "aprobado_pendiente_pago" && !!pedido.aprobado_en && !debeCancelarse(pedido, ahora);
}

export interface DependenciasCancelacion {
  buscarPendientes: () => Promise<PedidoParaVencer[]>;
  /** Cancela solo si sigue "aprobado_pendiente_pago" (evita pisar un pago que llegó a último momento). Devuelve true si lo canceló. */
  cancelar: (id: string) => Promise<boolean>;
  avisar: (id: string) => Promise<void>;
}

export async function cancelarVencidos(ahora: Date, deps: DependenciasCancelacion): Promise<string[]> {
  const pendientes = await deps.buscarPendientes();
  const cancelados: string[] = [];
  for (const p of pendientes) {
    if (!debeCancelarse(p, ahora)) continue;
    if (await deps.cancelar(p.id)) {
      cancelados.push(p.id);
      try {
        await deps.avisar(p.id);
      } catch (e) {
        console.error("No se pudo avisar la cancelación del pedido", p.id, e);
      }
    }
  }
  return cancelados;
}
