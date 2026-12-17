import { AdminCatalogo } from "@/components/admin/catalogo";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { PlantillaDiseno, Talle, Tipografia, VariantePrenda } from "@/lib/tipos";

export const metadata = { title: "Diseñador" };

const ORDEN_VARIANTE = (v: VariantePrenda) => `${v.prenda === "camiseta" ? 0 : 1}-${v.manga ?? ""}-${v.cuello ?? ""}`;

export default async function CatalogoAdmin() {
  const db = await supabaseServidor();
  const [{ data: plantillas }, { data: variantes }, { data: talles }, { data: tipografias }] = await Promise.all([
    db.from("plantillas_diseno").select("*").order("orden"),
    db.from("variantes_prenda").select("*"),
    db.from("talles").select("*").order("orden"),
    db.from("tipografias").select("*").is("usuario_id", null).order("creado_en"),
  ]);
  return (
    <div>
      <h1 className="titulo mb-4 text-2xl">Diseñador</h1>
      <AdminCatalogo
        plantillas={(plantillas ?? []) as PlantillaDiseno[]}
        variantes={((variantes ?? []) as VariantePrenda[]).sort((a, b) => ORDEN_VARIANTE(a).localeCompare(ORDEN_VARIANTE(b)))}
        talles={(talles ?? []) as Talle[]}
        tipografias={(tipografias ?? []) as Tipografia[]}
      />
    </div>
  );
}
