import type { ReactNode } from "react";
import { Logo } from "@/components/marca/logo";

/** Pantallas de cuenta: panel de marca en negro a la izquierda y el formulario sobre blanco. */
export function MarcoAuth({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-4.5rem)] md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-negro p-12 text-white md:flex md:flex-col md:justify-between">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px]" aria-hidden />
        <Logo version="negativo" variante="vertical" className="relative w-40" />
        <div className="relative">
          <p className="titulo max-w-sm text-3xl">Tu diseño, tu lista y tu pedido en un solo lugar.</p>
          <dl className="mt-8 max-w-sm border-t border-white/15 text-sm">
            {[
              { d: "Diseño", v: "Se guarda en tu cuenta" },
              { d: "Pedido mínimo", v: "5 conjuntos" },
              { d: "Pago", v: "Mercado Pago, después de la aprobación" },
            ].map((x) => (
              <div key={x.d} className="flex justify-between gap-4 border-b border-white/15 py-3">
                <dt className="text-white/55">{x.d}</dt>
                <dd className="text-right font-semibold">{x.v}</dd>
              </div>
            ))}
          </dl>
          <p className="rotulo mt-8 whitespace-nowrap text-white/45">Rendimiento a medida</p>
        </div>
      </aside>
      <div className="flex items-start justify-center px-4 py-12 md:items-center md:py-16">
        <div className="aparecer w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
