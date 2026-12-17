import Link from "next/link";
import { Logo } from "@/components/marca/logo";
import { obtenerContenido, plazoEntregaSemanas } from "@/lib/contenido";
import { enlaceInstagram, enlaceWhatsApp } from "@/lib/formato";

export async function Pie() {
  const contenido = await obtenerContenido();
  const whatsapp = enlaceWhatsApp(contenido.whatsapp);
  const semanas = plazoEntregaSemanas(contenido);
  return (
    <footer className="bg-negro text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-14 pb-10 md:grid-cols-[1.2fr_1fr_1fr_1fr]">
        <div>
          <Logo version="negativo" variante="vertical" className="w-32" />
          {/* El slogan va completo y en una sola línea. */}
          <p className="rotulo mt-5 whitespace-nowrap text-white/60">Rendimiento a medida</p>
        </div>
        <nav aria-label="Pie" className="flex flex-col gap-2 text-sm">
          <p className="rotulo mb-1 text-white/45">Sitio</p>
          <Link href="/disenar" className="text-white/80 hover:text-white">Diseñá tu conjunto</Link>
          <Link href="/galeria" className="text-white/80 hover:text-white">Galería</Link>
          <Link href="/quienes-somos" className="text-white/80 hover:text-white">Quiénes somos</Link>
          <Link href="/contacto" className="text-white/80 hover:text-white">Contacto</Link>
        </nav>
        <div className="flex flex-col gap-2 text-sm">
          <p className="rotulo mb-1 text-white/45">Contacto</p>
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="text-white/80 hover:text-white">
              WhatsApp
            </a>
          )}
          {contenido.instagram && (
            <a href={enlaceInstagram(contenido.instagram)} target="_blank" rel="noopener noreferrer" className="text-white/80 hover:text-white">
              Instagram @{contenido.instagram.replace(/^@/, "")}
            </a>
          )}
          <Link href="/contacto" className="text-white/80 hover:text-white">Escribinos</Link>
        </div>
        <dl className="flex flex-col gap-3 text-sm">
          {[
            { d: "Pedido mínimo", v: "5 conjuntos" },
            { d: "Entrega", v: `${semanas} semanas desde el pago` },
            { d: "Pago", v: "Mercado Pago" },
          ].map((x) => (
            <div key={x.d}>
              <dt className="rotulo text-white/45">{x.d}</dt>
              <dd className="text-white/80">{x.v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-5 text-xs text-white/45">
          <p>© {new Date().getFullYear()} Reetech · Rosario, Santa Fe</p>
          <p>Indumentaria deportiva por encargo</p>
        </div>
      </div>
    </footer>
  );
}
