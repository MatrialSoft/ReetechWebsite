"use client";

import { useState } from "react";
import { guardarContenido } from "@/app/acciones/admin";
import { Aviso } from "@/components/ui";
import { nombreUnico, optimizarFoto, subirPublico } from "@/lib/admin/subir";
import { SUPABASE_URL } from "@/lib/env";
import { useAccion } from "./usar-accion";

const CAMPOS: { clave: string; etiqueta: string; ayuda?: string; largo?: boolean }[] = [
  { clave: "inicio_titulo", etiqueta: "Inicio: título" },
  { clave: "inicio_bajada", etiqueta: "Inicio: bajada", largo: true },
  { clave: "quienes_somos_texto", etiqueta: "Quiénes somos: texto", ayuda: "Separá los párrafos con una línea en blanco.", largo: true },
  { clave: "contacto_texto", etiqueta: "Contacto: texto", largo: true },
  { clave: "whatsapp", etiqueta: "Número de WhatsApp", ayuda: "Con código de país y sin el 15, por ejemplo 5493411234567. Vacío oculta los botones." },
  { clave: "instagram", etiqueta: "Usuario de Instagram" },
  { clave: "plazo_entrega_semanas", etiqueta: "Plazo de entrega (semanas desde el pago)" },
  { clave: "email_avisos", etiqueta: "Email que recibe los avisos", ayuda: "Pedidos nuevos, pagos y mensajes de contacto. Vacío usa el configurado en el servidor." },
];

export function AdminTextos({ contenido }: { contenido: Record<string, string> }) {
  const { pendiente, mensaje, setMensaje, correr } = useAccion();
  const [valores, setValores] = useState(contenido);
  const [subiendo, setSubiendo] = useState(false);
  let imagenes: string[] = [];
  try {
    imagenes = JSON.parse(valores.quienes_somos_imagenes || "[]");
  } catch {
    imagenes = [];
  }
  const setImagenes = (lista: string[]) => setValores((v) => ({ ...v, quienes_somos_imagenes: JSON.stringify(lista) }));

  return (
    <form
      className="tarjeta max-w-3xl space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        correr(() => guardarContenido(valores), "Textos guardados.");
      }}
    >
      {CAMPOS.map((c) => (
        <div key={c.clave}>
          <label htmlFor={c.clave} className="etiqueta">
            {c.etiqueta}
          </label>
          {c.largo ? (
            <textarea id={c.clave} className="campo min-h-28" value={valores[c.clave] ?? ""} onChange={(e) => setValores({ ...valores, [c.clave]: e.target.value })} />
          ) : (
            <input id={c.clave} className="campo" value={valores[c.clave] ?? ""} onChange={(e) => setValores({ ...valores, [c.clave]: e.target.value })} />
          )}
          {c.ayuda && <p className="mt-1 text-xs text-slate-500">{c.ayuda}</p>}
        </div>
      ))}

      <div>
        <p className="etiqueta">Quiénes somos: imágenes</p>
        <div className="mb-2 flex flex-wrap gap-2">
          {imagenes.map((src, i) => (
            <div key={src} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-24 w-24 rounded object-cover" />
              <button
                type="button"
                className="absolute top-1 right-1 rounded-full bg-white px-2 text-sm shadow"
                aria-label="Quitar imagen"
                onClick={() => setImagenes(imagenes.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="text-sm"
          disabled={subiendo}
          aria-label="Agregar imagen"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setSubiendo(true);
            try {
              const blob = await optimizarFoto(f, 1600);
              const r = await subirPublico(`sitio/${nombreUnico("webp")}`, blob, "image/webp");
              if ("error" in r) throw new Error(r.error);
              setImagenes([...imagenes, `${SUPABASE_URL}/storage/v1/object/public/publico/${r.ruta}`]);
            } catch (err) {
              setMensaje({ tipo: "error", texto: (err as Error).message });
            } finally {
              setSubiendo(false);
              e.target.value = "";
            }
          }}
        />
        <p className="mt-1 text-xs text-slate-500">Las imágenes quedan al guardar los textos.</p>
      </div>

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <button className="btn btn-primario" disabled={pendiente || subiendo}>
        Guardar textos
      </button>
    </form>
  );
}
