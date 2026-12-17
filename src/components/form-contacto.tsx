"use client";

import { useActionState } from "react";
import { enviarContacto, type EstadoContacto } from "@/app/acciones/contacto";
import { Aviso } from "./ui";

export function FormContacto() {
  const [estado, accion, enviando] = useActionState<EstadoContacto, FormData>(enviarContacto, { ok: false });
  if (estado.ok) return <Aviso tipo="exito">¡Gracias! Recibimos tu mensaje y te respondemos a la brevedad.</Aviso>;
  return (
    <form action={accion} className="space-y-4">
      <div>
        <label htmlFor="nombre" className="etiqueta">Nombre</label>
        <input id="nombre" name="nombre" className="campo" required maxLength={80} autoComplete="name" defaultValue={estado.campos?.nombre} />
      </div>
      <div>
        <label htmlFor="contacto" className="etiqueta">Email o WhatsApp</label>
        <input id="contacto" name="contacto" className="campo" required maxLength={120} defaultValue={estado.campos?.contacto} />
      </div>
      <div>
        <label htmlFor="mensaje" className="etiqueta">Mensaje</label>
        <textarea id="mensaje" name="mensaje" className="campo min-h-32" required maxLength={3000} defaultValue={estado.campos?.mensaje} />
      </div>
      <div className="hidden" aria-hidden>
        <label htmlFor="sitio">No completar</label>
        <input id="sitio" name="sitio" tabIndex={-1} autoComplete="off" />
      </div>
      {estado.error && <Aviso tipo="error">{estado.error}</Aviso>}
      <button type="submit" className="btn btn-primario w-full sm:w-auto" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar mensaje"}
      </button>
    </form>
  );
}
