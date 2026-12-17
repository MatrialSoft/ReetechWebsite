import "server-only";
import { SITE_URL } from "../env";
import { formatoFecha, formatoPesos } from "../formato";
import { NOMBRE_ESTADO } from "../pedidos/estados";
import { venceElPago } from "../pedidos/cancelacion";
import { supabaseAdmin } from "../supabase/admin";
import type { EstadoPedido, Pedido } from "../tipos";
import { enviarEmail } from "./brevo";

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// Correo con la identidad de la marca. El logo va como imagen (PNG): los clientes de correo no cargan Saira
// y el manual no permite reemplazar el nombre por texto suelto.
const FUENTE = "Saira,'Segoe UI',Arial,Helvetica,sans-serif";

function plantilla(titulo: string, cuerpo: string, boton?: { texto: string; url: string }) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#E6E4DE;font-family:${FUENTE};color:#000000">
<div style="max-width:560px;margin:0 auto;padding:24px 12px">
<div style="background:#000000;padding:22px 28px"><img src="${SITE_URL}/marca/reetech-email.png" width="184" height="44" alt="Reetech" style="display:block;border:0"></div>
<div style="background:#ffffff;padding:28px">
<h1 style="font-size:21px;line-height:1.25;font-weight:600;margin:0 0 18px">${escapar(titulo)}</h1>
${cuerpo}
${boton ? `<p style="margin:26px 0 0"><a href="${boton.url}" style="background:#DA291C;color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:3px;display:inline-block;font-weight:600">${escapar(boton.texto)}</a></p>` : ""}
</div>
<p style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6C6A65;text-align:center;margin:18px 0 0">Reetech · Rendimiento a medida</p>
</div></body></html>`;
}

const p = (texto: string) => `<p style="margin:0 0 12px;line-height:1.65">${texto}</p>`;

export async function emailAdministrador(): Promise<string | null> {
  try {
    const { data } = await supabaseAdmin().from("contenido_sitio").select("valor").eq("clave", "email_avisos").maybeSingle();
    return data?.valor?.trim() || process.env.ADMIN_EMAIL || null;
  } catch {
    return process.env.ADMIN_EMAIL || null;
  }
}

async function cargarPedido(pedidoId: string): Promise<Pedido | null> {
  const { data } = await supabaseAdmin().from("pedidos").select("*").eq("id", pedidoId).maybeSingle();
  return (data as Pedido | null) ?? null;
}

async function plazoSemanas(): Promise<number> {
  const { data } = await supabaseAdmin().from("contenido_sitio").select("valor").eq("clave", "plazo_entrega_semanas").maybeSingle();
  const n = Number.parseInt(data?.valor ?? "4", 10);
  return Number.isFinite(n) && n > 0 ? n : 4;
}

/** Aviso al cliente de cada cambio de estado (Módulo 3: "el sistema avisa por email cada cambio de estado"). */
export async function avisarCambioEstado(pedidoId: string, estado: EstadoPedido): Promise<void> {
  const pedido = await cargarPedido(pedidoId);
  if (!pedido) return;
  const urlPedido = `${SITE_URL}/cuenta/pedidos/${pedido.id}`;
  const saludo = p(`Hola ${escapar(pedido.nombre_cliente)}:`);
  const ref = `pedido #${pedido.numero} (${escapar(pedido.nombre_equipo)})`;
  let titulo = `Tu pedido #${pedido.numero}: ${NOMBRE_ESTADO[estado]}`;
  let cuerpo = saludo + p(`Tu ${ref} pasó a <strong>${NOMBRE_ESTADO[estado]}</strong>.`);
  let boton: { texto: string; url: string } | undefined = { texto: "Ver el pedido", url: urlPedido };

  switch (estado) {
    case "en_revision":
      titulo = `Recibimos tu pedido #${pedido.numero}`;
      cuerpo = saludo + p(`Recibimos tu ${ref}. Vamos a revisar el diseño y te avisamos cuando esté aprobado para pagar.`) + p(`Total: <strong>${formatoPesos(pedido.total)}</strong>.`);
      break;
    case "cambios_pedidos":
      titulo = `Tu pedido #${pedido.numero} necesita cambios`;
      cuerpo =
        saludo +
        p(`Revisamos el diseño de tu ${ref} y te pedimos algunos cambios antes de aprobarlo:`) +
        `<blockquote style="margin:0 0 12px;padding:12px;background:#F7F6F3;border-left:3px solid #540000">${escapar(pedido.nota_revision ?? "").replace(/\n/g, "<br>")}</blockquote>` +
        p("Ajustá el diseño y volvé a enviarlo desde el pedido.");
      break;
    case "aprobado_pendiente_pago":
      titulo = `¡Aprobamos el diseño! Ya podés pagar el pedido #${pedido.numero}`;
      cuerpo =
        saludo +
        p(`Aprobamos el diseño de tu ${ref}. Total a pagar: <strong>${formatoPesos(pedido.total)}</strong>.`) +
        p(`Tenés tiempo hasta el <strong>${pedido.aprobado_en ? formatoFecha(venceElPago(pedido.aprobado_en)) : "plazo de 3 días"}</strong> para pagar; después el pedido se cancela.`);
      boton = { texto: "Pagar con Mercado Pago", url: urlPedido };
      break;
    case "pagado": {
      const semanas = await plazoSemanas();
      titulo = `Confirmamos el pago del pedido #${pedido.numero}`;
      cuerpo =
        saludo +
        p(`Recibimos el pago de tu ${ref} por <strong>${formatoPesos(pedido.total)}</strong>.`) +
        p(`Plazo de entrega estimado: <strong>${semanas} semanas</strong> desde hoy. El envío lo coordinamos por WhatsApp.`);
      break;
    }
    case "cancelado":
      titulo = `Se canceló el pedido #${pedido.numero}`;
      cuerpo =
        saludo +
        p(
          pedido.aprobado_en && !pedido.pagado_en
            ? `Tu ${ref} se canceló porque no se registró el pago dentro de los 3 días desde la aprobación. Si querés retomarlo, escribinos.`
            : `Tu ${ref} se canceló. Si tenés dudas o querés retomarlo, escribinos.`,
        );
      boton = undefined;
      break;
  }
  await enviarEmail({ para: [{ email: pedido.email_cliente, nombre: `${pedido.nombre_cliente} ${pedido.apellido_cliente}` }], asunto: titulo, html: plantilla(titulo, cuerpo, boton) });
}

export async function avisarAdministrador(asunto: string, lineas: string[], enlace?: string): Promise<void> {
  const destino = await emailAdministrador();
  if (!destino) return;
  await enviarEmail({
    para: [{ email: destino }],
    asunto,
    html: plantilla(asunto, lineas.map((l) => p(escapar(l))).join(""), enlace ? { texto: "Abrir en el panel", url: enlace } : undefined),
  });
}

export async function avisarAdministradorPedido(pedidoId: string, motivo: string): Promise<void> {
  const pedido = await cargarPedido(pedidoId);
  if (!pedido) return;
  await avisarAdministrador(
    `Pedido #${pedido.numero}: ${motivo}`,
    [
      `Equipo: ${pedido.nombre_equipo}`,
      `Cliente: ${pedido.nombre_cliente} ${pedido.apellido_cliente} (${pedido.email_cliente}) · Tel.: ${pedido.telefono} · ${pedido.localidad}`,
      `Total: ${formatoPesos(pedido.total)}`,
    ],
    `${SITE_URL}/admin/pedidos/${pedido.id}`,
  );
}

export async function avisarMensajeContacto(m: { nombre: string; contacto: string; mensaje: string }): Promise<void> {
  const destino = await emailAdministrador();
  if (!destino) return;
  const esEmail = /@/.test(m.contacto);
  await enviarEmail({
    para: [{ email: destino }],
    asunto: `Nuevo mensaje de ${m.nombre}`,
    responderA: esEmail ? m.contacto : undefined,
    html: plantilla(
      "Nuevo mensaje desde Contacto",
      p(`<strong>Nombre:</strong> ${escapar(m.nombre)}`) + p(`<strong>Contacto:</strong> ${escapar(m.contacto)}`) + p(escapar(m.mensaje).replace(/\n/g, "<br>")),
      { texto: "Ver mensajes en el panel", url: `${SITE_URL}/admin/mensajes` },
    ),
  });
}
