// Variables públicas (se pueden usar en el navegador).
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const supabaseConfigurado = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** URL pública de un archivo de Storage, o la ruta tal cual si ya es una URL o un archivo del sitio. */
export function urlPublica(bucket: "publico" | "recursos", ruta: string | null | undefined): string {
  if (!ruta) return "";
  if (/^(https?:|data:|blob:|\/)/.test(ruta)) return ruta;
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${ruta}`;
}
