"use client";

import { useState } from "react";
import { z } from "zod";
import { Aviso } from "@/components/ui";
import { supabaseNavegador } from "@/lib/supabase/cliente";

export function FormRecuperar() {
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<"inicial" | "enviando" | "enviado">("inicial");
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const r = z.email().safeParse(email.trim().toLowerCase());
    if (!r.success) return setError("Ingresá un email válido");
    setEstado("enviando");
    const { error } = await supabaseNavegador().auth.resetPasswordForEmail(r.data, {
      redirectTo: `${window.location.origin}/auth/callback?next=/restablecer`,
    });
    if (error?.status === 429) {
      setEstado("inicial");
      return setError("Pediste demasiados enlaces. Esperá unos minutos.");
    }
    // Mismo mensaje exista o no la cuenta, para no revelar qué emails están registrados.
    setEstado("enviado");
  }

  if (estado === "enviado") {
    return <Aviso tipo="exito">Si hay una cuenta con ese email, te llega un enlace para crear una contraseña nueva.</Aviso>;
  }
  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="etiqueta">Email</label>
        <input id="email" type="email" autoComplete="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <button type="submit" className="btn btn-primario w-full" disabled={estado === "enviando"}>
        {estado === "enviando" ? "Enviando…" : "Enviar enlace"}
      </button>
    </form>
  );
}
