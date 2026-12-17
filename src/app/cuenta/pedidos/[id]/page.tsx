import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EtiquetaEstado } from "@/components/estado-pedido";
import { IconoWhatsApp } from "@/components/iconos";
import { Aviso, Contenedor } from "@/components/ui";
import { obtenerContenido, plazoEntregaSemanas } from "@/lib/contenido";
import { enlaceWhatsApp, formatoFecha, formatoFechaHora, formatoPesos } from "@/lib/formato";
import { puedePagar, venceElPago } from "@/lib/pedidos/cancelacion";
import { NOMBRE_ESTADO } from "@/lib/pedidos/estados";
import { requerirPerfil } from "@/lib/sesion";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { EstadoPedido, Pedido, PedidoJugador } from "@/lib/tipos";

export const metadata: Metadata = { title: "Detalle del pedido", robots: { index: false } };

const AVISO_PAGO: Record<string, { tipo: "exito" | "info" | "error"; texto: string }> = {
  aprobado: { tipo: "exito", texto: "¡Gracias! Mercado Pago aprobó el pago. En unos instantes lo confirmamos y te llega un email." },
  pendiente: { tipo: "info", texto: "El pago quedó pendiente. Cuando Mercado Pago lo apruebe, el pedido pasa a Pagado y te avisamos por email." },
  rechazado: { tipo: "error", texto: "El pago fue rechazado. Podés volver a intentar mientras no venza el plazo." },
  no_disponible: { tipo: "error", texto: "Este pedido no se puede pagar ahora (no está aprobado o venció el plazo)." },
  error: { tipo: "error", texto: "No pudimos conectar con Mercado Pago. Probá de nuevo en unos minutos." },
};

export default async function DetallePedido({ params, searchParams }: PageProps<"/cuenta/pedidos/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  await requerirPerfil(`/cuenta/pedidos/${id}`);
  const db = await supabaseServidor();
  const { data } = await db.from("pedidos").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const pedido = data as Pedido;
  const [{ data: jugadores }, { data: historial }, { data: tela }, contenido] = await Promise.all([
    db.from("pedido_jugadores").select("*").eq("pedido_id", id).order("orden"),
    db.from("pedido_historial").select("estado, nota, creado_en").eq("pedido_id", id).order("creado_en"),
    db.from("telas").select("nombre").eq("id", pedido.tela_id).maybeSingle(),
    obtenerContenido(),
  ]);
  const lista = (jugadores ?? []) as PedidoJugador[];
  const ahora = new Date();
  const pagable = puedePagar(pedido, ahora);
  const whatsapp = enlaceWhatsApp(contenido.whatsapp, `Hola Reetech, tengo una consulta sobre el pedido #${pedido.numero} (${pedido.nombre_equipo}).`);
  const avisoPago = typeof sp.pago === "string" ? AVISO_PAGO[sp.pago] : null;
  const disenos = [pedido.copia_disenos.jugador, pedido.copia_disenos.arquero].filter((d) => !!d);

  return (
    <Contenedor>
      <Link href="/cuenta/pedidos" className="text-sm underline">
        ← Mis pedidos
      </Link>
      <div className="mt-2 mb-6 flex flex-wrap items-center gap-3">
        <h1 className="titulo mr-auto text-3xl">
          Pedido #{pedido.numero} · {pedido.nombre_equipo}
        </h1>
        <EtiquetaEstado estado={pedido.estado} />
      </div>

      <div className="mb-6 space-y-2">
        {sp.enviado && <Aviso tipo="exito">¡Listo! Enviamos tu pedido a revisión. Te avisamos por email cuando esté aprobado para pagar.</Aviso>}
        {avisoPago && <Aviso tipo={avisoPago.tipo}>{avisoPago.texto}</Aviso>}
        {pedido.estado === "cambios_pedidos" && (
          <Aviso tipo="alerta">
            <p className="font-semibold">Reetech pidió cambios:</p>
            <p className="mt-1 whitespace-pre-line">{pedido.nota_revision}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/disenar?equipo=${pedido.equipo_id}`} className="btn btn-secundario btn-chico">
                Ajustar el diseño
              </Link>
              <Link href={`/pedido/nuevo?equipo=${pedido.equipo_id}`} className="btn btn-primario btn-chico">
                Revisar y volver a enviar
              </Link>
            </div>
          </Aviso>
        )}
        {pedido.estado === "en_revision" && <Aviso>Estamos revisando el diseño. Mientras tanto, el diseño queda bloqueado: si lo cambiás, el pedido vuelve a revisión.</Aviso>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="tarjeta p-4">
            <h2 className="titulo mb-3">Diseños</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {disenos.flatMap((d) =>
                [d.preview_urls.frente, d.preview_urls.espalda]
                  .filter((u): u is string => !!u)
                  .map((u, i) => (
                    <figure key={u} className="text-center text-xs">
                      <div className="protegido relative aspect-[3/4] overflow-hidden rounded-[3px] bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt={`${d.tipo} ${i ? "espalda" : "frente"}`} className="h-full w-full object-contain" draggable={false} />
                        <div className="marca-agua" />
                      </div>
                      <figcaption className="mt-1 capitalize">
                        {d.tipo} · {i ? "espalda" : "frente"}
                      </figcaption>
                    </figure>
                  )),
              )}
            </div>
          </section>

          <section className="tarjeta overflow-x-auto p-4">
            <h2 className="titulo mb-3">Lista ({lista.length} conjuntos)</h2>
            <table className="w-full min-w-[480px] text-sm">
              <thead className="text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-1">Nombre</th>
                  <th>Número</th>
                  <th>Camiseta</th>
                  <th>Short</th>
                  <th>Tipo</th>
                  <th className="text-right">Precio</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((j) => (
                  <tr key={j.id} className="border-t border-slate-100">
                    <td className="py-1">{j.nombre}</td>
                    <td>{j.numero}</td>
                    <td>{j.talle_camiseta}</td>
                    <td>{j.talle_short}</td>
                    <td className="capitalize">{j.tipo}</td>
                    <td className="text-right">{formatoPesos(j.precio_unitario)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="tarjeta space-y-2 p-4 text-sm">
            <p>Tela: {tela?.nombre}</p>
            <p>Enviado: {formatoFechaHora(pedido.creado_en)}</p>
            <p className="text-lg font-bold">Total: {formatoPesos(pedido.total)}</p>
            <p className="text-xs text-slate-500">El envío se coordina aparte con Reetech y no se cobra acá.</p>
            {pagable && (
              <>
                <p className="text-vino">Tenés tiempo para pagar hasta el {formatoFechaHora(venceElPago(pedido.aprobado_en!))}.</p>
                <form action={`/api/pedidos/${pedido.id}/pagar`} method="post">
                  <button type="submit" className="btn btn-primario w-full">
                    Pagar con Mercado Pago
                  </button>
                </form>
              </>
            )}
            {pedido.pagado_en && (
              <p className="text-negro">
                Pagado el {formatoFecha(pedido.pagado_en)}. Entrega estimada: {plazoEntregaSemanas(contenido)} semanas desde el pago.
              </p>
            )}
            <a href={`/api/pedidos/${pedido.id}/pdf`} className="btn btn-secundario w-full">
              Descargar PDF
            </a>
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-oscuro w-full">
                <IconoWhatsApp />
                Consultar por WhatsApp
              </a>
            )}
          </div>
          <div className="tarjeta p-4 text-sm">
            <h2 className="titulo mb-2">Historial</h2>
            <ol className="space-y-2">
              {(historial ?? []).map((h, i) => (
                <li key={i}>
                  <span className="font-semibold">{NOMBRE_ESTADO[h.estado as EstadoPedido]}</span>
                  <span className="block text-xs text-slate-500">{formatoFechaHora(h.creado_en)}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </Contenedor>
  );
}
