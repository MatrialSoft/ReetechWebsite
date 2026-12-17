import "server-only";
import type { PagoMP } from "./notificaciones";

const API = "https://api.mercadopago.com";

function token(): string {
  const t = process.env.MP_ACCESS_TOKEN;
  if (!t) throw new Error("Falta MP_ACCESS_TOKEN");
  return t;
}

export interface Preferencia {
  id: string;
  init_point: string;
}

export async function crearPreferencia(p: {
  pedidoId: string;
  numero: number;
  equipo: string;
  total: number;
  email: string;
  urlBase: string;
  vence: Date;
}): Promise<Preferencia> {
  const vuelta = `${p.urlBase}/cuenta/pedidos/${p.pedidoId}`;
  const r = await fetch(`${API}/checkout/preferences`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token()}`,
      "content-type": "application/json",
      "x-idempotency-key": `pref-${p.pedidoId}-${p.vence.getTime()}-${p.total}`,
    },
    body: JSON.stringify({
      items: [
        {
          id: p.pedidoId,
          title: `Reetech · Pedido #${p.numero} · ${p.equipo}`.slice(0, 250),
          quantity: 1,
          currency_id: "ARS",
          unit_price: p.total,
        },
      ],
      payer: { email: p.email },
      external_reference: p.pedidoId,
      notification_url: `${p.urlBase}/api/webhooks/mercadopago`,
      back_urls: { success: `${vuelta}?pago=aprobado`, pending: `${vuelta}?pago=pendiente`, failure: `${vuelta}?pago=rechazado` },
      auto_return: "approved",
      statement_descriptor: "REETECH",
      expires: true,
      expiration_date_to: p.vence.toISOString(),
      // Pagos en efectivo: el ticket vence con el plazo de 3 días.
      date_of_expiration: p.vence.toISOString(),
    }),
  });
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}: ${await r.text()}`);
  const datos = await r.json();
  return { id: datos.id, init_point: datos.init_point };
}

/** Consulta el pago en la API (nunca se confía en la notificación ni en la vuelta del navegador). */
export async function obtenerPago(id: string): Promise<PagoMP | null> {
  const r = await fetch(`${API}/v1/payments/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${token()}` }, cache: "no-store" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status}`);
  const p = await r.json();
  return {
    id: String(p.id),
    status: String(p.status),
    external_reference: p.external_reference ?? null,
    transaction_amount: Number(p.transaction_amount),
    currency_id: String(p.currency_id),
  };
}
