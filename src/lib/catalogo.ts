import "server-only";
import { supabaseConfigurado } from "./env";
import { armarTablaAdicionales } from "./precios";
import { supabaseServidor } from "./supabase/servidor";
import type { CatalogoDisenador } from "@/components/disenador/disenador";
import type { PlantillaDiseno, VariantePrenda } from "./tipos";

/** Plantillas, variantes y precios que necesita el diseñador (lo activo, según RLS). */
export async function catalogoDisenador(): Promise<CatalogoDisenador> {
  if (!supabaseConfigurado()) return { plantillas: [], variantes: [], adicionales: { cuello: {}, manga: {} }, precioTelaMinimo: null, fuenteDefectoUrl: null };
  const db = await supabaseServidor();
  const [plantillas, variantes, adicionales, telas, fuente] = await Promise.all([
    db.from("plantillas_diseno").select("*").eq("activa", true).order("orden"),
    db.from("variantes_prenda").select("*").eq("activa", true),
    db.from("adicionales_precio").select("variable, opcion, monto"),
    db.from("telas").select("precio_conjunto").eq("activa", true).order("precio_conjunto").limit(1),
    db.from("tipografias").select("archivo_url").eq("por_defecto", true).maybeSingle(),
  ]);
  return {
    plantillas: (plantillas.data ?? []) as PlantillaDiseno[],
    variantes: (variantes.data ?? []) as VariantePrenda[],
    adicionales: armarTablaAdicionales(adicionales.data ?? []),
    precioTelaMinimo: telas.data?.[0] ? Number(telas.data[0].precio_conjunto) : null,
    fuenteDefectoUrl: fuente.data?.archivo_url ?? null,
  };
}
