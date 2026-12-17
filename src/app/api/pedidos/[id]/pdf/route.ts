import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { pdfDePedido } from "@/lib/pdf/pedido";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Pedido } from "@/lib/tipos";

export async function GET(_: NextRequest, ctx: RouteContext<"/api/pedidos/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "Pedido no válido" }, { status: 400 });
  const db = await supabaseServidor();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Iniciá sesión." }, { status: 401 });
  // RLS: el cliente solo lee sus pedidos; el administrador, todos.
  const { data: pedido } = await db.from("pedidos").select("*").eq("id", id).maybeSingle();
  if (!pedido) return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  const { data: perfil } = await db.from("perfiles").select("rol").eq("id", auth.user.id).single();
  const paraAdmin = perfil?.rol === "administrador";
  const pdf = await pdfDePedido(db, pedido as Pedido, paraAdmin);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="reetech-pedido-${pedido.numero}.pdf"`,
      "cache-control": "no-store",
    },
  });
}
