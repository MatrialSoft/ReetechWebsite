"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { compartirDiseno, crearEquipo, eliminarEquipo, renombrarEquipo } from "@/app/acciones/disenos";
import { Aviso } from "@/components/ui";
import type { TipoDiseno } from "@/lib/tipos";

export interface EquipoConDisenos {
  id: string;
  nombre: string;
  disenos: Partial<Record<TipoDiseno, { id: string; preview: string | null; actualizado: string }>>;
}

function Preview({ src, alt }: { src: string | null; alt: string }) {
  return (
    <div className="protegido relative aspect-[3/4] overflow-hidden rounded-[3px] bg-slate-100" onContextMenu={(e) => e.preventDefault()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={alt} className="h-full w-full object-contain" draggable={false} /> : <span className="flex h-full items-center justify-center text-xs text-slate-500">Sin diseño</span>}
      <div className="marca-agua" />
    </div>
  );
}

export function Equipos({ equipos }: { equipos: EquipoConDisenos[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [mensaje, setMensaje] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);

  async function compartir(id: string) {
    const r = await compartirDiseno(id);
    if (!r.ok) return setMensaje({ tipo: "error", texto: r.error });
    const url = `${window.location.origin}/d/${r.codigo}`;
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setMensaje({ tipo: "exito", texto: `Enlace copiado: ${url}` });
  }

  return (
    <div className="space-y-4">
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {equipos.map((e) => (
        <div key={e.id} className="tarjeta p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="titulo mr-auto text-lg">{e.nombre}</h3>
            <button
              type="button"
              className="btn btn-secundario btn-chico"
              onClick={async () => {
                const n = window.prompt("Nuevo nombre del equipo", e.nombre);
                if (!n) return;
                const r = await renombrarEquipo(e.id, n);
                if (!r.ok) setMensaje({ tipo: "error", texto: r.error });
                router.refresh();
              }}
            >
              Renombrar
            </button>
            <button
              type="button"
              className="btn btn-peligro btn-chico"
              onClick={async () => {
                if (!window.confirm(`¿Borrar el equipo ${e.nombre} y sus diseños?`)) return;
                const r = await eliminarEquipo(e.id);
                if (!r.ok) setMensaje({ tipo: "error", texto: r.error });
                router.refresh();
              }}
            >
              Borrar
            </button>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:max-w-md">
            {(["jugador", "arquero"] as TipoDiseno[]).map((t) => {
              const d = e.disenos[t];
              return (
                <div key={t} className="space-y-2 text-sm">
                  <p className="font-semibold">{t === "jugador" ? "Jugador" : "Arquero"}</p>
                  <Preview src={d?.preview ?? null} alt={`Diseño de ${t} de ${e.nombre}`} />
                  <div className="flex flex-wrap gap-1">
                    <Link href={`/disenar?equipo=${e.id}&tipo=${t}`} className="btn btn-secundario btn-chico">
                      {d ? "Editar" : "Diseñar"}
                    </Link>
                    {d && (
                      <button type="button" className="btn btn-secundario btn-chico" onClick={() => void compartir(d.id)}>
                        Compartir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <Link href={`/pedido/nuevo?equipo=${e.id}`} className="btn btn-primario btn-chico mt-4">
            Cargar lista y hacer pedido
          </Link>
        </div>
      ))}
      <form
        className="tarjeta flex gap-2 p-4"
        onSubmit={async (ev) => {
          ev.preventDefault();
          const r = await crearEquipo(nombre);
          if (!r.ok) return setMensaje({ tipo: "error", texto: r.error });
          setNombre("");
          router.refresh();
        }}
      >
        <label htmlFor="nuevo-equipo" className="sr-only">Nuevo equipo</label>
        <input id="nuevo-equipo" className="campo" placeholder="Nombre del nuevo equipo" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} />
        <button type="submit" className="btn btn-oscuro" disabled={!nombre.trim()}>
          Crear equipo
        </button>
      </form>
    </div>
  );
}
