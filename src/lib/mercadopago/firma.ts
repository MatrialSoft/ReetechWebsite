// Verificación de la firma (x-signature) de las notificaciones de Mercado Pago.
// Manifiesto: "id:{data.id};request-id:{x-request-id};ts:{ts};" firmado con HMAC-SHA256 y la clave secreta.

import { createHmac, timingSafeEqual } from "node:crypto";

export interface DatosFirma {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}

export function parsearFirma(xSignature: string): { ts: string | null; v1: string | null } {
  let ts: string | null = null;
  let v1: string | null = null;
  for (const parte of xSignature.split(",")) {
    const [clave, valor] = parte.split("=", 2).map((s) => s?.trim());
    if (clave === "ts") ts = valor ?? null;
    if (clave === "v1") v1 = valor ?? null;
  }
  return { ts, v1 };
}

export function armarManifiesto(dataId: string | null, requestId: string | null, ts: string): string {
  let m = "";
  // Mercado Pago indica pasar el id a minúsculas si es alfanumérico.
  if (dataId) m += `id:${dataId.toLowerCase()};`;
  if (requestId) m += `request-id:${requestId};`;
  m += `ts:${ts};`;
  return m;
}

export function firmar(manifiesto: string, secreto: string): string {
  return createHmac("sha256", secreto).update(manifiesto).digest("hex");
}

// No se descartan notificaciones por antigüedad: Mercado Pago reintenta, y una repetida es inofensiva
// porque el pago siempre se consulta en la API y cada evento se procesa una sola vez.
export function verificarFirma(d: DatosFirma, secreto: string): boolean {
  if (!secreto || !d.xSignature) return false;
  const { ts, v1 } = parsearFirma(d.xSignature);
  if (!ts || !v1 || !/^[0-9a-f]+$/i.test(v1)) return false;
  const esperado = firmar(armarManifiesto(d.dataId, d.xRequestId, ts), secreto);
  const a = Buffer.from(esperado, "hex");
  const b = Buffer.from(v1, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
