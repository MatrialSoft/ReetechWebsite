import type { Metadata } from "next";
import { GrillaGaleria } from "@/components/grilla-galeria";
import { Contenedor, TituloPagina } from "@/components/ui";
import { supabaseConfigurado, urlPublica } from "@/lib/env";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Categoria, GaleriaImagen } from "@/lib/tipos";

export const metadata: Metadata = { title: "Galería", description: "Diseños y conjuntos hechos por Reetech para equipos, clubes y escuelitas." };

export default async function Galeria({ searchParams }: PageProps<"/galeria">) {
  const sp = await searchParams;
  let categorias: Categoria[] = [];
  let imagenes: GaleriaImagen[] = [];
  if (supabaseConfigurado()) {
    const db = await supabaseServidor();
    const [c, i] = await Promise.all([
      db.from("categorias").select("*").order("orden"),
      db.from("galeria_imagenes").select("*").eq("visible", true).order("orden"),
    ]);
    categorias = (c.data ?? []) as Categoria[];
    imagenes = ((i.data ?? []) as GaleriaImagen[]).map((img) => ({ ...img, url: urlPublica("publico", img.url) }));
  }
  const conImagenes = categorias.filter((c) => imagenes.some((i) => i.categoria_id === c.id));
  return (
    <Contenedor>
      <TituloPagina rotulo="Galería" bajada="Conjuntos que fabricamos para equipos, clubes y escuelitas.">Nuestros trabajos</TituloPagina>
      <GrillaGaleria categorias={conImagenes} imagenes={imagenes} inicial={typeof sp.categoria === "string" ? sp.categoria : null} />
    </Contenedor>
  );
}
