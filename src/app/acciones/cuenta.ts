"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServidor } from "@/lib/supabase/servidor";

export async function actualizarPerfil(_: { ok: boolean; error?: string }, form: FormData): Promise<{ ok: boolean; error?: string }> {
  const db = await supabaseServidor();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return { ok: false, error: "Iniciá sesión." };
  const datos = z
    .object({ nombre: z.string().trim().min(1, "Completá tu nombre").max(80), apellido: z.string().trim().min(1, "Completá tu apellido").max(80) })
    .safeParse({ nombre: form.get("nombre"), apellido: form.get("apellido") });
  if (!datos.success) return { ok: false, error: datos.error.issues[0]?.message };
  const { error } = await db.from("perfiles").update(datos.data).eq("id", auth.user.id);
  if (error) return { ok: false, error: "No se pudo guardar." };
  revalidatePath("/cuenta");
  return { ok: true };
}

export async function cerrarSesion() {
  const db = await supabaseServidor();
  await db.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
