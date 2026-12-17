"use client";

import { borrarMensaje, marcarMensaje } from "@/app/acciones/admin";
import { Aviso } from "@/components/ui";
import { enlaceWhatsApp, formatoFechaHora } from "@/lib/formato";
import { useAccion } from "./usar-accion";

export interface Mensaje {
  id: string;
  nombre: string;
  contacto: string;
  mensaje: string;
  leido: boolean;
  creado_en: string;
}

function enlaceContacto(contacto: string): string | null {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacto)) return `mailto:${contacto}`;
  return enlaceWhatsApp(contacto);
}

export function AdminMensajes({ mensajes }: { mensajes: Mensaje[] }) {
  const { pendiente, mensaje, correr } = useAccion();
  if (!mensajes.length) return <p className="text-slate-600">No hay mensajes.</p>;
  return (
    <div className="space-y-3">
      {mensaje?.tipo === "error" && <Aviso tipo="error">{mensaje.texto}</Aviso>}
      {mensajes.map((m) => {
        const enlace = enlaceContacto(m.contacto);
        return (
          <article key={m.id} className={`tarjeta p-4 ${m.leido ? "opacity-70" : "border-l-4 border-l-rojo"}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <strong>{m.nombre}</strong>
              {enlace ? (
                <a href={enlace} target="_blank" rel="noopener noreferrer" className="underline">
                  {m.contacto}
                </a>
              ) : (
                <span>{m.contacto}</span>
              )}
              <span className="mr-auto text-xs text-slate-500">{formatoFechaHora(m.creado_en)}</span>
              <button type="button" className="btn btn-secundario btn-chico" disabled={pendiente} onClick={() => correr(() => marcarMensaje(m.id, !m.leido))}>
                {m.leido ? "Marcar como no leído" : "Marcar como leído"}
              </button>
              <button
                type="button"
                className="btn btn-peligro btn-chico"
                disabled={pendiente}
                onClick={() => {
                  if (window.confirm("¿Borrar el mensaje?")) correr(() => borrarMensaje(m.id));
                }}
              >
                Borrar
              </button>
            </div>
            <p className="whitespace-pre-line text-sm">{m.mensaje}</p>
          </article>
        );
      })}
    </div>
  );
}
