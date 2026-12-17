import type { Metadata } from "next";
import Link from "next/link";
import { cerrarSesion } from "@/app/acciones/cuenta";
import { Equipos, type EquipoConDisenos } from "@/components/cuenta/equipos";
import { FormPerfil } from "@/components/cuenta/form-perfil";
import { Contenedor, TituloPagina } from "@/components/ui";
import { requerirPerfil } from "@/lib/sesion";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { TipoDiseno } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false } };

export default async function MiCuenta() {
  const perfil = await requerirPerfil("/cuenta");
  const db = await supabaseServidor();
  const [{ data: equipos }, { data: disenos }] = await Promise.all([
    db.from("equipos").select("id, nombre").order("creado_en"),
    db.from("disenos").select("id, equipo_id, tipo, preview_urls, actualizado_en"),
  ]);
  const lista: EquipoConDisenos[] = (equipos ?? []).map((e) => ({
    ...e,
    disenos: Object.fromEntries(
      (disenos ?? [])
        .filter((d) => d.equipo_id === e.id)
        .map((d) => [d.tipo as TipoDiseno, { id: d.id, preview: d.preview_urls?.frente ?? null, actualizado: d.actualizado_en }]),
    ),
  }));

  return (
    <Contenedor>
      <div className="mb-6 flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <TituloPagina>Hola, {perfil.nombre || "!"}</TituloPagina>
        </div>
        <Link href="/cuenta/pedidos" className="btn btn-oscuro">
          Mis pedidos
        </Link>
        <form action={cerrarSesion}>
          <button type="submit" className="btn btn-secundario">
            Cerrar sesión
          </button>
        </form>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <h2 className="titulo mb-3 text-xl">Mis equipos</h2>
          <Equipos equipos={lista} />
        </section>
        <section className="tarjeta h-fit p-4">
          <h2 className="titulo mb-3">Mis datos</h2>
          <FormPerfil nombre={perfil.nombre} apellido={perfil.apellido} email={perfil.email} />
        </section>
      </div>
    </Contenedor>
  );
}
