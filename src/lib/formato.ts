const ZONA = "America/Argentina/Buenos_Aires";

const pesos = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 2, minimumFractionDigits: 0 });
export const formatoPesos = (monto: number | string) => pesos.format(Number(monto));

export const formatoFecha = (fecha: string | Date) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(fecha));

export const formatoFechaHora = (fecha: string | Date) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(
    new Date(fecha),
  );

/** Enlace de WhatsApp a partir del número cargado en el panel (acepta espacios, guiones y +). */
export function enlaceWhatsApp(numero: string, texto?: string): string | null {
  const limpio = numero.replace(/\D/g, "");
  if (limpio.length < 8) return null;
  return `https://wa.me/${limpio}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

export const enlaceInstagram = (usuario: string) => `https://instagram.com/${usuario.replace(/^@/, "")}`;
