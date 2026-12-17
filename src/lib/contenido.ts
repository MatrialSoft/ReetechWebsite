import "server-only";
import { cache } from "react";
import { supabaseConfigurado } from "./env";
import { supabaseServidor } from "./supabase/servidor";

export type ClaveContenido =
  | "inicio_titulo"
  | "inicio_bajada"
  | "quienes_somos_texto"
  | "quienes_somos_imagenes"
  | "contacto_texto"
  | "whatsapp"
  | "instagram"
  | "plazo_entrega_semanas"
  | "email_avisos";

const POR_DEFECTO: Record<ClaveContenido, string> = {
  inicio_titulo: "Diseñá el conjunto de tu equipo",
  inicio_bajada: "Camisetas y shorts fabricados a pedido para cada equipo. Los diseñás en 3D, cargás la lista de jugadores y pagás cuando aprobamos el diseño.",
  quienes_somos_texto: "",
  quienes_somos_imagenes: "[]",
  contacto_texto: "",
  whatsapp: "",
  instagram: "reetech.ind",
  plazo_entrega_semanas: "4",
  email_avisos: "",
};

/** Textos editables desde el panel (tabla contenido_sitio). */
export const obtenerContenido = cache(async (): Promise<Record<ClaveContenido, string>> => {
  const resultado = { ...POR_DEFECTO };
  if (!supabaseConfigurado()) return resultado;
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("contenido_sitio").select("clave, valor");
  for (const fila of data ?? []) {
    if (fila.clave in resultado) resultado[fila.clave as ClaveContenido] = fila.valor;
  }
  return resultado;
});

export function plazoEntregaSemanas(contenido: Record<ClaveContenido, string>): number {
  const n = Number.parseInt(contenido.plazo_entrega_semanas, 10);
  return Number.isFinite(n) && n > 0 ? n : 4;
}

export function imagenesQuienesSomos(contenido: Record<ClaveContenido, string>): string[] {
  try {
    const v = JSON.parse(contenido.quienes_somos_imagenes);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
