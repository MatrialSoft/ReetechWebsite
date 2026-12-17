import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Encabezado } from "@/components/encabezado";
import { Pie } from "@/components/pie";
import { SITE_URL } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Reetech · Rendimiento a medida", template: "%s · Reetech" },
  description: "Camisetas y shorts de fútbol fabricados a pedido para cada equipo. Diseñalos en 3D, cargá la lista de jugadores y pagá con Mercado Pago.",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Reetech",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3 focus:font-semibold">
          Ir al contenido
        </a>
        <Encabezado />
        <main id="contenido" className="flex-1">
          {children}
        </main>
        <Pie />
      </body>
    </html>
  );
}
