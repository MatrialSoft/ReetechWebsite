// Lista de jugadores (Módulo 5): pegado desde planillas, validación y resumen por talle.
// Las mismas reglas corren en el navegador (para marcar la tabla) y en el servidor (al enviar el pedido).

import { z } from "zod";
import type { TipoDiseno } from "./tipos";

export const MINIMO_CONJUNTOS = 5;
export const MAXIMO_INTEGRANTES = 200;

export interface FilaLista {
  tipo: TipoDiseno;
  nombre: string;
  numero: string;
  talle_camiseta: string;
  talle_short: string;
}

export interface TallesDisponibles {
  camiseta: string[];
  short: string[];
}

export interface ResultadoFila {
  errores: string[];
  numeroRepetido: boolean;
}

export type ResumenTalles = Record<TipoDiseno, { camiseta: Record<string, number>; short: Record<string, number> }>;

export interface ResultadoLista {
  filas: ResultadoFila[];
  numerosRepetidos: number[];
  /** Filas incompletas o con talles inexistentes: no se puede enviar el pedido. */
  hayErrores: boolean;
  totalConjuntos: number;
  cantidadJugadores: number;
  cantidadArqueros: number;
  minimoAlcanzado: boolean;
  resumen: ResumenTalles;
}

const normalizar = (s: string) => s.trim().toUpperCase();

/** Devuelve la etiqueta oficial del talle (sin distinguir mayúsculas) o null si no existe. */
export function talleCanonico(valor: string, disponibles: string[]): string | null {
  const v = normalizar(valor);
  return disponibles.find((t) => normalizar(t) === v) ?? null;
}

export function validarLista(filas: FilaLista[], talles: TallesDisponibles): ResultadoLista {
  const conteoNumeros = new Map<number, number>();
  for (const f of filas) {
    const n = parsearNumero(f.numero);
    if (n !== null) conteoNumeros.set(n, (conteoNumeros.get(n) ?? 0) + 1);
  }
  const numerosRepetidos = [...conteoNumeros.entries()].filter(([, c]) => c > 1).map(([n]) => n).sort((a, b) => a - b);

  const resumen: ResumenTalles = {
    jugador: { camiseta: {}, short: {} },
    arquero: { camiseta: {}, short: {} },
  };
  let cantidadJugadores = 0;
  let cantidadArqueros = 0;
  let hayErrores = false;

  const resultado = filas.map((f) => {
    const errores: string[] = [];
    if (!f.nombre.trim()) errores.push("Falta el nombre");
    else if (f.nombre.trim().length > 30) errores.push("El nombre supera los 30 caracteres");
    const numero = parsearNumero(f.numero);
    if (f.numero.trim() === "") errores.push("Falta el número");
    else if (numero === null) errores.push("El número debe ser un entero entre 0 y 999");
    const tc = f.talle_camiseta.trim() ? talleCanonico(f.talle_camiseta, talles.camiseta) : null;
    const ts = f.talle_short.trim() ? talleCanonico(f.talle_short, talles.short) : null;
    if (!f.talle_camiseta.trim()) errores.push("Falta el talle de camiseta");
    else if (!tc) errores.push(`El talle de camiseta "${f.talle_camiseta.trim()}" no existe`);
    if (!f.talle_short.trim()) errores.push("Falta el talle de short");
    else if (!ts) errores.push(`El talle de short "${f.talle_short.trim()}" no existe`);

    if (f.tipo === "arquero") cantidadArqueros++;
    else cantidadJugadores++;
    if (tc) resumen[f.tipo].camiseta[tc] = (resumen[f.tipo].camiseta[tc] ?? 0) + 1;
    if (ts) resumen[f.tipo].short[ts] = (resumen[f.tipo].short[ts] ?? 0) + 1;
    if (errores.length) hayErrores = true;
    return { errores, numeroRepetido: numero !== null && numerosRepetidos.includes(numero) };
  });

  const totalConjuntos = cantidadJugadores + cantidadArqueros;
  return {
    filas: resultado,
    numerosRepetidos,
    hayErrores,
    totalConjuntos,
    cantidadJugadores,
    cantidadArqueros,
    minimoAlcanzado: totalConjuntos >= MINIMO_CONJUNTOS,
    resumen,
  };
}

export function parsearNumero(valor: string): number | null {
  const v = valor.trim();
  if (!/^\d{1,3}$/.test(v)) return null;
  return Number(v);
}

export function normalizarTipo(valor: string | undefined): TipoDiseno {
  const v = (valor ?? "").trim().toLowerCase();
  return ["arquero", "arq", "a", "gk", "si", "sí", "x", "1", "true"].includes(v) ? "arquero" : "jugador";
}

// ---------------------------------------------------------------------------
// Pegado desde Excel / Google Sheets e importación de CSV
// ---------------------------------------------------------------------------

/** Convierte texto pegado (tabulado) o CSV (coma o punto y coma) en una matriz de celdas. */
export function parsearTabla(texto: string): string[][] {
  const limpio = texto.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const primera = limpio.split("\n").find((l) => l.trim()) ?? "";
  const separador = primera.includes("\t") ? "\t" : primera.split(";").length > primera.split(",").length ? ";" : ",";
  const filas: string[][] = [];
  let fila: string[] = [];
  let celda = "";
  let entreComillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (entreComillas) {
      if (c === '"' && limpio[i + 1] === '"') { celda += '"'; i++; }
      else if (c === '"') entreComillas = false;
      else celda += c;
    } else if (c === '"' && celda === "") entreComillas = true;
    else if (c === separador) { fila.push(celda); celda = ""; }
    else if (c === "\n") { fila.push(celda); filas.push(fila); fila = []; celda = ""; }
    else celda += c;
  }
  if (celda !== "" || fila.length) { fila.push(celda); filas.push(fila); }
  return filas.map((f) => f.map((c) => c.trim())).filter((f) => f.some((c) => c !== ""));
}

export type CampoLista = "nombre" | "numero" | "talle_camiseta" | "talle_short" | "tipo";
export type MapeoColumnas = Partial<Record<CampoLista, number>>;

export const NOMBRES_CAMPO: Record<CampoLista, string> = {
  nombre: "Nombre",
  numero: "Número",
  talle_camiseta: "Talle camiseta",
  talle_short: "Talle short",
  tipo: "Jugador / arquero",
};

/** Adivina qué columna es cada dato a partir de los encabezados; si no hay, usa el orden de la spec. */
export function detectarMapeo(matriz: string[][]): { mapeo: MapeoColumnas; tieneEncabezado: boolean } {
  const encabezado = (matriz[0] ?? []).map((c) => c.toLowerCase());
  const buscar = (re: RegExp) => {
    const i = encabezado.findIndex((c) => re.test(c));
    return i >= 0 ? i : undefined;
  };
  const mapeo: MapeoColumnas = {
    nombre: buscar(/nombre|apellido|jugador$/),
    numero: buscar(/n[uú]mero|^n[°º]?$|^#|dorsal/),
    talle_camiseta: buscar(/camis|remera|talle.*cam|^talle$/),
    talle_short: buscar(/short|pantal/),
    tipo: buscar(/arquer|tipo|puesto|posici/),
  };
  const tieneEncabezado = Object.values(mapeo).filter((v) => v !== undefined).length >= 2;
  if (tieneEncabezado) return { mapeo, tieneEncabezado };
  return { mapeo: { nombre: 0, numero: 1, talle_camiseta: 2, talle_short: 3, tipo: 4 }, tieneEncabezado: false };
}

export function aplicarMapeo(matriz: string[][], mapeo: MapeoColumnas, tieneEncabezado: boolean): FilaLista[] {
  const datos = tieneEncabezado ? matriz.slice(1) : matriz;
  const celda = (f: string[], campo: CampoLista) => (mapeo[campo] !== undefined ? (f[mapeo[campo]!] ?? "") : "");
  return datos.slice(0, MAXIMO_INTEGRANTES).map((f) => ({
    nombre: celda(f, "nombre"),
    numero: celda(f, "numero"),
    talle_camiseta: celda(f, "talle_camiseta"),
    talle_short: celda(f, "talle_short"),
    tipo: normalizarTipo(celda(f, "tipo")),
  }));
}

// ---------------------------------------------------------------------------
// Esquema para la API (el servidor revalida todo con validarLista)
// ---------------------------------------------------------------------------
export const esquemaFila = z.object({
  tipo: z.enum(["jugador", "arquero"]),
  nombre: z.string().max(60),
  numero: z.string().max(5),
  talle_camiseta: z.string().max(12),
  talle_short: z.string().max(12),
});

export const esquemaLista = z.array(esquemaFila).max(MAXIMO_INTEGRANTES);
