import { NextResponse } from "next/server";
import { z } from "zod";
import { MAX_BYTES } from "@/lib/archivos";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";

// Emite una URL firmada para subir un archivo directo a Supabase Storage.
// El servidor valida quién sube, el tipo y el tamaño; el bucket vuelve a limitar tipo y tamaño.

const SUBIDAS_POR_HORA = 60;

const esquema = z.object({
  destino: z.enum(["recurso", "preview", "preview_limpia"]),
  mime: z.enum(["image/png", "image/jpeg", "image/svg+xml", "image/webp", "font/ttf", "font/otf", "font/woff"]),
  tamano: z.number().int().positive().max(MAX_BYTES),
});

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/svg+xml": "svg",
  "image/webp": "webp",
  "font/ttf": "ttf",
  "font/otf": "otf",
  "font/woff": "woff",
};

export async function POST(request: Request) {
  const supabase = await supabaseServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Iniciá sesión para subir archivos." }, { status: 401 });

  const datos = esquema.safeParse(await request.json().catch(() => null));
  if (!datos.success) return NextResponse.json({ error: "Archivo no válido: tipo o tamaño no permitido (máximo 5 MB)." }, { status: 400 });
  const { destino, mime } = datos.data;
  if (destino !== "recurso" && mime !== "image/webp" && mime !== "image/png") {
    return NextResponse.json({ error: "Formato de imagen no válido." }, { status: 400 });
  }

  const { data: recientes } = await supabase.rpc("contar_subidas_recientes");
  if (typeof recientes === "number" && recientes >= SUBIDAS_POR_HORA) {
    return NextResponse.json({ error: "Subiste muchos archivos en poco tiempo. Esperá un rato." }, { status: 429 });
  }

  const bucket = destino === "preview_limpia" ? "privado" : "recursos";
  const carpeta = destino === "recurso" ? "archivos" : destino === "preview" ? "previews" : "limpias";
  const ruta = `${auth.user.id}/${carpeta}/${crypto.randomUUID()}.${EXT[mime]}`;
  const { data, error } = await supabaseAdmin().storage.from(bucket).createSignedUploadUrl(ruta);
  if (error || !data) return NextResponse.json({ error: "No se pudo preparar la subida." }, { status: 500 });
  return NextResponse.json({ bucket, ruta: data.path, token: data.token });
}
