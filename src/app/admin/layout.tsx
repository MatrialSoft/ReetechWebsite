import type { Metadata } from "next";
import Link from "next/link";
import { requerirAdmin } from "@/lib/sesion";

export const metadata: Metadata = { title: { default: "Panel", template: "%s · Panel Reetech" }, robots: { index: false, follow: false } };

const SECCIONES = [
  { href: "/admin/pedidos", texto: "Pedidos" },
  { href: "/admin/clientes", texto: "Clientes" },
  { href: "/admin/galeria", texto: "Galería" },
  { href: "/admin/precios", texto: "Telas y precios" },
  { href: "/admin/catalogo", texto: "Diseñador" },
  { href: "/admin/textos", texto: "Textos" },
  { href: "/admin/mensajes", texto: "Mensajes" },
];

export default async function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  await requerirAdmin();
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <nav aria-label="Panel" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200 pb-2 text-sm">
        {SECCIONES.map((s) => (
          <Link key={s.href} href={s.href} className="rounded-md px-3 py-1.5 font-semibold whitespace-nowrap hover:bg-slate-100">
            {s.texto}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
