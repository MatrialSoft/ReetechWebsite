import type { Metadata } from "next";
import { FormContacto } from "@/components/form-contacto";
import { IconoInstagram, IconoWhatsApp } from "@/components/iconos";
import { Contenedor, TituloPagina } from "@/components/ui";
import { obtenerContenido, plazoEntregaSemanas } from "@/lib/contenido";
import { enlaceInstagram, enlaceWhatsApp } from "@/lib/formato";

export const metadata: Metadata = { title: "Contacto", description: "Escribinos por el formulario, WhatsApp o Instagram." };

export default async function Contacto() {
  const contenido = await obtenerContenido();
  const whatsapp = enlaceWhatsApp(contenido.whatsapp, "Hola Reetech, quiero hacer una consulta.");
  return (
    <Contenedor>
      <TituloPagina rotulo="Contacto" bajada={contenido.contacto_texto || "Contanos qué necesita tu equipo. Respondemos por el medio que nos dejes."}>
        Escribinos
      </TituloPagina>
      <div className="grid gap-10 md:grid-cols-[1fr_300px]">
        <div className="tarjeta p-6 md:p-8">
          <FormContacto />
        </div>
        <div className="space-y-3">
          <dl className="mb-6 border-t border-slate-200 text-sm">
            <div className="flex justify-between border-b border-slate-200 py-3">
              <dt className="text-slate-600">Pedido mínimo</dt>
              <dd className="font-semibold">5 conjuntos</dd>
            </div>
            <div className="flex justify-between border-b border-slate-200 py-3">
              <dt className="text-slate-600">Entrega</dt>
              <dd className="font-semibold">{plazoEntregaSemanas(contenido)} semanas desde el pago</dd>
            </div>
            <div className="flex justify-between border-b border-slate-200 py-3">
              <dt className="text-slate-600">Desde</dt>
              <dd className="font-semibold">Rosario, Santa Fe</dd>
            </div>
          </dl>
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-oscuro w-full">
              <IconoWhatsApp /> Escribinos por WhatsApp
            </a>
          )}
          {contenido.instagram && (
            <a href={enlaceInstagram(contenido.instagram)} target="_blank" rel="noopener noreferrer" className="btn btn-secundario w-full">
              <IconoInstagram /> Instagram @{contenido.instagram.replace(/^@/, "")}
            </a>
          )}
        </div>
      </div>
    </Contenedor>
  );
}
