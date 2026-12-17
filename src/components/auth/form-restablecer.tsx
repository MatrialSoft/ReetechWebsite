"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Aviso } from "@/components/ui";
import { supabaseNavegador } from "@/lib/supabase/cliente";
import { MIN_CONTRASENA } from "@/lib/validacion/auth";

export function FormRestablecer() {
  const router = useRouter();
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (contrasena.length < MIN_CONTRASENA) return setError(`La contraseña debe tener al menos ${MIN_CONTRASENA} caracteres`);
    setCargando(true);
    const { error } = await supabaseNavegador().auth.updateUser({ password: contrasena });
    setCargando(false);
    if (error) return setError(error.code === "same_password" ? "La contraseña nueva tiene que ser distinta de la anterior." : "No pudimos actualizar la contraseña.");
    router.replace("/cuenta");
    router.refresh();
  }

  return (
    <form onSubmit={guardar} className="space-y-4" noValidate>
      <div>
        <label htmlFor="contrasena" className="etiqueta">Contraseña nueva</label>
        <input id="contrasena" type="password" autoComplete="new-password" className="campo" value={contrasena} onChange={(e) => setContrasena(e.target.value)} />
        <p className="mt-1 text-xs text-slate-500">Mínimo {MIN_CONTRASENA} caracteres.</p>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <button type="submit" className="btn btn-primario w-full" disabled={cargando}>
        {cargando ? "Guardando…" : "Guardar contraseña"}
      </button>
    </form>
  );
}
