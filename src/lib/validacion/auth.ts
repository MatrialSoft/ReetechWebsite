import { z } from "zod";

export const MIN_CONTRASENA = 8;

export const esquemaRegistro = z.object({
  nombre: z.string().trim().min(1, "Completá tu nombre").max(80),
  apellido: z.string().trim().min(1, "Completá tu apellido").max(80),
  email: z.email("Ingresá un email válido").trim().toLowerCase(),
  contrasena: z.string().min(MIN_CONTRASENA, `La contraseña debe tener al menos ${MIN_CONTRASENA} caracteres`).max(72),
  nombre_equipo: z.string().trim().max(80).optional(),
});

export const esquemaIngreso = z.object({
  email: z.email("Ingresá un email válido").trim().toLowerCase(),
  contrasena: z.string().min(1, "Ingresá tu contraseña"),
});

/** Solo rutas internas, para no redirigir a otros sitios. */
export function destinoSeguro(next: string | null | undefined, porDefecto = "/cuenta"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return porDefecto;
  return next;
}

export function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Revisá los datos";
}
