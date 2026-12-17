import Link from "next/link";
import { EtiquetaEstado } from "@/components/estado-pedido";
import { formatoFecha, formatoPesos } from "@/lib/formato";
import { ESTADOS, NOMBRE_ESTADO } from "@/lib/pedidos/estados";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { EstadoPedido } from "@/lib/tipos";

export const metadata = { title: "Pedidos" };

export default async function PedidosAdmin({ searchParams }: PageProps<"/admin/pedidos">) {
  const sp = await searchParams;
  const estado = ESTADOS.includes(sp.estado as EstadoPedido) ? (sp.estado as EstadoPedido) : null;
  const busqueda = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const db = await supabaseServidor();
  let consulta = db
    .from("pedidos")
    .select("id, numero, nombre_equipo, nombre_cliente, apellido_cliente, total, estado, creado_en")
    .order("creado_en", { ascending: false })
    .limit(200);
  if (estado) consulta = consulta.eq("estado", estado);
  if (busqueda) {
    const n = Number.parseInt(busqueda.replace("#", ""), 10);
    const texto = busqueda.replace(/[%,()]/g, " ");
    consulta = Number.isFinite(n)
      ? consulta.eq("numero", n)
      : consulta.or(`nombre_equipo.ilike.%${texto}%,apellido_cliente.ilike.%${texto}%,email_cliente.ilike.%${texto}%`);
  }
  const [{ data: pedidos }, { data: conteo }] = await Promise.all([consulta, db.from("pedidos").select("estado")]);
  const cantidad = new Map<string, number>();
  for (const p of conteo ?? []) cantidad.set(p.estado, (cantidad.get(p.estado) ?? 0) + 1);

  const enlace = (e: EstadoPedido | null) => (e ? `/admin/pedidos?estado=${e}` : "/admin/pedidos");
  return (
    <div>
      <h1 className="titulo mb-4 text-2xl">Pedidos</h1>
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={enlace(null)} className={`rounded-full px-3 py-1 ring-1 ring-slate-300 ${!estado ? "bg-slate-900 text-white" : ""}`}>
          Todos ({conteo?.length ?? 0})
        </Link>
        {ESTADOS.map((e) => (
          <Link key={e} href={enlace(e)} className={`rounded-full px-3 py-1 ring-1 ring-slate-300 ${estado === e ? "bg-slate-900 text-white" : ""}`}>
            {NOMBRE_ESTADO[e]} ({cantidad.get(e) ?? 0})
          </Link>
        ))}
      </div>
      <form className="mb-4 flex max-w-md gap-2">
        {estado && <input type="hidden" name="estado" value={estado} />}
        <label htmlFor="q" className="sr-only">Buscar</label>
        <input id="q" name="q" defaultValue={busqueda} className="campo" placeholder="Número, equipo, apellido o email" />
        <button className="btn btn-secundario">Buscar</button>
      </form>
      {!pedidos?.length ? (
        <p className="text-slate-600">No hay pedidos con ese filtro.</p>
      ) : (
        <div className="tarjeta overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">N.º</th>
                <th>Equipo</th>
                <th>Cliente</th>
                <th>Fecha</th>
                <th className="text-right">Total</th>
                <th className="px-3">Estado</th>
              </tr>
            </thead>
            <tbody>
              {pedidos.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold">
                    <Link href={`/admin/pedidos/${p.id}`} className="underline">
                      #{p.numero}
                    </Link>
                  </td>
                  <td>{p.nombre_equipo}</td>
                  <td>
                    {p.nombre_cliente} {p.apellido_cliente}
                  </td>
                  <td>{formatoFecha(p.creado_en)}</td>
                  <td className="text-right">{formatoPesos(p.total)}</td>
                  <td className="px-3">
                    <EtiquetaEstado estado={p.estado as EstadoPedido} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
