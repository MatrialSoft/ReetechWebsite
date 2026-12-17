import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { supabaseConfigurado } from "./env";
import { supabaseServidor } from "./supabase/servidor";
import type { Perfil } from "./tipos";

export const obtenerUsuario = cache(async () => {
  // La sesión depende de cada pedido: estas páginas nunca se generan estáticas en el build.
  await connection();
  if (!supabaseConfigurado()) return null;
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export const obtenerPerfil = cache(async (): Promise<Perfil | null> => {
  const usuario = await obtenerUsuario();
  if (!usuario) return null;
  const supabase = await supabaseServidor();
  const { data } = await supabase.from("perfiles").select("*").eq("id", usuario.id).maybeSingle();
  return (data as Perfil | null) ?? null;
});

export async function requerirPerfil(volverA: string): Promise<Perfil> {
  const perfil = await obtenerPerfil();
  if (!perfil) redirect(`/ingresar?next=${encodeURIComponent(volverA)}`);
  return perfil;
}

export async function requerirAdmin(volverA = "/admin"): Promise<Perfil> {
  const perfil = await requerirPerfil(volverA);
  if (perfil.rol !== "administrador") redirect("/");
  return perfil;
}
