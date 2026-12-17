import type { Cuello, Manga, TipoDiseno } from "../tipos";

export type Pieza = "camiseta" | "short";
export const PIEZAS: Pieza[] = ["camiseta", "short"];

/** Rol de un elemento del lienzo con significado especial (número y nombre del jugador, escudo). */
export type RolElemento = "escudo" | "sponsor" | "texto" | "forma" | "numero_espalda" | "nombre_espalda" | "numero_frente" | "numero_short";
export const ROLES_JUGADOR = ["numero_espalda", "nombre_espalda", "numero_frente", "numero_short"] as const;
export type RolJugador = (typeof ROLES_JUGADOR)[number];
export const esRolJugador = (rol: string | undefined): rol is RolJugador => !!rol && (ROLES_JUGADOR as readonly string[]).includes(rol);

export interface EstiloJugador {
  color: string;
  contorno: string;
  grosorContorno: number;
  fuente: string;
}

export interface FuenteUsuario {
  nombre: string; // familia registrada en el navegador
  etiqueta: string; // nombre visible
  url: string;
}

/** Estado completo del diseño de un conjunto (se guarda en disenos.estado_editor). */
export interface EstadoEditor {
  version: 1;
  tipo: TipoDiseno;
  cuello: Cuello;
  manga: Manga;
  plantillaId: string | null;
  colores: Record<string, string>;
  /** Objetos serializados de Fabric por pieza (sin la plantilla de fondo). */
  lienzos: Record<Pieza, Record<string, unknown>[]>;
  muestra: { nombre: string; numero: string };
  estiloJugador: EstiloJugador;
  /** Dónde se estampan número y nombre. */
  posiciones: Record<RolJugador, boolean>;
  fuentes: FuenteUsuario[];
}

/**
 * Familia con la que se registra la tipografía por defecto de Reetech. El archivo lo elige el
 * administrador en el panel (tipografias.por_defecto); si no tiene archivo, se usa Saira Condensed Bold (dorsales, manual de marca) incluida en el sitio.
 */
export const FUENTE_DEFECTO = "Reetech";

export function estadoVacio(tipo: TipoDiseno, base?: Partial<EstadoEditor>): EstadoEditor {
  return {
    version: 1,
    tipo,
    cuello: "v",
    manga: "corta",
    plantillaId: null,
    colores: {},
    lienzos: { camiseta: [], short: [] },
    muestra: { nombre: "PÉREZ", numero: "10" },
    estiloJugador: { color: "#ffffff", contorno: "#000000", grosorContorno: 3, fuente: FUENTE_DEFECTO },
    posiciones: { numero_espalda: true, nombre_espalda: true, numero_frente: false, numero_short: true },
    fuentes: [],
    ...base,
  };
}

/** Validación liviana de un estado que viene de localStorage o de la base. */
export function esEstadoEditor(v: unknown): v is EstadoEditor {
  if (!v || typeof v !== "object") return false;
  const e = v as Partial<EstadoEditor>;
  return (
    e.version === 1 &&
    (e.tipo === "jugador" || e.tipo === "arquero") &&
    !!e.lienzos &&
    Array.isArray(e.lienzos.camiseta) &&
    Array.isArray(e.lienzos.short) &&
    typeof e.colores === "object"
  );
}

/** Completa con valores por defecto un estado guardado con una versión anterior del editor. */
export function normalizarEstado(e: EstadoEditor): EstadoEditor {
  const base = estadoVacio(e.tipo);
  return {
    ...base,
    ...e,
    muestra: { ...base.muestra, ...e.muestra },
    estiloJugador: { ...base.estiloJugador, ...e.estiloJugador },
    posiciones: { ...base.posiciones, ...e.posiciones },
    fuentes: Array.isArray(e.fuentes) ? e.fuentes : [],
  };
}
