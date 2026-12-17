"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { avisarMensajeContacto } from "@/lib/email/avisos";
import { supabaseAdmin } from "@/lib/supabase/admin";

export interface EstadoContacto {
  ok: boolean;
  error?: string;
  campos?: { nombre: string; contacto: string; mensaje: string };
}

const esquema = z.object({
  nombre: z.string().trim().min(2, "Ingresá tu nombre").max(80),
  contacto: z
    .string()
    .trim()
    .min(6, "Ingresá un email o un WhatsApp")
    .max(120)
    .refine((v) => z.email().safeParse(v).success || /^[+\d][\d\s()-]{5,}$/.test(v), "Ingresá un email o un número de WhatsApp válido"),
  mensaje: z.string().trim().min(5, "Escribí tu mensaje").max(3000),
  // Campo trampa para bots: tiene que llegar vacío.
  sitio: z.string().max(0).optional(),
});

const MAX_POR_HORA = 3;

export async function enviarContacto(_: EstadoContacto, form: FormData): Promise<EstadoContacto> {
  const campos = {
    nombre: String(form.get("nombre") ?? ""),
    contacto: String(form.get("contacto") ?? ""),
    mensaje: String(form.get("mensaje") ?? ""),
  };
  const datos = esquema.safeParse({ ...campos, sitio: String(form.get("sitio") ?? "") });
  if (!datos.success) return { ok: false, error: datos.error.issues[0]?.message, campos };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "desconocida";
  const ipHash = createHash("sha256").update(`${process.env.IP_HASH_SALT ?? ""}:${ip}`).digest("hex");

  const db = supabaseAdmin();
  const hace1h = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db.from("mensajes_contacto").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("creado_en", hace1h);
  if ((count ?? 0) >= MAX_POR_HORA) {
    return { ok: false, error: "Enviaste varios mensajes seguidos. Esperá un rato o escribinos por WhatsApp.", campos };
  }

  const { nombre, contacto, mensaje } = datos.data;
  const { error } = await db.from("mensajes_contacto").insert({ nombre, contacto, mensaje, ip_hash: ipHash });
  if (error) return { ok: false, error: "No pudimos enviar el mensaje. Probá de nuevo.", campos };
  await avisarMensajeContacto({ nombre, contacto, mensaje });
  return { ok: true };
}
