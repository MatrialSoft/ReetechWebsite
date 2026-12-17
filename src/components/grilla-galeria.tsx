"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { Categoria, GaleriaImagen } from "@/lib/tipos";

export function GrillaGaleria({ categorias, imagenes, inicial }: { categorias: Categoria[]; imagenes: GaleriaImagen[]; inicial: string | null }) {
  const [filtro, setFiltro] = useState<string | null>(categorias.some((c) => c.slug === inicial) ? inicial : null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const categoriaId = categorias.find((c) => c.slug === filtro)?.id;
  const visibles = categoriaId ? imagenes.filter((i) => i.categoria_id === categoriaId) : imagenes;

  const elegir = (slug: string | null) => {
    setFiltro(slug);
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set("categoria", slug);
    else url.searchParams.delete("categoria");
    window.history.replaceState(null, "", url);
  };

  const mover = useCallback((d: number) => setAbierta((i) => (i === null ? null : (i + d + visibles.length) % visibles.length)), [visibles.length]);

  useEffect(() => {
    if (abierta === null) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierta(null);
      if (e.key === "ArrowRight") mover(1);
      if (e.key === "ArrowLeft") mover(-1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierta, mover]);

  if (!imagenes.length) return <p className="text-slate-500">Pronto vas a ver acá nuestros trabajos.</p>;

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2" role="toolbar" aria-label="Filtrar por categoría">
        <button type="button" aria-pressed={!filtro} onClick={() => elegir(null)} className={`btn btn-chico ${!filtro ? "btn-oscuro" : "btn-secundario"}`}>
          Todas
        </button>
        {categorias.map((c) => (
          <button key={c.id} type="button" aria-pressed={filtro === c.slug} onClick={() => elegir(c.slug)} className={`btn btn-chico ${filtro === c.slug ? "btn-oscuro" : "btn-secundario"}`}>
            {c.nombre}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {visibles.map((img, i) => (
          <li key={img.id}>
            <button type="button" onClick={() => setAbierta(i)} className="group relative block aspect-square w-full overflow-hidden bg-slate-200">
              <Image src={img.url} alt={img.texto_alt || "Trabajo de Reetech"} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover transition duration-500 group-hover:scale-[1.03]" />
            </button>
          </li>
        ))}
      </ul>
      {abierta !== null && visibles[abierta] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-negro/95 p-4" role="dialog" aria-modal="true" aria-label="Imagen ampliada" onClick={() => setAbierta(null)}>
          <div className="relative h-full max-h-[85vh] w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <Image src={visibles[abierta].url} alt={visibles[abierta].texto_alt || "Trabajo de Reetech"} fill sizes="100vw" className="object-contain" priority />
          </div>
          <button type="button" className="absolute right-4 top-4 text-3xl text-white" onClick={() => setAbierta(null)} aria-label="Cerrar">
            ×
          </button>
          {visibles.length > 1 && (
            <>
              <button type="button" className="absolute left-2 top-1/2 -translate-y-1/2 p-3 text-4xl text-white" onClick={(e) => (e.stopPropagation(), mover(-1))} aria-label="Anterior">
                ‹
              </button>
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-3 text-4xl text-white" onClick={(e) => (e.stopPropagation(), mover(1))} aria-label="Siguiente">
                ›
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
