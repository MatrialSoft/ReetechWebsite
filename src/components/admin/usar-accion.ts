"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Resultado } from "@/app/acciones/admin";

/** Ejecuta una acción del panel, muestra el resultado y refresca los datos de la página. */
export function useAccion() {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);
  const correr = (accion: () => Promise<Resultado>, exito = "Guardado.") =>
    iniciar(async () => {
      const r = await accion();
      setMensaje(r.ok ? { tipo: "exito", texto: exito } : { tipo: "error", texto: r.error });
      if (r.ok) router.refresh();
    });
  return { pendiente, mensaje, setMensaje, correr };
}
