import { describe, expect, it } from "vitest";
import { aplicarMapeo, detectarMapeo, parsearTabla, validarLista, type FilaLista } from "./lista";

const talles = { camiseta: ["S", "M", "L", "XL", "10", "12"], short: ["S", "M", "L", "XL", "10", "12"] };
const fila = (p: Partial<FilaLista> = {}): FilaLista => ({
  tipo: "jugador",
  nombre: "PÉREZ",
  numero: "10",
  talle_camiseta: "M",
  talle_short: "M",
  ...p,
});

describe("validarLista", () => {
  it("acepta una lista completa y cuenta conjuntos", () => {
    const filas = [1, 2, 3, 4].map((n) => fila({ numero: String(n) })).concat(fila({ numero: "1", tipo: "arquero" }));
    filas[4].numero = "99";
    const r = validarLista(filas, talles);
    expect(r.hayErrores).toBe(false);
    expect(r.totalConjuntos).toBe(5);
    expect(r.cantidadArqueros).toBe(1);
    expect(r.minimoAlcanzado).toBe(true);
    expect(r.resumen.jugador.camiseta).toEqual({ M: 4 });
    expect(r.resumen.arquero.short).toEqual({ M: 1 });
  });

  it("exige un mínimo de 5 conjuntos sumando jugadores y arqueros", () => {
    const r = validarLista([fila(), fila({ numero: "2" }), fila({ numero: "3", tipo: "arquero" }), fila({ numero: "4" })], talles);
    expect(r.minimoAlcanzado).toBe(false);
  });

  it("marca números repetidos sin bloquear", () => {
    const r = validarLista([fila({ numero: "7" }), fila({ numero: "7" }), fila({ numero: "8" })], talles);
    expect(r.numerosRepetidos).toEqual([7]);
    expect(r.filas.map((f) => f.numeroRepetido)).toEqual([true, true, false]);
    expect(r.hayErrores).toBe(false);
  });

  it("marca filas incompletas", () => {
    const r = validarLista([fila({ nombre: " ", numero: "" , talle_short: "" })], talles);
    expect(r.hayErrores).toBe(true);
    expect(r.filas[0].errores).toEqual(["Falta el nombre", "Falta el número", "Falta el talle de short"]);
  });

  it("marca talles que no existen y acepta minúsculas", () => {
    const r = validarLista([fila({ talle_camiseta: "xxl" }), fila({ numero: "3", talle_camiseta: "xl", talle_short: "l" })], talles);
    expect(r.filas[0].errores).toEqual(['El talle de camiseta "xxl" no existe']);
    expect(r.filas[1].errores).toEqual([]);
    expect(r.resumen.jugador.camiseta).toEqual({ XL: 1 });
  });

  it("rechaza números fuera de rango o no enteros", () => {
    const r = validarLista([fila({ numero: "1000" }), fila({ numero: "7.5" }), fila({ numero: "-1" })], talles);
    expect(r.filas.every((f) => f.errores.includes("El número debe ser un entero entre 0 y 999"))).toBe(true);
  });
});

describe("pegado desde planilla", () => {
  it("parsea texto tabulado de Excel con encabezado", () => {
    const texto = "Nombre\tNúmero\tTalle camiseta\tTalle short\tArquero\nGÓMEZ\t1\tL\tL\tsí\nDÍAZ\t9\tm\tM\t\r\n";
    const matriz = parsearTabla(texto);
    const { mapeo, tieneEncabezado } = detectarMapeo(matriz);
    expect(tieneEncabezado).toBe(true);
    const filas = aplicarMapeo(matriz, mapeo, tieneEncabezado);
    expect(filas).toEqual([
      { nombre: "GÓMEZ", numero: "1", talle_camiseta: "L", talle_short: "L", tipo: "arquero" },
      { nombre: "DÍAZ", numero: "9", talle_camiseta: "m", talle_short: "M", tipo: "jugador" },
    ]);
  });

  it("parsea CSV con punto y coma y comillas", () => {
    const matriz = parsearTabla('"PÉREZ; JUAN";10;M;M\nLÓPEZ;5;S;S');
    expect(matriz).toEqual([["PÉREZ; JUAN", "10", "M", "M"], ["LÓPEZ", "5", "S", "S"]]);
    const { mapeo, tieneEncabezado } = detectarMapeo(matriz);
    expect(tieneEncabezado).toBe(false);
    expect(aplicarMapeo(matriz, mapeo, tieneEncabezado)[0].nombre).toBe("PÉREZ; JUAN");
  });

  it("valida una lista pegada de 25 jugadores y 2 arqueros", () => {
    const lineas = ["Nombre\tNúmero\tCamiseta\tShort\tTipo"];
    for (let i = 1; i <= 25; i++) lineas.push(`JUGADOR ${i}\t${i + 1}\tM\tL\tjugador`);
    lineas.push("ARQUERO A\t1\tXL\tXL\tarquero", "ARQUERO B\t12\tL\tL\tarquero");
    const matriz = parsearTabla(lineas.join("\n"));
    const d = detectarMapeo(matriz);
    const r = validarLista(aplicarMapeo(matriz, d.mapeo, d.tieneEncabezado), talles);
    expect(r.totalConjuntos).toBe(27);
    expect(r.cantidadArqueros).toBe(2);
    expect(r.hayErrores).toBe(false);
    expect(r.numerosRepetidos).toEqual([12]);
  });
});
