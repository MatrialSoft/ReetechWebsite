import type { Metadata } from "next";
import Image from "next/image";
import { Logo } from "@/components/marca/logo";
import { Contenedor, TituloPagina } from "@/components/ui";
import { imagenesQuienesSomos, obtenerContenido, plazoEntregaSemanas } from "@/lib/contenido";
import { urlPublica } from "@/lib/env";

export const metadata: Metadata = { title: "Quiénes somos", description: "Reetech fabrica camisetas y shorts de fútbol por encargo en Rosario, Santa Fe." };

// Texto base tomado del manual de marca; se reemplaza desde el panel (Textos → Quiénes somos).
const TEXTO_BASE = `Reetech fabrica indumentaria deportiva por encargo. El producto central son camisetas y shorts de fútbol, y el mismo sistema se aplica a prendas de otros deportes.

No prometemos gloria deportiva: prometemos una prenda bien hecha. Que aguante la temporada, que llegue en fecha y que el diseño salga como lo pediste.`;

export default async function QuienesSomos() {
  const contenido = await obtenerContenido();
  const imagenes = imagenesQuienesSomos(contenido);
  const texto = contenido.quienes_somos_texto.trim() || TEXTO_BASE;
  return (
    <Contenedor>
      <TituloPagina rotulo="Quiénes somos">Indumentaria deportiva por encargo</TituloPagina>
      <div className="grid gap-12 md:grid-cols-2">
        <div className="space-y-5 text-lg text-slate-700">
          {texto.split(/\n{2,}/).map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
        {imagenes.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {imagenes.map((url, i) => (
              <div key={url} className={`relative overflow-hidden bg-slate-200 ${i === 0 ? "col-span-2 aspect-video" : "aspect-square"}`}>
                <Image src={urlPublica("publico", url)} alt="Reetech" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col justify-between gap-10 bg-negro p-8 text-white md:p-10">
            <Logo version="negativo" variante="vertical" className="w-36" />
            <dl className="border-t border-white/15 text-sm">
              {[
                { d: "Producto", v: "Camisetas y shorts de fútbol" },
                { d: "Fabricación", v: "A pedido, para cada equipo" },
                { d: "Entrega", v: `${plazoEntregaSemanas(contenido)} semanas desde el pago` },
                { d: "Origen", v: "Rosario, Santa Fe" },
              ].map((x) => (
                <div key={x.d} className="flex justify-between gap-4 border-b border-white/15 py-3">
                  <dt className="text-white/55">{x.d}</dt>
                  <dd className="text-right font-semibold">{x.v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </Contenedor>
  );
}
