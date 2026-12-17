"use client";

import { PIEZAS_LIENZO } from "./layout";
import type { MotorEditor } from "./motor";

/**
 * Imagen plana del conjunto (frente o espalda) armada con las piezas del lienzo.
 * Se usa cuando el navegador no tiene WebGL (como imagen fija y como preview).
 */
export async function previewPlano(motor: MotorEditor, vista: "frente" | "espalda", conMarca: boolean): Promise<Blob | null> {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = 800;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, c.width, c.height);
  motor.usarMarcaAgua(conMarca);
  const cam = PIEZAS_LIENZO.camiseta[vista];
  const sho = PIEZAS_LIENZO.short[vista];
  ctx.drawImage(motor.texturas.camiseta, cam.x, cam.y, cam.w, cam.h, 90, 20, 420, 420 * (cam.h / cam.w));
  ctx.drawImage(motor.texturas.short, sho.x, sho.y, sho.w, sho.h, 160, 470, 280, 300);
  motor.usarMarcaAgua(true);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}

export async function blobADataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result));
    lector.onerror = mal;
    lector.readAsDataURL(blob);
  });
}
