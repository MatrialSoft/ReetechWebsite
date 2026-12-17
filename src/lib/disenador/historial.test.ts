import { describe, expect, it } from "vitest";
import { Historial } from "./historial";

describe("Historial", () => {
  it("deshace y rehace", () => {
    const h = new Historial();
    h.reiniciar("a");
    h.registrar("b");
    h.registrar("c");
    expect(h.deshacer()).toBe("b");
    expect(h.deshacer()).toBe("a");
    expect(h.deshacer()).toBeNull();
    expect(h.rehacer()).toBe("b");
  });

  it("un cambio nuevo descarta lo rehacible", () => {
    const h = new Historial();
    h.reiniciar("a");
    h.registrar("b");
    h.deshacer();
    h.registrar("x");
    expect(h.puedeRehacer).toBe(false);
    expect(h.deshacer()).toBe("a");
  });

  it("ignora estados repetidos y respeta el límite", () => {
    const h = new Historial(3);
    h.reiniciar("a");
    h.registrar("a");
    expect(h.puedeDeshacer).toBe(false);
    h.registrar("b");
    h.registrar("c");
    h.registrar("d");
    expect(h.deshacer()).toBe("c");
    expect(h.deshacer()).toBe("b");
    expect(h.deshacer()).toBeNull();
  });
});
