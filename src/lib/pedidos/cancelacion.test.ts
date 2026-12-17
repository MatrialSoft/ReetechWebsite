import { describe, expect, it, vi } from "vitest";
import { cancelarVencidos, debeCancelarse, puedePagar, type PedidoParaVencer } from "./cancelacion";

const aprobado = (aprobado_en: string, id = "p1"): PedidoParaVencer => ({ id, estado: "aprobado_pendiente_pago", aprobado_en });

describe("debeCancelarse", () => {
  const ahora = new Date("2026-12-10T12:00:00-03:00");

  it("cancela a los 3 días exactos de la aprobación", () => {
    expect(debeCancelarse(aprobado("2026-12-07T12:00:00-03:00"), ahora)).toBe(true);
  });

  it("no cancela antes de los 3 días", () => {
    expect(debeCancelarse(aprobado("2026-12-07T12:00:01-03:00"), ahora)).toBe(false);
  });

  it("no cancela pedidos que no están esperando el pago", () => {
    for (const estado of ["en_revision", "pagado", "cambios_pedidos", "cancelado"] as const) {
      expect(debeCancelarse({ id: "x", estado, aprobado_en: "2026-01-01T00:00:00Z" }, ahora)).toBe(false);
    }
  });

  it("puedePagar es el complemento dentro del plazo", () => {
    expect(puedePagar(aprobado("2026-12-09T12:00:00-03:00"), ahora)).toBe(true);
    expect(puedePagar(aprobado("2026-12-01T12:00:00-03:00"), ahora)).toBe(false);
    expect(puedePagar({ id: "x", estado: "en_revision", aprobado_en: null }, ahora)).toBe(false);
  });
});

describe("cancelarVencidos", () => {
  it("cancela y avisa solo los vencidos, y respeta un pago de último momento", async () => {
    const ahora = new Date("2026-12-10T12:00:00Z");
    const cancelar = vi.fn(async (id: string) => id !== "pagado-justo");
    const avisar = vi.fn(async () => {});
    const r = await cancelarVencidos(ahora, {
      buscarPendientes: async () => [
        aprobado("2026-12-01T00:00:00Z", "vencido"),
        aprobado("2026-12-09T00:00:00Z", "en-plazo"),
        aprobado("2026-12-01T00:00:00Z", "pagado-justo"),
      ],
      cancelar,
      avisar,
    });
    expect(r).toEqual(["vencido"]);
    expect(cancelar).toHaveBeenCalledTimes(2);
    expect(avisar).toHaveBeenCalledWith("vencido");
    expect(avisar).toHaveBeenCalledTimes(1);
  });

  it("un error al avisar no frena las demás cancelaciones", async () => {
    const r = await cancelarVencidos(new Date("2026-12-10T00:00:00Z"), {
      buscarPendientes: async () => [aprobado("2026-11-01T00:00:00Z", "a"), aprobado("2026-11-01T00:00:00Z", "b")],
      cancelar: async () => true,
      avisar: async (id) => {
        if (id === "a") throw new Error("smtp caído");
      },
    });
    expect(r).toEqual(["a", "b"]);
  });
});
