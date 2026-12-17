import Image from "next/image";
import Link from "next/link";
import { IlustracionCamiseta } from "@/components/marca/ilustracion-camiseta";
import { obtenerContenido, plazoEntregaSemanas } from "@/lib/contenido";
import { supabaseConfigurado, urlPublica } from "@/lib/env";
import { supabaseServidor } from "@/lib/supabase/servidor";

const PASOS = [
  {
    titulo: "Diseñás",
    texto: "Elegís cuello, manga y plantilla. Cambiás colores y sumás escudo, sponsors, apellidos y números. Cada cambio se ve en 3D al instante.",
  },
  {
    titulo: "Cargás la lista",
    texto: "Pegás la lista desde Excel o Google Sheets: apellido, número y talles. El sistema marca lo que falta antes de enviar.",
  },
  {
    titulo: "Aprobamos y pagás",
    texto: "Revisamos el diseño. Cuando está aprobado tenés 3 días para pagar con Mercado Pago, y empieza la producción.",
  },
];

export default async function Inicio() {
  const contenido = await obtenerContenido();
  const semanas = plazoEntregaSemanas(contenido);
  let destacadas: { id: string; url: string; texto_alt: string }[] = [];
  if (supabaseConfigurado()) {
    const db = await supabaseServidor();
    const { data } = await db.from("galeria_imagenes").select("id, url, texto_alt").eq("visible", true).order("orden").limit(6);
    destacadas = data ?? [];
  }

  const ficha = [
    { dato: "Cuello", valor: "Redondo, en V o polo" },
    { dato: "Manga", valor: "Corta o larga" },
    { dato: "Dorsal", valor: "Apellido en mayúsculas y número debajo" },
    { dato: "Pedido mínimo", valor: "5 conjuntos (camiseta y short)" },
    { dato: "Entrega", valor: `${semanas} semanas desde el pago` },
  ];

  return (
    <>
      {/* Portada */}
      <section className="relative overflow-hidden bg-negro text-white">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:48px_48px]" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-[1.1fr_1fr] md:py-24">
          <div className="aparecer">
            <p className="rotulo whitespace-nowrap text-white/55">Rendimiento a medida</p>
            <h1 className="titulo mt-4 text-[2.5rem] leading-[1.05] md:text-6xl">{contenido.inicio_titulo}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/70">{contenido.inicio_bajada}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/disenar" className="btn btn-primario btn-grande">
                Diseñá tu conjunto
              </Link>
              <Link href="/galeria" className="btn btn-claro btn-grande">
                Ver trabajos
              </Link>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 border-t border-white/15 pt-5">
              {[
                { d: "Mínimo", v: "5 conjuntos" },
                { d: "Entrega", v: `${semanas} semanas` },
                { d: "Vista", v: "3D en vivo" },
              ].map((x) => (
                <div key={x.d}>
                  <dt className="rotulo text-white/45">{x.d}</dt>
                  <dd className="mt-1 font-semibold">{x.v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="aparecer-2 mx-auto w-full max-w-md">
            <IlustracionCamiseta className="w-full drop-shadow-[0_30px_60px_rgba(0,0,0,0.6)]" />
          </div>
        </div>
      </section>

      {/* Cómo funciona */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
          <div>
            <p className="rotulo">Cómo funciona</p>
            <h2 className="titulo mt-3 text-3xl md:text-4xl">Tres pasos, sin vueltas</h2>
            <p className="mt-4 text-slate-600">Todo se hace desde el sitio. Si algo del diseño no se puede producir, te avisamos antes de cobrar.</p>
          </div>
          <ol className="grid gap-px overflow-hidden border border-slate-200 bg-slate-200 sm:grid-cols-3">
            {PASOS.map((p, i) => (
              <li key={p.titulo} className="bg-white p-6">
                <span className="dorsal block text-5xl text-rojo numeros">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="titulo mt-4 text-lg">{p.titulo}</h3>
                <p className="mt-2 text-[0.9375rem] text-slate-600">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Ficha técnica */}
      <section className="bg-slate-100">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-[1fr_2fr]">
          <div>
            <p className="rotulo">Lo que definís</p>
            <h2 className="titulo mt-3 text-3xl md:text-4xl">Una prenda bien hecha, a la medida del equipo</h2>
          </div>
          <dl className="border-t border-slate-300">
            {ficha.map((f) => (
              <div key={f.dato} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-300 py-4">
                <dt className="text-slate-600">{f.dato}</dt>
                <dd className="font-semibold">{f.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Trabajos */}
      {destacadas.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="rotulo">Galería</p>
              <h2 className="titulo mt-3 text-3xl md:text-4xl">Equipos que ya juegan con Reetech</h2>
            </div>
            <Link href="/galeria" className="enlace">
              Ver toda la galería →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            {destacadas.map((img) => (
              <Link key={img.id} href="/galeria" className="group relative aspect-square overflow-hidden bg-slate-200">
                <Image
                  src={urlPublica("publico", img.url)}
                  alt={img.texto_alt}
                  fill
                  sizes="(max-width: 768px) 50vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Cierre */}
      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="flex flex-col items-start justify-between gap-6 border border-slate-200 p-8 md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="titulo text-2xl md:text-3xl">Empezá el diseño ahora</h2>
            <p className="mt-2 text-slate-600">No hace falta cuenta para diseñar. Te pedimos ingresar recién para guardar o hacer el pedido.</p>
          </div>
          <Link href="/disenar" className="btn btn-oscuro btn-grande">
            Abrir el diseñador
          </Link>
        </div>
      </section>
    </>
  );
}
