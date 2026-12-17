"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Aviso } from "@/components/ui";
import { supabaseNavegador } from "@/lib/supabase/cliente";
import { esquemaIngreso, primerError } from "@/lib/validacion/auth";
import { BotonGoogle } from "./boton-google";

const AVISOS: Record<string, { tipo: "info" | "error" | "alerta"; texto: string }> = {
  enlace_vencido: { tipo: "error", texto: "El enlace venció o ya se usó. Ingresá o pedí uno nuevo." },
  cancelado: { tipo: "info", texto: "Cancelaste el ingreso con Google. Tu diseño sigue guardado en este navegador." },
  verifica: { tipo: "info", texto: "Te enviamos un email para verificar tu cuenta. Tocá el enlace y después ingresá." },
  contrasena_actualizada: { tipo: "info", texto: "Actualizamos tu contraseña. Ya podés ingresar." },
};

export function FormIngreso({ next, aviso }: { next: string; aviso: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sinVerificar, setSinVerificar] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const avisoInicial = aviso ? AVISOS[aviso] : null;

  async function ingresar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMensaje(null);
    setSinVerificar(false);
    const datos = esquemaIngreso.safeParse({ email, contrasena });
    if (!datos.success) return setError(primerError(datos.error));
    setCargando(true);
    const { error } = await supabaseNavegador().auth.signInWithPassword({ email: datos.data.email, password: datos.data.contrasena });
    setCargando(false);
    if (!error) {
      router.replace(next);
      router.refresh();
      return;
    }
    if (error.status === 429 || error.code === "over_request_rate_limit") {
      setError("Hiciste demasiados intentos. Esperá unos minutos antes de volver a probar.");
    } else if (error.code === "email_not_confirmed") {
      setSinVerificar(true);
      setError("Todavía no verificaste tu email.");
    } else {
      // No decimos cuál de los dos datos falló.
      setError("El email o la contraseña no son correctos.");
    }
  }

  async function reenviar() {
    const { error } = await supabaseNavegador().auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    setMensaje(error ? "No pudimos reenviar el email. Esperá un momento y probá de nuevo." : "Te enviamos un nuevo enlace de verificación.");
  }

  return (
    <div className="space-y-5">
      {avisoInicial && <Aviso tipo={avisoInicial.tipo}>{avisoInicial.texto}</Aviso>}
      <BotonGoogle next={next} />
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span className="h-px flex-1 bg-slate-200" /> o con tu email <span className="h-px flex-1 bg-slate-200" />
      </div>
      <form onSubmit={ingresar} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="etiqueta">Email</label>
          <input id="email" type="email" autoComplete="email" className="campo" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="contrasena" className="etiqueta">Contraseña</label>
          <input id="contrasena" type="password" autoComplete="current-password" className="campo" value={contrasena} onChange={(e) => setContrasena(e.target.value)} required />
        </div>
        {error && (
          <Aviso tipo="error">
            {error}{" "}
            {sinVerificar && (
              <button type="button" onClick={reenviar} className="font-semibold underline">
                Reenviar el email de verificación
              </button>
            )}
          </Aviso>
        )}
        {mensaje && <Aviso>{mensaje}</Aviso>}
        <button type="submit" className="btn btn-primario w-full" disabled={cargando}>
          {cargando ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
      <div className="flex flex-col gap-2 text-sm">
        <Link href={`/recuperar?next=${encodeURIComponent(next)}`} className="text-slate-700 underline">
          Olvidé mi contraseña
        </Link>
        <p>
          ¿No tenés cuenta?{" "}
          <Link href={`/registrarse?next=${encodeURIComponent(next)}`} className="font-semibold text-acento-oscuro underline">
            Creá una
          </Link>
        </p>
      </div>
    </div>
  );
}
