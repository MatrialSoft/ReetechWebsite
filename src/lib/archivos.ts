// Reglas de archivos subidos (Flujo 2 y requisitos de seguridad): tipo y tamaño, máximo 5 MB.

export const MAX_BYTES = 5 * 1024 * 1024;

export type TipoSubida = "imagen" | "tipografia" | "preview";

export const MIME_IMAGEN = ["image/png", "image/jpeg", "image/svg+xml"] as const;
export const MIME_TIPOGRAFIA = ["font/ttf", "font/otf", "font/woff"] as const;

const EXT_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  svg: "image/svg+xml",
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  webp: "image/webp",
};

/** Mime a partir de la extensión (los navegadores informan mal el tipo de las tipografías). */
export function mimeDeArchivo(nombre: string): string | null {
  const ext = nombre.split(".").pop()?.toLowerCase() ?? "";
  return EXT_MIME[ext] ?? null;
}

export function validarArchivo(archivo: { name: string; size: number }, tipo: "imagen" | "tipografia"): string | null {
  const mime = mimeDeArchivo(archivo.name);
  if (tipo === "imagen" && (!mime || !(MIME_IMAGEN as readonly string[]).includes(mime))) {
    return "El archivo tiene que ser PNG, JPG o SVG.";
  }
  if (tipo === "tipografia" && (!mime || !(MIME_TIPOGRAFIA as readonly string[]).includes(mime))) {
    return "La tipografía tiene que ser TTF, OTF o WOFF.";
  }
  if (archivo.size > MAX_BYTES) return "El archivo supera los 5 MB.";
  if (archivo.size === 0) return "El archivo está vacío.";
  return null;
}

/** Firmas de los primeros bytes para no confiar solo en la extensión. */
export function coincideFirma(bytes: Uint8Array, mime: string): boolean {
  const empieza = (...b: number[]) => b.every((v, i) => bytes[i] === v);
  switch (mime) {
    case "image/png":
      return empieza(0x89, 0x50, 0x4e, 0x47);
    case "image/jpeg":
      return empieza(0xff, 0xd8, 0xff);
    case "image/webp":
      return empieza(0x52, 0x49, 0x46, 0x46);
    case "image/svg+xml": {
      const texto = new TextDecoder().decode(bytes.slice(0, 512)).trimStart().toLowerCase();
      return texto.startsWith("<svg") || texto.startsWith("<?xml");
    }
    case "font/ttf":
      return empieza(0x00, 0x01, 0x00, 0x00) || empieza(0x74, 0x72, 0x75, 0x65);
    case "font/otf":
      return empieza(0x4f, 0x54, 0x54, 0x4f);
    case "font/woff":
      return empieza(0x77, 0x4f, 0x46, 0x46);
    default:
      return false;
  }
}
