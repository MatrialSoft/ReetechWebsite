import { AdminMensajes, type Mensaje } from "@/components/admin/mensajes";
import { supabaseServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Mensajes" };

export default async function MensajesAdmin() {
  const db = await supabaseServidor();
  const { data } = await db.from("mensajes_contacto").select("id, nombre, contacto, mensaje, leido, creado_en").order("leido").order("creado_en", { ascending: false }).limit(300);
  return (
    <div>
      <h1 className="titulo mb-4 text-2xl">Mensajes de contacto</h1>
      <AdminMensajes mensajes={(data ?? []) as Mensaje[]} />
    </div>
  );
}
