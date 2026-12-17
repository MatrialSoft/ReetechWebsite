import "server-only";

export interface Email {
  para: { email: string; nombre?: string }[];
  asunto: string;
  html: string;
  responderA?: string;
}

/**
 * Envía un email transaccional con la API de Brevo. Sin BREVO_API_KEY (desarrollo) lo muestra en consola.
 * Nunca lanza: un email que falla no debe romper un pago o un cambio de estado.
 */
export async function enviarEmail(email: Email): Promise<boolean> {
  const destinatarios = email.para.filter((p) => p.email);
  if (!destinatarios.length) return false;
  const clave = process.env.BREVO_API_KEY;
  if (!clave) {
    console.info(`[email sin enviar: falta BREVO_API_KEY] Para: ${destinatarios.map((d) => d.email).join(", ")} · ${email.asunto}`);
    return false;
  }
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": clave, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: process.env.EMAIL_REMITENTE ?? "pedidos@reetech.com.ar", name: process.env.EMAIL_REMITENTE_NOMBRE ?? "Reetech" },
        to: destinatarios.map((d) => ({ email: d.email, name: d.nombre })),
        subject: email.asunto,
        htmlContent: email.html,
        ...(email.responderA ? { replyTo: { email: email.responderA } } : {}),
      }),
    });
    if (!r.ok) console.error("Brevo respondió", r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error("No se pudo enviar el email", e);
    return false;
  }
}
