import type { EstadoPedido } from "../tipos";

export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  en_revision: "En revisión",
  cambios_pedidos: "Cambios pedidos",
  aprobado_pendiente_pago: "Aprobado, pendiente de pago",
  pagado: "Pagado",
  en_produccion: "En producción",
  listo_para_entregar: "Listo para entregar",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

export const ESTADOS: EstadoPedido[] = Object.keys(NOMBRE_ESTADO) as EstadoPedido[];

/** Estados con los colores de la marca: lo que espera al cliente en rojo, lo cerrado en neutro. */
export const COLOR_ESTADO: Record<EstadoPedido, string> = {
  en_revision: "bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-300",
  cambios_pedidos: "bg-red-50 text-vino ring-1 ring-inset ring-red-200",
  aprobado_pendiente_pago: "bg-rojo text-white",
  pagado: "bg-negro text-white",
  en_produccion: "bg-slate-800 text-white",
  listo_para_entregar: "bg-white text-negro ring-1 ring-inset ring-negro",
  entregado: "bg-slate-200 text-slate-700",
  cancelado: "bg-white text-slate-500 ring-1 ring-inset ring-slate-300 line-through decoration-slate-400",
};

/**
 * Cambios de estado que puede hacer el administrador desde el panel (sección 5 de la spec).
 * "Pagado" no está: solo lo asigna el servidor tras consultar el pago en Mercado Pago.
 */
export const TRANSICIONES_ADMIN: Record<EstadoPedido, EstadoPedido[]> = {
  en_revision: ["aprobado_pendiente_pago", "cambios_pedidos", "cancelado"],
  cambios_pedidos: ["cancelado"],
  aprobado_pendiente_pago: ["en_revision", "cancelado"],
  pagado: ["en_produccion"],
  en_produccion: ["listo_para_entregar"],
  listo_para_entregar: ["entregado"],
  entregado: [],
  cancelado: [],
};

export function puedeTransicionar(desde: EstadoPedido, hacia: EstadoPedido): boolean {
  return TRANSICIONES_ADMIN[desde].includes(hacia);
}

/** Estados en los que el diseño queda bloqueado para el cliente (si lo cambia, vuelve a revisión). */
export const ESTADOS_DISENO_EN_CURSO: EstadoPedido[] = ["en_revision", "aprobado_pendiente_pago"];

/** Estados en los que un pedido todavía no está cerrado y ocupa el diseño del equipo. */
export const ESTADOS_ABIERTOS: EstadoPedido[] = ["en_revision", "cambios_pedidos", "aprobado_pendiente_pago"];
