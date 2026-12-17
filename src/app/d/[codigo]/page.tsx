import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CargadorDisenador } from "@/components/disenador/cargador";
import { catalogoDisenador } from "@/lib/catalogo";
import { esEstadoEditor } from "@/lib/disenador/tipos";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { TipoDiseno } from "@/lib/tipos";

export const metadata: Metadata = { title: "Diseño compartido", robots: { index: false } };

// Ver un diseño compartido no requiere cuenta. La función diseno_publico no expone datos del cliente.
export default async function PaginaDisenoCompartido({ params }: PageProps<"/d/[codigo]">) {
  const { codigo } = await params;
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(codigo)) notFound();
  const db = await supabaseServidor();
  const { data } = await db.rpc("diseno_publico", { codigo });
  if (!data || !esEstadoEditor(data.estado_editor)) notFound();
  const tipo = data.tipo as TipoDiseno;
  const catalogo = await catalogoDisenador();
  return (
    <CargadorDisenador
      catalogo={catalogo}
      contexto={{
        conSesion: false,
        equipos: [],
        equipoInicial: null,
        disenosIniciales: { [tipo]: { id: codigo, estado: data.estado_editor } },
        tipoInicial: tipo,
        pedidoEnCurso: null,
        accion: null,
        fuentesUsuario: [],
        soloLectura: true,
        nombreEquipo: data.equipo,
      }}
    />
  );
}
