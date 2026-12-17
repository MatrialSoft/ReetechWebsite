import Link from "next/link";
import { formatoFecha } from "@/lib/formato";
import { supabaseServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Clientes" };

export default async function ClientesAdmin({ searchParams }: PageProps<"/admin/clientes">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60).replace(/[%,()]/g, " ") : "";
  const db = await supabaseServidor();
  let consulta = db.from("perfiles").select("id, nombre, apellido, email, proveedor, rol, creado_en").order("creado_en", { ascending: false }).limit(300);
  if (q) consulta = consulta.or(`nombre.ilike.%${q}%,apellido.ilike.%${q}%,email.ilike.%${q}%`);
  const [{ data: clientes }, { data: equipos }, { data: pedidos }] = await Promise.all([
    consulta,
    db.from("equipos").select("usuario_id"),
    db.from("pedidos").select("usuario_id"),
  ]);
  const cuenta = (filas: { usuario_id: string }[] | null) => {
    const m = new Map<string, number>();
    for (const f of filas ?? []) m.set(f.usuario_id, (m.get(f.usuario_id) ?? 0) + 1);
    return m;
  };
  const nEquipos = cuenta(equipos);
  const nPedidos = cuenta(pedidos);

  return (
    <div>
      <h1 className="titulo mb-4 text-2xl">Clientes</h1>
      <form className="mb-4 flex max-w-md gap-2">
        <label htmlFor="q" className="sr-only">Buscar</label>
        <input id="q" name="q" defaultValue={q} className="campo" placeholder="Nombre, apellido o email" />
        <button className="btn btn-secundario">Buscar</button>
      </form>
      <div className="tarjeta overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Nombre</th>
              <th>Email</th>
              <th>Alta</th>
              <th>Equipos</th>
              <th>Pedidos</th>
            </tr>
          </thead>
          <tbody>
            {(clientes ?? []).map((c) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-3 py-2">
                  <Link href={`/admin/clientes/${c.id}`} className="font-semibold underline">
                    {c.nombre} {c.apellido}
                  </Link>
                  {c.rol === "administrador" && <span className="ml-2 rounded bg-slate-900 px-1.5 text-xs text-white">admin</span>}
                </td>
                <td>
                  {c.email} {c.proveedor === "google" && <span className="text-xs text-slate-500">(Google)</span>}
                </td>
                <td>{formatoFecha(c.creado_en)}</td>
                <td>{nEquipos.get(c.id) ?? 0}</td>
                <td>{nPedidos.get(c.id) ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
