import Link from "next/link";
import { Logo } from "@/components/marca/logo";
import { obtenerPerfil } from "@/lib/sesion";

const ENLACES = [
  { href: "/galeria", texto: "Galería" },
  { href: "/quienes-somos", texto: "Quiénes somos" },
  { href: "/contacto", texto: "Contacto" },
];

export async function Encabezado() {
  const perfil = await obtenerPerfil();
  const cuenta = perfil
    ? [
        ...(perfil.rol === "administrador" ? [{ href: "/admin", texto: "Panel" }] : []),
        { href: "/cuenta", texto: "Mi cuenta" },
      ]
    : [{ href: "/ingresar", texto: "Ingresar" }];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-negro text-white">
      <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-6 px-4">
        {/* Lockup horizontal, versión negativa (sobre oscuro el vino pasa a blanco hueso).
            Alto 40 px → símbolo de 80 px de ancho, el mínimo de pantalla del manual. */}
        <Link href="/" aria-label="Reetech, inicio" className="shrink-0">
          <Logo version="negativo" className="h-10 w-auto" />
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-7 text-[0.9375rem] md:flex">
          {ENLACES.map((e) => (
            <Link key={e.href} href={e.href} className="text-white/75 transition-colors hover:text-white">
              {e.texto}
            </Link>
          ))}
          <span className="h-5 w-px bg-white/15" aria-hidden />
          {cuenta.map((e) => (
            <Link key={e.href} href={e.href} className="text-white/75 transition-colors hover:text-white">
              {e.texto}
            </Link>
          ))}
          <Link href="/disenar" className="btn btn-primario btn-chico px-4 py-2">
            Diseñá tu conjunto
          </Link>
        </nav>
        <details className="group relative md:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-[3px] px-3 py-2 text-sm font-semibold ring-1 ring-white/25" aria-label="Menú">
            <span className="flex w-4 flex-col gap-[3px]" aria-hidden>
              <span className="h-px w-full bg-white" />
              <span className="h-px w-full bg-white" />
              <span className="h-px w-full bg-white" />
            </span>
            Menú
          </summary>
          <nav aria-label="Principal (móvil)" className="absolute right-0 mt-3 flex w-64 flex-col border border-slate-200 bg-white p-2 text-negro shadow-2xl">
            <Link href="/disenar" className="btn btn-primario mb-2">
              Diseñá tu conjunto
            </Link>
            {[...ENLACES, ...cuenta].map((e) => (
              <Link key={e.href} href={e.href} className="px-3 py-2.5 hover:bg-slate-100">
                {e.texto}
              </Link>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}
