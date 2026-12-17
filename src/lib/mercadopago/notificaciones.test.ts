import { describe, expect, it, vi } from "vitest";
import { procesarNotificacionPago, type DependenciasNotificacion, type PagoMP, type PedidoParaPago } from "./notificaciones";
import { armarManifiesto, firmar, verificarFirma } from "./firma";

function escenario(pago: PagoMP | null, pedido: PedidoParaPago | null) {
  const eventos = new Set<string>();
  const estado = { pedido: pedido ? { ...pedido } : null };
  const deps: DependenciasNotificacion = {
    obtenerPago: vi.fn(async () => pago),
    registrarEvento: vi.fn(async ({ paymentId, estado: e }) => {
      const clave = `${paymentId}:${e}`;
      if (eventos.has(clave)) return false;
      eventos.add(clave);
      return true;
    }),
    obtenerPedido: vi.fn(async () => (estado.pedido ? { ...estado.pedido } : null)),
    marcarPagado: vi.fn(async () => {
      if (estado.pedido?.estado !== "aprobado_pendiente_pago") return false;
      estado.pedido.estado = "pagado";
      return true;
    }),
    alConfirmarPago: vi.fn(async () => {}),
    alertar: vi.fn(async () => {}),
  };
  return { deps, estado };
}

const pagoAprobado: PagoMP = { id: "123", status: "approved", external_reference: "ped-1", transaction_amount: 150000, currency_id: "ARS" };
const pedidoAprobado: PedidoParaPago = { id: "ped-1", estado: "aprobado_pendiente_pago", total: 150000 };

describe("procesarNotificacionPago", () => {
  it("marca el pedido como pagado con un pago aprobado consultado en la API", async () => {
    const { deps, estado } = escenario(pagoAprobado, pedidoAprobado);
    expect(await procesarNotificacionPago("123", deps)).toBe("pagado");
    expect(estado.pedido?.estado).toBe("pagado");
    expect(deps.alConfirmarPago).toHaveBeenCalledWith("ped-1");
  });

  it("procesa una sola vez una notificación repetida", async () => {
    const { deps } = escenario(pagoAprobado, pedidoAprobado);
    await procesarNotificacionPago("123", deps);
    expect(await procesarNotificacionPago("123", deps)).toBe("duplicada");
    expect(deps.alConfirmarPago).toHaveBeenCalledTimes(1);
  });

  it("un pago rechazado o pendiente no cambia el pedido", async () => {
    for (const status of ["rejected", "pending", "in_process"]) {
      const { deps, estado } = escenario({ ...pagoAprobado, status }, pedidoAprobado);
      expect(await procesarNotificacionPago("123", deps)).toBe("registrada");
      expect(estado.pedido?.estado).toBe("aprobado_pendiente_pago");
    }
  });

  it("pendiente y luego aprobado del mismo pago: se procesan los dos eventos", async () => {
    const pagoMutable = { ...pagoAprobado, status: "pending" };
    const { deps, estado } = escenario(pagoMutable, pedidoAprobado);
    deps.obtenerPago = vi.fn(async () => ({ ...pagoMutable }));
    expect(await procesarNotificacionPago("123", deps)).toBe("registrada");
    pagoMutable.status = "approved";
    expect(await procesarNotificacionPago("123", deps)).toBe("pagado");
    expect(estado.pedido?.estado).toBe("pagado");
  });

  it("no marca pagado si el monto es menor al total", async () => {
    const { deps, estado } = escenario({ ...pagoAprobado, transaction_amount: 100 }, pedidoAprobado);
    expect(await procesarNotificacionPago("123", deps)).toBe("requiere_revision");
    expect(estado.pedido?.estado).toBe("aprobado_pendiente_pago");
    expect(deps.alertar).toHaveBeenCalled();
  });

  it("no marca pagado un pedido cancelado y pide revisión", async () => {
    const { deps, estado } = escenario(pagoAprobado, { ...pedidoAprobado, estado: "cancelado" });
    expect(await procesarNotificacionPago("123", deps)).toBe("requiere_revision");
    expect(estado.pedido?.estado).toBe("cancelado");
  });

  it("ignora ids inválidos sin consultar la API", async () => {
    const { deps } = escenario(pagoAprobado, pedidoAprobado);
    expect(await procesarNotificacionPago("abc;drop", deps)).toBe("ignorada");
    expect(deps.obtenerPago).not.toHaveBeenCalled();
  });

  it("pago inexistente en la API", async () => {
    const { deps } = escenario(null, pedidoAprobado);
    expect(await procesarNotificacionPago("999", deps)).toBe("pago_inexistente");
  });

  it("pago sin pedido asociado", async () => {
    const { deps } = escenario({ ...pagoAprobado, external_reference: null }, null);
    expect(await procesarNotificacionPago("123", deps)).toBe("sin_pedido");
  });
});

describe("verificarFirma", () => {
  const secreto = "secreto-de-prueba";
  const ahora = 1_765_800_000_000;
  const ts = String(Math.floor(ahora / 1000));
  const v1 = firmar(armarManifiesto("123", "req-1", ts), secreto);

  it("acepta una firma válida", () => {
    expect(verificarFirma({ xSignature: `ts=${ts},v1=${v1}`, xRequestId: "req-1", dataId: "123" }, secreto)).toBe(true);
  });

  it("rechaza una firma alterada, otro id u otro ts", () => {
    const alterada = v1.slice(0, -1) + (v1.endsWith("0") ? "1" : "0");
    expect(verificarFirma({ xSignature: `ts=${ts},v1=${alterada}`, xRequestId: "req-1", dataId: "123" }, secreto)).toBe(false);
    expect(verificarFirma({ xSignature: `ts=${ts},v1=${v1}`, xRequestId: "req-1", dataId: "124" }, secreto)).toBe(false);
    expect(verificarFirma({ xSignature: `ts=${Number(ts) + 1},v1=${v1}`, xRequestId: "req-1", dataId: "123" }, secreto)).toBe(false);
  });

  it("rechaza sin firma o sin clave secreta configurada", () => {
    expect(verificarFirma({ xSignature: null, xRequestId: "req-1", dataId: "123" }, secreto)).toBe(false);
    expect(verificarFirma({ xSignature: `ts=${ts},v1=${v1}`, xRequestId: "req-1", dataId: "123" }, "")).toBe(false);
    expect(verificarFirma({ xSignature: `ts=${ts},v1=zz`, xRequestId: "req-1", dataId: "123" }, secreto)).toBe(false);
  });
});
