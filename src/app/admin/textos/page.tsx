import { AdminTextos } from "@/components/admin/textos";
import { obtenerContenido } from "@/lib/contenido";

export const metadata = { title: "Textos" };

export default async function TextosAdmin() {
  const contenido = await obtenerContenido();
  return (
    <div>
      <h1 className="titulo mb-4 text-2xl">Textos del sitio</h1>
      <AdminTextos contenido={contenido} />
    </div>
  );
}
