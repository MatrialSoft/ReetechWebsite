import Link from "next/link";
import { notFound } from "next/navigation";
import { EtiquetaEstado } from "@/components/estado-pedido";
import { formatoFecha, formatoPesos } from "@/lib/formato";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { EstadoPedido, PreviewUrls } from "@/lib/tipos";

export const metadata = { title: "Cliente" };

export default async function ClienteAdmin({ params }: PageProps<"/admin/clientes/[id]">) {
  const { id } = await params;
  const db = await supabaseServidor();
  const { data: cliente } = await db.from("perfiles").select("*").eq("id", id).maybeSingle();
  if (!cliente) notFound();
  const [{ data: equipos }, { data: disenos }, { data: pedidos }] = await Promise.all([
    db.from("equipos").select("id, nombre, creado_en").eq("usuario_id", id).order("creado_en"),
    db.from("disenos").select("id, equipo_id, tipo, preview_urls, actualizado_en, codigo_publico").eq("usuario_id", id),
    db.from("pedidos").select("id, numero, nombre_equipo, total, estado, creado_en").eq("usuario_id", id).order("creado_en", { ascending: false }),
  ]);

  return (
    <div>
      <Link href="/admin/clientes" className="text-sm underline">
        ← Clientes
      </Link>
      <h1 className="titulo mt-2 text-2xl">
        {cliente.nombre} {cliente.apellido}
      </h1>
      <p className="mb-6 text-sm text-slate-600">
        {cliente.email} · alta {formatoFecha(cliente.creado_en)} · {cliente.proveedor === "google" ? "Google" : "email"}
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="titulo mb-2">Equipos</h2>
          {!equipos?.length && <p className="text-sm text-slate-600">Sin equipos.</p>}
          <div className="space-y-3">
            {(equipos ?? []).map((e) => (
              <div key={e.id} className="tarjeta p-3">
                <p className="font-semibold">{e.nombre}</p>
                <div className="mt-2 flex gap-3">
                  {(disenos ?? [])
                    .filter((d) => d.equipo_id === e.id)
                    .map((d) => {
                      const prev = d.preview_urls as PreviewUrls;
                      return (
                        <div key={d.id} className="w-28 text-center text-xs">
                          {prev.frente ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={prev.frente} alt={`${d.tipo} de ${e.nombre}`} className="aspect-[3/4] w-full rounded bg-slate-100 object-contain" />
                          ) : (
                            <div className="aspect-[3/4] rounded bg-slate-100" />
                          )}
                          <p className="mt-1 capitalize">{d.tipo}</p>
                          {d.codigo_publico && (
                            <a href={`/d/${d.codigo_publico}`} target="_blank" rel="noopener noreferrer" className="underline">
                              Ver en 3D
                            </a>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        </section>
        <section>
          <h2 className="titulo mb-2">Pedidos</h2>
          {!pedidos?.length && <p className="text-sm text-slate-600">Sin pedidos.</p>}
          <ul className="space-y-2">
            {(pedidos ?? []).map((p) => (
              <li key={p.id}>
                <Link href={`/admin/pedidos/${p.id}`} className="tarjeta flex flex-wrap items-center gap-3 p-3 text-sm hover:border-slate-400">
                  <span className="font-bold">#{p.numero}</span>
                  <span className="mr-auto">{p.nombre_equipo}</span>
                  <span>{formatoFecha(p.creado_en)}</span>
                  <span>{formatoPesos(p.total)}</span>
                  <EtiquetaEstado estado={p.estado as EstadoPedido} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
