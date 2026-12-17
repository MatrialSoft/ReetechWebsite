import type { Metadata } from "next";
import { CargadorDisenador } from "@/components/disenador/cargador";
import type { AccionPendiente, ContextoDisenador } from "@/components/disenador/disenador";
import { Aviso, Contenedor } from "@/components/ui";
import { catalogoDisenador } from "@/lib/catalogo";
import { supabaseConfigurado } from "@/lib/env";
import { ESTADOS_DISENO_EN_CURSO } from "@/lib/pedidos/estados";
import { obtenerUsuario } from "@/lib/sesion";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { TipoDiseno } from "@/lib/tipos";

export const metadata: Metadata = {
  title: "Diseñá tu conjunto",
  description: "Elegí cuello, manga, plantilla y colores, subí el escudo y los sponsors, y mirá tu conjunto en 3D.",
};

const ACCIONES: AccionPendiente[] = ["guardar", "compartir", "lista"];

export default async function PaginaDisenar({ searchParams }: PageProps<"/disenar">) {
  if (!supabaseConfigurado()) {
    return (
      <Contenedor>
        <Aviso tipo="alerta">Falta configurar Supabase (ver README).</Aviso>
      </Contenedor>
    );
  }
  const sp = await searchParams;
  const equipoParam = typeof sp.equipo === "string" ? sp.equipo : null;
  const tipoInicial: TipoDiseno = sp.tipo === "arquero" ? "arquero" : "jugador";
  const accion = ACCIONES.find((a) => a === sp.accion) ?? null;

  const [catalogo, usuario] = await Promise.all([catalogoDisenador(), obtenerUsuario()]);
  const contexto: ContextoDisenador = {
    conSesion: !!usuario,
    equipos: [],
    equipoInicial: null,
    disenosIniciales: {},
    tipoInicial,
    pedidoEnCurso: null,
    accion,
    fuentesUsuario: [],
  };

  if (usuario) {
    const db = await supabaseServidor();
    const [{ data: equipos }, { data: tipografias }] = await Promise.all([
      db.from("equipos").select("id, nombre").order("creado_en"),
      db.from("tipografias").select("id, nombre, archivo_url").eq("usuario_id", usuario.id),
    ]);
    contexto.equipos = equipos ?? [];
    contexto.fuentesUsuario = (tipografias ?? [])
      .filter((t) => t.archivo_url)
      .map((t) => ({ nombre: `usr_${t.id.replace(/-/g, "").slice(0, 12)}`, etiqueta: t.nombre, url: t.archivo_url! }));
    if (equipoParam && contexto.equipos.some((e) => e.id === equipoParam)) {
      contexto.equipoInicial = equipoParam;
      const [{ data: disenos }, { data: pedido }] = await Promise.all([
        db.from("disenos").select("id, tipo, estado_editor").eq("equipo_id", equipoParam),
        db.from("pedidos").select("numero").eq("equipo_id", equipoParam).in("estado", ESTADOS_DISENO_EN_CURSO).maybeSingle(),
      ]);
      for (const d of disenos ?? []) contexto.disenosIniciales[d.tipo as TipoDiseno] = { id: d.id, estado: d.estado_editor };
      contexto.pedidoEnCurso = pedido?.numero ?? null;
    }
  }

  return <CargadorDisenador catalogo={catalogo} contexto={contexto} />;
}
