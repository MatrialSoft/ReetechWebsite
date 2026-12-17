"use client";

import Link from "next/link";
import { useState } from "react";
import { Aviso } from "@/components/ui";
import { supabaseNavegador } from "@/lib/supabase/cliente";
import { MIN_CONTRASENA, esquemaRegistro, primerError } from "@/lib/validacion/auth";
import { BotonGoogle } from "./boton-google";

export function FormRegistro({ next }: { next: string }) {
  const [datos, setDatos] = useState({ nombre: "", apellido: "", email: "", contrasena: "", nombre_equipo: "" });
  const [error, setError] = useState<string | null>(null);
  const [yaRegistrado, setYaRegistrado] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const cambiar = (campo: keyof typeof datos) => (e: React.ChangeEvent<HTMLInputElement>) => setDatos({ ...datos, [campo]: e.target.value });
  const contrasenaDebil = datos.contrasena.length > 0 && datos.contrasena.length < MIN_CONTRASENA;

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setYaRegistrado(false);
    const r = esquemaRegistro.safeParse(datos);
    if (!r.success) return setError(primerError(r.error));
    setCargando(true);
    const { data, error } = await supabaseNavegador().auth.signUp({
      email: r.data.email,
      password: r.data.contrasena,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        data: { nombre: r.data.nombre, apellido: r.data.apellido, nombre_equipo: r.data.nombre_equipo ?? "" },
      },
    });
    setCargando(false);
    if (error) {
      if (error.code === "user_already_exists") return setYaRegistrado(true);
      if (error.code === "weak_password") return setError("La contraseña es muy débil. Probá con una más larga.");
      if (error.status === 429) return setError("Hiciste demasiados intentos. Esperá unos minutos.");
      return setError("No pudimos crear la cuenta. Probá de nuevo.");
    }
    // Con verificación de email activa, un email ya registrado vuelve sin identidades.
    if (data.user && (data.user.identities?.length ?? 0) === 0) return setYaRegistrado(true);
    setEnviado(true);
  }

  if (enviado) {
    return (
      <Aviso tipo="exito">
        <p className="font-semibold">¡Listo! Revisá tu email.</p>
        <p className="mt-1">
          Te enviamos un enlace a <strong>{datos.email}</strong> para verificar tu cuenta. Al tocarlo, vas a volver acá con la sesión iniciada.
        </p>
      </Aviso>
    );
  }

  return (
    <div className="space-y-5">
      <BotonGoogle next={next} />
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span className="h-px flex-1 bg-slate-200" /> o con tu email <span className="h-px flex-1 bg-slate-200" />
      </div>
      <form onSubmit={registrar} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nombre" className="etiqueta">Nombre</label>
            <input id="nombre" autoComplete="given-name" className="campo" value={datos.nombre} onChange={cambiar("nombre")} required />
          </div>
          <div>
            <label htmlFor="apellido" className="etiqueta">Apellido</label>
            <input id="apellido" autoComplete="family-name" className="campo" value={datos.apellido} onChange={cambiar("apellido")} required />
          </div>
        </div>
        <div>
          <label htmlFor="email" className="etiqueta">Email</label>
          <input id="email" type="email" autoComplete="email" className="campo" value={datos.email} onChange={cambiar("email")} required />
        </div>
        <div>
          <label htmlFor="contrasena" className="etiqueta">Contraseña</label>
          <input
            id="contrasena"
            type="password"
            autoComplete="new-password"
            className="campo"
            value={datos.contrasena}
            onChange={cambiar("contrasena")}
            aria-describedby="ayuda-contrasena"
            aria-invalid={contrasenaDebil}
            required
          />
          <p id="ayuda-contrasena" className={`mt-1 text-xs ${contrasenaDebil ? "text-red-700" : "text-slate-500"}`}>
            Mínimo {MIN_CONTRASENA} caracteres.
          </p>
        </div>
        <div>
          <label htmlFor="equipo" className="etiqueta">
            Nombre del equipo <span className="font-normal text-slate-500">(opcional)</span>
          </label>
          <input id="equipo" className="campo" value={datos.nombre_equipo} onChange={cambiar("nombre_equipo")} />
        </div>
        {error && <Aviso tipo="error">{error}</Aviso>}
        {yaRegistrado && (
          <Aviso tipo="alerta">
            Ya existe una cuenta con ese email.{" "}
            <Link href={`/ingresar?next=${encodeURIComponent(next)}`} className="font-semibold underline">Ingresá</Link> o{" "}
            <Link href="/recuperar" className="font-semibold underline">recuperá tu contraseña</Link>.
          </Aviso>
        )}
        <button type="submit" className="btn btn-primario w-full" disabled={cargando || contrasenaDebil}>
          {cargando ? "Creando cuenta…" : "Crear cuenta"}
        </button>
      </form>
      <p className="text-sm">
        ¿Ya tenés cuenta?{" "}
        <Link href={`/ingresar?next=${encodeURIComponent(next)}`} className="font-semibold text-acento-oscuro underline">
          Ingresá
        </Link>
      </p>
    </div>
  );
}
