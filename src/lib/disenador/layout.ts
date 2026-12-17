// Layout de las piezas en el lienzo (Anexo A). Debe coincidir con scripts/adaptar-modelo.mjs
// y con las plantillas UV en public/plantillas-uv. Las áreas de estampado se leen de la plantilla UV
// cargada en el panel; estos valores son el respaldo si una plantilla no trae alguna.

import type { Pieza } from "./tipos";

export const TAM_LIENZO = 1024;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({
  x: x0 * TAM_LIENZO,
  y: y0 * TAM_LIENZO,
  w: (x1 - x0) * TAM_LIENZO,
  h: (y1 - y0) * TAM_LIENZO,
});

export const PIEZAS_LIENZO = {
  camiseta: {
    frente: r(0.005, 0, 0.495, 0.72),
    espalda: r(0.505, 0, 0.995, 0.72),
    manga_der: r(0.005, 0.74, 0.345, 0.995),
    manga_izq: r(0.355, 0.74, 0.695, 0.995),
    cuello: r(0.715, 0.74, 0.995, 0.86),
  },
  short: {
    frente: r(0.005, 0, 0.495, 0.995),
    espalda: r(0.505, 0, 0.995, 0.995),
  },
} as const;

export type AreaEstampado = "escudo" | "numero_espalda" | "nombre_espalda" | "numero_frente" | "numero_short" | "sponsor_frente";

export const AREAS_RESPALDO: Record<AreaEstampado, { pieza: Pieza; rect: Rect }> = {
  escudo: { pieza: "camiseta", rect: { x: 306, y: 148, w: 80, h: 96 } },
  numero_frente: { pieza: "camiseta", rect: { x: 126, y: 148, w: 80, h: 96 } },
  sponsor_frente: { pieza: "camiseta", rect: { x: 116, y: 295, w: 281, h: 103 } },
  nombre_espalda: { pieza: "camiseta", rect: { x: 618, y: 118, w: 301, h: 59 } },
  numero_espalda: { pieza: "camiseta", rect: { x: 658, y: 192, w: 221, h: 221 } },
  numero_short: { pieza: "short", rect: { x: 66, y: 418, w: 80, h: 199 } },
};

export type Areas = Partial<Record<AreaEstampado, Rect>>;

/** Lee las áreas de estampado (rect con id) de una plantilla UV en SVG. */
export function leerAreas(svg: string): Areas {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const areas: Areas = {};
  for (const id of Object.keys(AREAS_RESPALDO) as AreaEstampado[]) {
    const el = doc.getElementById(id);
    if (!el || el.tagName.toLowerCase() !== "rect") continue;
    const n = (a: string) => Number.parseFloat(el.getAttribute(a) ?? "NaN");
    const rect = { x: n("x"), y: n("y"), w: n("width"), h: n("height") };
    if (Object.values(rect).every(Number.isFinite)) areas[id] = rect;
  }
  return areas;
}

export function area(areas: Areas, id: AreaEstampado): Rect {
  return areas[id] ?? AREAS_RESPALDO[id].rect;
}

export const centro = (rect: Rect) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });

/** Posiciones para sponsors fuera de las áreas definidas en la plantilla. */
export function posicionSponsor(pos: PosicionSponsor, areas: Areas): { pieza: Pieza; rect: Rect } {
  const p = PIEZAS_LIENZO;
  switch (pos) {
    case "frente":
      return { pieza: "camiseta", rect: area(areas, "sponsor_frente") };
    case "espalda": {
      const e = p.camiseta.espalda;
      return { pieza: "camiseta", rect: { x: e.x + e.w * 0.25, y: e.y + e.h * 0.6, w: e.w * 0.5, h: e.h * 0.1 } };
    }
    case "manga_izq":
    case "manga_der": {
      const m = p.camiseta[pos];
      return { pieza: "camiseta", rect: { x: m.x + m.w * 0.35, y: m.y + m.h * 0.15, w: m.w * 0.3, h: m.h * 0.35 } };
    }
    case "short": {
      const s = p.short.frente;
      return { pieza: "short", rect: { x: s.x + s.w * 0.62, y: s.y + s.h * 0.42, w: s.w * 0.2, h: s.h * 0.12 } };
    }
  }
}

export type PosicionSponsor = "frente" | "espalda" | "manga_izq" | "manga_der" | "short";
export const NOMBRE_POSICION_SPONSOR: Record<PosicionSponsor, string> = {
  frente: "Frente",
  espalda: "Espalda",
  manga_izq: "Manga izquierda",
  manga_der: "Manga derecha",
  short: "Short",
};
