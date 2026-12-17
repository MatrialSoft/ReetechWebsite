import type { Metadata } from "next";
import { FormRecuperar } from "@/components/auth/form-recuperar";
import { MarcoAuth } from "@/components/auth/marco-auth";
import { TituloPagina } from "@/components/ui";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function PaginaRecuperar() {
  return (
    <MarcoAuth>
      <TituloPagina bajada="Te enviamos un enlace para crear una contraseña nueva.">Recuperá tu contraseña</TituloPagina>
      <FormRecuperar />
    </MarcoAuth>
  );
}
