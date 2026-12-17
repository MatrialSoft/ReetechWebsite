import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { destinoSeguro } from "@/lib/validacion/auth";

// Vuelta de Google, del enlace de verificación de email y del de recuperación de contraseña.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = destinoSeguro(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const tipo = searchParams.get("type") as EmailOtpType | null;
  const supabase = await supabaseServidor();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  } else if (tokenHash && tipo) {
    const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  // Ingreso con Google cancelado: vuelve a donde estaba (el diseño sigue guardado en el navegador).
  const errorProveedor = searchParams.get("error");
  if (errorProveedor === "access_denied") {
    return NextResponse.redirect(`${origin}/ingresar?next=${encodeURIComponent(next)}&aviso=cancelado`);
  }
  return NextResponse.redirect(`${origin}/ingresar?next=${encodeURIComponent(next)}&aviso=enlace_vencido`);
}
