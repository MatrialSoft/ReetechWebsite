import type { Metadata } from "next";
import Link from "next/link";
import { EtiquetaEstado } from "@/components/estado-pedido";
import { Contenedor, TituloPagina } from "@/components/ui";
import { formatoFecha, formatoPesos } from "@/lib/formato";
import { requerirPerfil } from "@/lib/sesion";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { EstadoPedido } from "@/lib/tipos";

export const metadata: Metadata = { title: "Mis pedidos", robots: { index: false } };

export default async function MisPedidos() {
  await requerirPerfil("/cuenta/pedidos");
  const db = await supabaseServidor();
  const { data: pedidos } = await db.from("pedidos").select("id, numero, nombre_equipo, total, estado, creado_en").order("creado_en", { ascending: false });
  return (
    <Contenedor>
      <TituloPagina>Mis pedidos</TituloPagina>
      {!pedidos?.length ? (
        <p className="text-slate-600">
          Todavía no hiciste pedidos.{" "}
          <Link href="/disenar" className="font-semibold underline">
            Diseñá tu conjunto
          </Link>
        </p>
      ) : (
        <ul className="space-y-2">
          {pedidos.map((p) => (
            <li key={p.id}>
              <Link href={`/cuenta/pedidos/${p.id}`} className="tarjeta flex flex-wrap items-center gap-3 p-4 hover:border-slate-400">
                <span className="titulo">#{p.numero}</span>
                <span className="mr-auto">{p.nombre_equipo}</span>
                <span className="text-sm text-slate-500">{formatoFecha(p.creado_en)}</span>
                <span className="font-semibold">{formatoPesos(p.total)}</span>
                <EtiquetaEstado estado={p.estado as EstadoPedido} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Contenedor>
  );
}
