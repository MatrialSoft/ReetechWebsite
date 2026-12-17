import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MarcoAuth } from "@/components/auth/marco-auth";
import { TituloPagina } from "@/components/ui";
import { FormIngreso } from "@/components/auth/form-ingreso";
import { obtenerUsuario } from "@/lib/sesion";
import { destinoSeguro } from "@/lib/validacion/auth";

export const metadata: Metadata = { title: "Ingresar", robots: { index: false } };

export default async function PaginaIngresar({ searchParams }: PageProps<"/ingresar">) {
  const sp = await searchParams;
  const next = destinoSeguro(typeof sp.next === "string" ? sp.next : null);
  if (await obtenerUsuario()) redirect(next);
  const aviso = typeof sp.aviso === "string" ? sp.aviso : null;
  return (
    <MarcoAuth>
      <TituloPagina bajada="Para guardar, compartir y exportar tus diseños y hacer pedidos.">Ingresá a tu cuenta</TituloPagina>
      <FormIngreso next={next} aviso={aviso} />
    </MarcoAuth>
  );
}
