import { COLOR_ESTADO, NOMBRE_ESTADO } from "@/lib/pedidos/estados";
import type { EstadoPedido } from "@/lib/tipos";

export function EtiquetaEstado({ estado }: { estado: EstadoPedido }) {
  return <span className={`inline-block whitespace-nowrap rounded-[3px] px-2 py-0.5 text-xs font-medium tracking-wide ${COLOR_ESTADO[estado]}`}>{NOMBRE_ESTADO[estado]}</span>;
}
