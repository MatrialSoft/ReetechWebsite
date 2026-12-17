import { AdminGaleria } from "@/components/admin/galeria";
import { urlPublica } from "@/lib/env";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Categoria, GaleriaImagen } from "@/lib/tipos";

export const metadata = { title: "Galería" };

export default async function GaleriaAdmin() {
  const db = await supabaseServidor();
  const [{ data: categorias }, { data: fotos }] = await Promise.all([
    db.from("categorias").select("*").order("orden"),
    db.from("galeria_imagenes").select("*").order("orden").order("creado_en"),
  ]);
  return (
    <div>
      <h1 className="titulo mb-4 text-2xl">Galería</h1>
      <AdminGaleria
        categorias={(categorias ?? []) as Categoria[]}
        fotos={((fotos ?? []) as GaleriaImagen[]).map((f) => ({ ...f, src: urlPublica("publico", f.url) }))}
      />
    </div>
  );
}
