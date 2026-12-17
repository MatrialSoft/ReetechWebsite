import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../env";

let cliente: SupabaseClient | null = null;

/**
 * Cliente con service role: saltea RLS. Usar solo en el servidor y solo después de verificar
 * quién hace la operación (altas de pedidos, notificaciones de pago, tareas programadas).
 */
export function supabaseAdmin(): SupabaseClient {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  if (!cliente) {
    cliente = createClient(SUPABASE_URL, clave, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return cliente;
}
