"use client";

import { MAX_BYTES } from "../archivos";
import { urlPublica } from "../env";
import { supabaseNavegador } from "../supabase/cliente";

export type DestinoSubida = "recurso" | "preview" | "preview_limpia";

/** Sube un archivo con URL firmada emitida por el servidor. Devuelve la ruta y, si es pública, su URL. */
export async function subirArchivo(archivo: Blob, mime: string, destino: DestinoSubida): Promise<{ ruta: string; url: string | null }> {
  if (archivo.size > MAX_BYTES) throw new Error("El archivo supera los 5 MB.");
  const r = await fetch("/api/subidas", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ destino, mime, tamano: archivo.size }),
  });
  const datos = await r.json();
  if (!r.ok) throw new Error(datos.error ?? "No se pudo subir el archivo.");
  const { error } = await supabaseNavegador().storage.from(datos.bucket).uploadToSignedUrl(datos.ruta, datos.token, archivo, { contentType: mime });
  if (error) throw new Error("No se pudo subir el archivo.");
  return { ruta: datos.ruta, url: datos.bucket === "recursos" ? urlPublica("recursos", datos.ruta) : null };
}

export function dataUrlABlob(dataUrl: string): { blob: Blob; mime: string } {
  const [cabecera, datos] = dataUrl.split(",", 2);
  const mime = /data:([^;]+)/.exec(cabecera)?.[1] ?? "application/octet-stream";
  const esBase64 = cabecera.includes(";base64");
  const bytes = esBase64 ? Uint8Array.from(atob(datos), (c) => c.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(datos));
  return { blob: new Blob([bytes], { type: mime }), mime };
}
