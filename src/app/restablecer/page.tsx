import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormRestablecer } from "@/components/auth/form-restablecer";
import { MarcoAuth } from "@/components/auth/marco-auth";
import { TituloPagina } from "@/components/ui";
import { obtenerUsuario } from "@/lib/sesion";

export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false } };

export default async function PaginaRestablecer() {
  // El enlace del email inicia una sesión temporal; sin ella el enlace venció.
  if (!(await obtenerUsuario())) redirect("/ingresar?aviso=enlace_vencido");
  return (
    <MarcoAuth>
      <TituloPagina>Creá una contraseña nueva</TituloPagina>
      <FormRestablecer />
    </MarcoAuth>
  );
}
