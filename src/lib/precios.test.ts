import { describe, expect, it } from "vitest";
import { armarTablaAdicionales, calcularTotal, precioConjunto } from "./precios";

const adicionales = armarTablaAdicionales([
  { variable: "cuello", opcion: "redondo", monto: 0 },
  { variable: "cuello", opcion: "v", monto: "500" },
  { variable: "cuello", opcion: "polo", monto: 2000.5 },
  { variable: "manga", opcion: "corta", monto: 0 },
  { variable: "manga", opcion: "larga", monto: 3000 },
]);

describe("precioConjunto", () => {
  it("suma tela + cuello + manga", () => {
    expect(precioConjunto(30000, adicionales, { cuello: "polo", manga: "larga" })).toBe(35000.5);
    expect(precioConjunto(30000, adicionales, { cuello: "redondo", manga: "corta" })).toBe(30000);
  });

  it("toma como 0 un adicional sin cargar", () => {
    expect(precioConjunto(100, { cuello: {}, manga: {} }, { cuello: "v", manga: "larga" })).toBe(100);
  });

  it("evita errores de punto flotante", () => {
    const t = armarTablaAdicionales([{ variable: "cuello", opcion: "v", monto: 0.2 }]);
    expect(precioConjunto(0.1, t, { cuello: "v", manga: "corta" })).toBe(0.3);
  });

  it("rechaza montos negativos", () => {
    expect(() => precioConjunto(-1, adicionales, { cuello: "v", manga: "corta" })).toThrow();
    expect(() => armarTablaAdicionales([{ variable: "manga", opcion: "corta", monto: -5 }])).toThrow();
  });
});

describe("calcularTotal", () => {
  it("suma cada conjunto con la variante de jugador o de arquero", () => {
    const r = calcularTotal({
      precioTela: 30000,
      adicionales,
      varianteJugador: { cuello: "v", manga: "corta" },
      varianteArquero: { cuello: "redondo", manga: "larga" },
      integrantes: [{ tipo: "jugador" }, { tipo: "arquero" }, { tipo: "jugador" }, { tipo: "jugador" }, { tipo: "jugador" }],
    });
    expect(r.precioJugador).toBe(30500);
    expect(r.precioArquero).toBe(33000);
    expect(r.cantidadJugadores).toBe(4);
    expect(r.cantidadArqueros).toBe(1);
    expect(r.cantidadConjuntos).toBe(5);
    expect(r.total).toBe(30500 * 4 + 33000);
    expect(r.preciosUnitarios).toEqual([30500, 33000, 30500, 30500, 30500]);
  });

  it("los arqueros usan la variante del jugador si no tienen diseño propio", () => {
    const r = calcularTotal({
      precioTela: 1000,
      adicionales,
      varianteJugador: { cuello: "polo", manga: "larga" },
      varianteArquero: null,
      integrantes: [{ tipo: "arquero" }, { tipo: "jugador" }],
    });
    expect(r.precioArquero).toBe(r.precioJugador);
    expect(r.total).toBe(2 * 6000.5);
  });

  it("caso de 25 jugadores y 2 arqueros", () => {
    const integrantes = [
      ...Array.from({ length: 25 }, () => ({ tipo: "jugador" as const })),
      { tipo: "arquero" as const },
      { tipo: "arquero" as const },
    ];
    const r = calcularTotal({
      precioTela: 28999.99,
      adicionales,
      varianteJugador: { cuello: "redondo", manga: "corta" },
      varianteArquero: { cuello: "redondo", manga: "larga" },
      integrantes,
    });
    expect(r.total).toBe(Math.round((28999.99 * 25 + 31999.99 * 2) * 100) / 100);
  });
});
