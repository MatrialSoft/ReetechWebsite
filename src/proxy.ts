import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Renueva la sesión de Supabase en cada pedido de página y protege las rutas privadas.
const RUTAS_PRIVADAS = ["/cuenta", "/pedido", "/admin"];

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !clave) return NextResponse.next();

  let respuesta = NextResponse.next({ request });
  const supabase = createServerClient(url, clave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of lista) respuesta.cookies.set(name, value, options);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const ruta = request.nextUrl.pathname;
  if (!user && RUTAS_PRIVADAS.some((r) => ruta === r || ruta.startsWith(`${r}/`))) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/ingresar";
    destino.search = `?next=${encodeURIComponent(ruta + request.nextUrl.search)}`;
    return NextResponse.redirect(destino);
  }
  return respuesta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/webhooks|api/cron|favicon.ico|modelos|plantillas|plantillas-uv|.*\\.(?:svg|png|jpg|jpeg|gif|webp|glb|woff2?)$).*)"],
};
