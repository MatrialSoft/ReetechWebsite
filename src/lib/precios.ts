// Cálculo del precio por conjunto y del total del pedido (Módulo 6).
// Se usa en el servidor para el total que se guarda y se cobra; el navegador solo lo muestra.
// Todos los cálculos se hacen en centavos para evitar errores de redondeo.

import type { Cuello, Manga, TipoDiseno } from "./tipos";

export interface TablaAdicionales {
  cuello: Partial<Record<Cuello, number>>;
  manga: Partial<Record<Manga, number>>;
}

export interface VarianteElegida {
  cuello: Cuello;
  manga: Manga;
}

const aCentavos = (monto: number) => Math.round(monto * 100);
const aPesos = (centavos: number) => centavos / 100;

export function armarTablaAdicionales(
  filas: { variable: "cuello" | "manga"; opcion: string; monto: number | string }[],
): TablaAdicionales {
  const tabla: TablaAdicionales = { cuello: {}, manga: {} };
  for (const f of filas) {
    const monto = Number(f.monto);
    if (!Number.isFinite(monto) || monto < 0) throw new Error(`Monto inválido para ${f.variable} ${f.opcion}`);
    if (f.variable === "cuello") tabla.cuello[f.opcion as Cuello] = monto;
    else tabla.manga[f.opcion as Manga] = monto;
  }
  return tabla;
}

/** Precio de un conjunto: tela + adicional de cuello + adicional de manga. Un adicional sin cargar vale 0. */
export function precioConjunto(precioTela: number, adicionales: TablaAdicionales, variante: VarianteElegida): number {
  if (!Number.isFinite(precioTela) || precioTela < 0) throw new Error("Precio de tela inválido");
  const centavos =
    aCentavos(precioTela) +
    aCentavos(adicionales.cuello[variante.cuello] ?? 0) +
    aCentavos(adicionales.manga[variante.manga] ?? 0);
  return aPesos(centavos);
}

export interface EntradaTotal {
  precioTela: number;
  adicionales: TablaAdicionales;
  varianteJugador: VarianteElegida;
  /** Si es null, los arqueros usan la variante del jugador. */
  varianteArquero: VarianteElegida | null;
  integrantes: { tipo: TipoDiseno }[];
}

export interface ResultadoTotal {
  precioJugador: number;
  precioArquero: number;
  cantidadJugadores: number;
  cantidadArqueros: number;
  cantidadConjuntos: number;
  total: number;
  /** Precio unitario de cada integrante, en el mismo orden de entrada. */
  preciosUnitarios: number[];
}

export function calcularTotal(e: EntradaTotal): ResultadoTotal {
  const precioJugador = precioConjunto(e.precioTela, e.adicionales, e.varianteJugador);
  const precioArquero = precioConjunto(e.precioTela, e.adicionales, e.varianteArquero ?? e.varianteJugador);
  let totalCentavos = 0;
  let cantidadJugadores = 0;
  let cantidadArqueros = 0;
  const preciosUnitarios = e.integrantes.map((i) => {
    const precio = i.tipo === "arquero" ? precioArquero : precioJugador;
    if (i.tipo === "arquero") cantidadArqueros++;
    else cantidadJugadores++;
    totalCentavos += aCentavos(precio);
    return precio;
  });
  return {
    precioJugador,
    precioArquero,
    cantidadJugadores,
    cantidadArqueros,
    cantidadConjuntos: cantidadJugadores + cantidadArqueros,
    total: aPesos(totalCentavos),
    preciosUnitarios,
  };
}
