import { NextResponse } from "next/server";
import { generarPdf } from "@/lib/pdf/documento";
import { ErrorPedido, calcularPedido, esquemaDatosLista } from "@/lib/pedidos/servidor";
import { supabaseServidor } from "@/lib/supabase/servidor";

// PDF del resumen antes de enviar el pedido (Flujo 3, paso 6). El total se calcula en el servidor.
export async function POST(request: Request) {
  const db = await supabaseServidor();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Iniciá sesión para exportar el PDF." }, { status: 401 });

  const datos = esquemaDatosLista.safeParse(await request.json().catch(() => null));
  if (!datos.success) return NextResponse.json({ error: "Datos de la lista no válidos." }, { status: 400 });

  try {
    const calc = await calcularPedido(db, datos.data);
    const { data: perfil } = await db.from("perfiles").select("nombre, apellido, email").eq("id", auth.user.id).single();
    const imagenes = (p: Record<string, string | undefined>) => [p.frente, p.espalda].filter((x): x is string => !!x);
    const pdf = await generarPdf({
      titulo: "Resumen del pedido",
      fecha: new Date(),
      equipo: calc.equipo.nombre,
      cliente: perfil ? { nombre: `${perfil.nombre} ${perfil.apellido}`, email: perfil.email } : undefined,
      tela: calc.tela.nombre,
      disenos: [
        { tipo: "jugador" as const, variante: calc.variantes.jugador, precio: calc.total.precioJugador, imagenes: imagenes(calc.disenos.jugador.preview_urls as Record<string, string>) },
        ...(calc.total.cantidadArqueros > 0
          ? [
              {
                tipo: "arquero" as const,
                variante: calc.variantes.arquero,
                precio: calc.total.precioArquero,
                imagenes: imagenes((calc.disenos.arquero ?? calc.disenos.jugador).preview_urls as Record<string, string>),
              },
            ]
          : []),
      ],
      integrantes: calc.filas.map((f) => ({ ...f, nombre: f.nombre.toUpperCase() })),
      resumen: calc.lista.resumen,
      total: calc.total.total,
      conMarcaAgua: true,
    });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="reetech-${calc.equipo.nombre.replace(/[^\w-]+/g, "_")}.pdf"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ErrorPedido) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: "No se pudo generar el PDF." }, { status: 500 });
  }
}
