import Link from "next/link";
import { notFound } from "next/navigation";
import { AccionesPedido, NotaInterna } from "@/components/admin/acciones-pedido";
import { EtiquetaEstado } from "@/components/estado-pedido";
import { IconoWhatsApp } from "@/components/iconos";
import { Aviso } from "@/components/ui";
import { esEstadoEditor } from "@/lib/disenador/tipos";
import { urlPublica } from "@/lib/env";
import { enlaceWhatsApp, formatoFechaHora, formatoPesos } from "@/lib/formato";
import { venceElPago } from "@/lib/pedidos/cancelacion";
import { NOMBRE_ESTADO } from "@/lib/pedidos/estados";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { NOMBRE_CUELLO, NOMBRE_MANGA, type CopiaDiseno, type EstadoPedido, type Pedido, type PedidoJugador } from "@/lib/tipos";

export const metadata = { title: "Detalle del pedido" };

export default async function PedidoAdmin({ params }: PageProps<"/admin/pedidos/[id]">) {
  const { id } = await params;
  const db = await supabaseServidor();
  const { data } = await db.from("pedidos").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const pedido = data as Pedido;
  const [{ data: jugadores }, { data: historial }, { data: notas }, { data: eventos }, { data: tela }] = await Promise.all([
    db.from("pedido_jugadores").select("*").eq("pedido_id", id).order("orden"),
    db.from("pedido_historial").select("estado, nota, creado_en").eq("pedido_id", id).order("creado_en"),
    db.from("pedido_notas").select("id, texto, creado_en, autor:perfiles(nombre, apellido)").eq("pedido_id", id).order("creado_en"),
    db.from("eventos_pago").select("mp_payment_id, estado, recibido_en, payload").eq("pedido_id", id).order("recibido_en"),
    db.from("telas").select("nombre").eq("id", pedido.tela_id).maybeSingle(),
  ]);
  const lista = (jugadores ?? []) as PedidoJugador[];

  const disenos = [pedido.copia_disenos.jugador, pedido.copia_disenos.arquero].filter((d): d is CopiaDiseno => !!d);
  // Previews sin marca de agua (bucket privado): URL firmada por 1 hora, solo para el administrador.
  const rutasLimpias = disenos.flatMap((d) => [d.preview_urls.frente_limpia, d.preview_urls.espalda_limpia]).filter((r): r is string => !!r);
  const firmadas = new Map<string, string>();
  if (rutasLimpias.length) {
    const { data: urls } = await db.storage.from("privado").createSignedUrls(rutasLimpias, 3600);
    for (const u of urls ?? []) if (u.path && u.signedUrl) firmadas.set(u.path, u.signedUrl);
  }
  const whatsapp = enlaceWhatsApp(pedido.telefono, `Hola ${pedido.nombre_cliente}, te escribimos de Reetech por el pedido #${pedido.numero} (${pedido.nombre_equipo}).`);
  const resumenTalles = new Map<string, number>();
  for (const j of lista) {
    resumenTalles.set(`Camiseta ${j.talle_camiseta}`, (resumenTalles.get(`Camiseta ${j.talle_camiseta}`) ?? 0) + 1);
    resumenTalles.set(`Short ${j.talle_short}`, (resumenTalles.get(`Short ${j.talle_short}`) ?? 0) + 1);
  }

  return (
    <div>
      <Link href="/admin/pedidos" className="text-sm underline">
        ← Pedidos
      </Link>
      <div className="mt-2 mb-6 flex flex-wrap items-center gap-3">
        <h1 className="titulo mr-auto text-2xl">
          Pedido #{pedido.numero} · {pedido.nombre_equipo}
        </h1>
        <EtiquetaEstado estado={pedido.estado} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {pedido.estado === "cambios_pedidos" && pedido.nota_revision && (
            <Aviso tipo="alerta">
              <p className="font-semibold">Cambios pedidos al cliente:</p>
              <p className="whitespace-pre-line">{pedido.nota_revision}</p>
            </Aviso>
          )}
          {disenos.map((d) => {
            const estado = esEstadoEditor(d.estado_editor) ? d.estado_editor : null;
            const vistas = [
              { nombre: "frente", limpia: d.preview_urls.frente_limpia, marca: d.preview_urls.frente },
              { nombre: "espalda", limpia: d.preview_urls.espalda_limpia, marca: d.preview_urls.espalda },
            ];
            return (
              <section key={d.tipo} className="tarjeta p-4">
                <h2 className="titulo mb-1 capitalize">Diseño de {d.tipo}</h2>
                <p className="mb-3 text-sm text-slate-600">
                  Cuello {NOMBRE_CUELLO[d.variante.cuello]} · Manga {NOMBRE_MANGA[d.variante.manga]}
                  {d.tipo === "arquero" && pedido.copia_disenos.arquero_usa_jugador && " · usa el diseño del jugador"}
                </p>
                <div className="grid grid-cols-2 gap-4 sm:max-w-lg">
                  {vistas.map((v) => {
                    const src = (v.limpia && firmadas.get(v.limpia)) || v.marca;
                    return src ? (
                      <figure key={v.nombre} className="text-center text-xs">
                        <a href={src} target="_blank" rel="noopener noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt={`${d.tipo} ${v.nombre}`} className="aspect-[3/4] w-full rounded-[3px] bg-slate-100 object-contain" />
                        </a>
                        <figcaption className="mt-1">
                          {v.nombre} {v.limpia && firmadas.has(v.limpia) ? "(sin marca de agua)" : "(con marca de agua)"}
                        </figcaption>
                      </figure>
                    ) : null;
                  })}
                </div>
                {estado && estado.fuentes.length > 0 && (
                  <p className="mt-3 text-sm">
                    Tipografías subidas por el cliente:{" "}
                    {estado.fuentes.map((f, i) => (
                      <span key={f.url}>
                        {i > 0 && ", "}
                        <a href={urlPublica("recursos", f.url)} className="underline" download>
                          {f.etiqueta}
                        </a>
                      </span>
                    ))}
                  </p>
                )}
              </section>
            );
          })}

          <section className="tarjeta p-4 text-sm">
            <h2 className="titulo mb-1">Archivos de producción</h2>
            <p className="text-slate-600">
              La exportación SVG/PNG por pieza llega en la etapa 10 (con los modelos definitivos). Mientras tanto, usá como{" "}
              <strong>referencia</strong> el PDF y las vistas sin marca de agua de arriba.
            </p>
          </section>

          <section className="tarjeta overflow-x-auto p-4">
            <h2 className="titulo mb-3">Lista ({lista.length} conjuntos)</h2>
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-1">#</th>
                  <th>Nombre</th>
                  <th>Número</th>
                  <th>Camiseta</th>
                  <th>Short</th>
                  <th>Tipo</th>
                  <th className="text-right">Precio</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((j, i) => (
                  <tr key={j.id} className="border-t border-slate-100">
                    <td className="py-1 text-slate-400">{i + 1}</td>
                    <td>{j.nombre}</td>
                    <td>{j.numero}</td>
                    <td>{j.talle_camiseta}</td>
                    <td>{j.talle_short}</td>
                    <td className="capitalize">{j.tipo}</td>
                    <td className="text-right">{formatoPesos(j.precio_unitario)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-600">
              {[...resumenTalles.entries()].map(([t, n]) => `${t}: ${n}`).join(" · ")}
            </p>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="tarjeta p-4">
            <AccionesPedido pedidoId={pedido.id} estado={pedido.estado} />
          </div>
          <div className="tarjeta space-y-1 p-4 text-sm">
            <h2 className="titulo mb-1">Cliente</h2>
            <p>
              <Link href={`/admin/clientes/${pedido.usuario_id}`} className="underline">
                {pedido.nombre_cliente} {pedido.apellido_cliente}
              </Link>
            </p>
            <p>
              <a href={`mailto:${pedido.email_cliente}`} className="underline">
                {pedido.email_cliente}
              </a>
            </p>
            <p>
              Tel.: {pedido.telefono} · {pedido.localidad}
            </p>
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-oscuro btn-chico mt-2">
                <IconoWhatsApp /> Escribir por WhatsApp
              </a>
            )}
          </div>
          <div className="tarjeta space-y-1 p-4 text-sm">
            <h2 className="titulo mb-1">Pedido</h2>
            <p>Tela: {tela?.nombre ?? "—"}</p>
            <p>Enviado: {formatoFechaHora(pedido.creado_en)}</p>
            {pedido.aprobado_en && <p>Aprobado: {formatoFechaHora(pedido.aprobado_en)}</p>}
            {pedido.estado === "aprobado_pendiente_pago" && pedido.aprobado_en && <p>Vence el pago: {formatoFechaHora(venceElPago(pedido.aprobado_en))}</p>}
            <p className="text-base font-bold">Total: {formatoPesos(pedido.total)}</p>
            <a href={`/api/pedidos/${pedido.id}/pdf`} className="btn btn-secundario btn-chico mt-2">
              Descargar PDF
            </a>
          </div>
          <div className="tarjeta space-y-1 p-4 text-sm">
            <h2 className="titulo mb-1">Pago</h2>
            {pedido.pagado_en ? (
              <p className="text-negro">Pagado el {formatoFechaHora(pedido.pagado_en)}</p>
            ) : (
              <p className="text-slate-600">Sin pago confirmado.</p>
            )}
            {pedido.mp_payment_id && <p>ID de pago MP: {pedido.mp_payment_id}</p>}
            {pedido.mp_preference_id && <p className="break-all text-xs text-slate-500">Preferencia: {pedido.mp_preference_id}</p>}
            {!!eventos?.length && (
              <ul className="mt-2 space-y-1 text-xs">
                {eventos.map((e) => {
                  const monto = (e.payload as { transaction_amount?: number } | null)?.transaction_amount;
                  return (
                    <li key={`${e.mp_payment_id}-${e.estado}`}>
                      {formatoFechaHora(e.recibido_en)} · pago {e.mp_payment_id} · <strong>{e.estado}</strong>
                      {typeof monto === "number" && ` · ${formatoPesos(monto)}`}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="tarjeta p-4 text-sm">
            <h2 className="titulo mb-2">Notas internas</h2>
            <ul className="mb-3 space-y-2">
              {(notas ?? []).map((n) => {
                const autor = Array.isArray(n.autor) ? n.autor[0] : n.autor;
                return (
                  <li key={n.id} className="rounded bg-slate-50 p-2">
                    <p className="whitespace-pre-line">{n.texto}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {autor ? `${autor.nombre} ${autor.apellido} · ` : ""}
                      {formatoFechaHora(n.creado_en)}
                    </p>
                  </li>
                );
              })}
            </ul>
            <NotaInterna pedidoId={pedido.id} />
          </div>
          <div className="tarjeta p-4 text-sm">
            <h2 className="titulo mb-2">Historial</h2>
            <ol className="space-y-1">
              {(historial ?? []).map((h, i) => (
                <li key={i}>
                  <strong>{NOMBRE_ESTADO[h.estado as EstadoPedido]}</strong> <span className="text-xs text-slate-500">{formatoFechaHora(h.creado_en)}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
