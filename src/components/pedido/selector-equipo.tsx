"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { crearEquipo } from "@/app/acciones/disenos";
import { Aviso } from "@/components/ui";

export function SelectorEquipo({ equipos }: { equipos: { id: string; nombre: string }[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      {equipos.length > 0 && (
        <ul className="space-y-2">
          {equipos.map((e) => (
            <li key={e.id}>
              <button type="button" className="btn btn-secundario w-full justify-start" onClick={() => router.push(`/pedido/nuevo?equipo=${e.id}`)}>
                {e.nombre}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="tarjeta space-y-2 p-4"
        onSubmit={async (ev) => {
          ev.preventDefault();
          const r = await crearEquipo(nombre);
          if (!r.ok) return setError(r.error);
          // Un equipo nuevo necesita su diseño antes de la lista.
          router.push(`/disenar?equipo=${r.equipoId}`);
        }}
      >
        <label htmlFor="equipo" className="etiqueta">Crear un equipo nuevo</label>
        <div className="flex gap-2">
          <input id="equipo" className="campo" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre del equipo" />
          <button type="submit" className="btn btn-primario" disabled={!nombre.trim()}>Crear</button>
        </div>
        {error && <Aviso tipo="error">{error}</Aviso>}
      </form>
    </div>
  );
}
