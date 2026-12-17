import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormRegistro } from "@/components/auth/form-registro";
import { MarcoAuth } from "@/components/auth/marco-auth";
import { TituloPagina } from "@/components/ui";
import { obtenerUsuario } from "@/lib/sesion";
import { destinoSeguro } from "@/lib/validacion/auth";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export default async function PaginaRegistro({ searchParams }: PageProps<"/registrarse">) {
  const sp = await searchParams;
  const next = destinoSeguro(typeof sp.next === "string" ? sp.next : null);
  if (await obtenerUsuario()) redirect(next);
  return (
    <MarcoAuth>
      <TituloPagina bajada="Guardá tus diseños, cargá la lista de jugadores y hacé tu pedido.">Creá tu cuenta</TituloPagina>
      <FormRegistro next={next} />
    </MarcoAuth>
  );
}
