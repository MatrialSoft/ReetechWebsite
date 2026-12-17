"use client";

import { supabaseNavegador } from "@/lib/supabase/cliente";

/** Sube un archivo al bucket público (solo el administrador tiene permiso por política de Storage). */
export async function subirPublico(ruta: string, archivo: Blob, contentType: string): Promise<{ ruta: string } | { error: string }> {
  const { error } = await supabaseNavegador().storage.from("publico").upload(ruta, archivo, { contentType, upsert: false, cacheControl: "31536000" });
  if (error) return { error: error.message.includes("exceeded") ? "El archivo supera los 5 MB." : `No se pudo subir: ${error.message}` };
  return { ruta };
}

export function nombreUnico(extension: string): string {
  return `${crypto.randomUUID()}.${extension}`;
}

/** Optimiza una foto en el navegador: lado mayor de 1920 px y WebP. */
export async function optimizarFoto(archivo: File, ladoMaximo = 1920): Promise<Blob> {
  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
  if (!blob) throw new Error("No se pudo optimizar la imagen.");
  return blob;
}
