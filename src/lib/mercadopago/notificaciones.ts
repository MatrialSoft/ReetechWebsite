// Procesamiento de notificaciones de pago (Flujo 4, pasos 6 y 7).
// Nunca se confía en el contenido de la notificación: el servidor consulta el pago en la API.

export interface PagoMP {
  id: string;
  status: string; // approved | pending | in_process | rejected | cancelled | refunded | charged_back ...
  external_reference: string | null;
  transaction_amount: number;
  currency_id: string;
}

export interface PedidoParaPago {
  id: string;
  estado: string;
  total: number;
}

export interface DependenciasNotificacion {
  obtenerPago: (paymentId: string) => Promise<PagoMP | null>;
  /** Registra el evento (pago + estado). Devuelve false si ya se había registrado (notificación repetida). */
  registrarEvento: (e: { paymentId: string; estado: string; pedidoId: string | null; payload: unknown }) => Promise<boolean>;
  obtenerPedido: (pedidoId: string) => Promise<PedidoParaPago | null>;
  /** Marca "pagado" solo si el pedido sigue "aprobado_pendiente_pago". Devuelve true si lo cambió. */
  marcarPagado: (pedidoId: string, paymentId: string) => Promise<boolean>;
  alConfirmarPago: (pedidoId: string) => Promise<void>;
  /** Pago aprobado que no se pudo aplicar (monto distinto, pedido vencido): requiere revisión manual. */
  alertar: (mensaje: string, datos: Record<string, unknown>) => Promise<void>;
}

export type ResultadoNotificacion =
  | "ignorada"
  | "pago_inexistente"
  | "duplicada"
  | "sin_pedido"
  | "registrada"
  | "pagado"
  | "requiere_revision";

export async function procesarNotificacionPago(paymentId: string, deps: DependenciasNotificacion): Promise<ResultadoNotificacion> {
  if (!/^\d{1,20}$/.test(paymentId)) return "ignorada";

  const pago = await deps.obtenerPago(paymentId);
  if (!pago) return "pago_inexistente";

  const pedidoId = pago.external_reference;
  const nuevo = await deps.registrarEvento({ paymentId: pago.id, estado: pago.status, pedidoId, payload: pago });
  if (!nuevo) return "duplicada";

  if (!pedidoId) return "sin_pedido";
  const pedido = await deps.obtenerPedido(pedidoId);
  if (!pedido) return "sin_pedido";

  // Rechazado, pendiente o en proceso: el pedido sigue "Aprobado, pendiente de pago".
  if (pago.status !== "approved") return "registrada";

  const montoCorrecto = pago.currency_id === "ARS" && Math.round(pago.transaction_amount * 100) >= Math.round(pedido.total * 100);
  if (!montoCorrecto) {
    await deps.alertar("Pago aprobado con monto distinto al total del pedido", { pedidoId, paymentId, monto: pago.transaction_amount, total: pedido.total });
    return "requiere_revision";
  }

  if (pedido.estado === "pagado") return "duplicada";
  if (pedido.estado !== "aprobado_pendiente_pago") {
    await deps.alertar("Pago aprobado para un pedido que no esperaba pago", { pedidoId, paymentId, estado: pedido.estado });
    return "requiere_revision";
  }

  const cambio = await deps.marcarPagado(pedidoId, pago.id);
  if (!cambio) return "duplicada";
  await deps.alConfirmarPago(pedidoId);
  return "pagado";
}
