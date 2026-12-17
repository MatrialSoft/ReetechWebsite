import { AdminPrecios } from "@/components/admin/precios";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { AdicionalPrecio, Tela } from "@/lib/tipos";

export const metadata = { title: "Telas y precios" };

export default async function PreciosAdmin() {
  const db = await supabaseServidor();
  const [{ data: telas }, { data: adicionales }] = await Promise.all([db.from("telas").select("*").order("orden"), db.from("adicionales_precio").select("*")]);
  return (
    <div>
      <h1 className="titulo mb-4 text-2xl">Telas y precios</h1>
      <AdminPrecios telas={(telas ?? []) as Tela[]} adicionales={(adicionales ?? []) as AdicionalPrecio[]} />
    </div>
  );
}
