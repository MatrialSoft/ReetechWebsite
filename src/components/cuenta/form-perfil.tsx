"use client";

import { useActionState } from "react";
import { actualizarPerfil } from "@/app/acciones/cuenta";
import { Aviso } from "@/components/ui";

export function FormPerfil({ nombre, apellido, email }: { nombre: string; apellido: string; email: string }) {
  const [estado, accion, guardando] = useActionState(actualizarPerfil, { ok: false });
  return (
    <form action={accion} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="nombre" className="etiqueta">Nombre</label>
          <input id="nombre" name="nombre" className="campo" defaultValue={nombre} maxLength={80} required />
        </div>
        <div>
          <label htmlFor="apellido" className="etiqueta">Apellido</label>
          <input id="apellido" name="apellido" className="campo" defaultValue={apellido} maxLength={80} required />
        </div>
      </div>
      <p className="text-sm text-slate-600">Email: {email}</p>
      {estado.error && <Aviso tipo="error">{estado.error}</Aviso>}
      {estado.ok && <Aviso tipo="exito">Guardado.</Aviso>}
      <button type="submit" className="btn btn-secundario btn-chico" disabled={guardando}>
        {guardando ? "Guardando…" : "Guardar cambios"}
      </button>
    </form>
  );
}
