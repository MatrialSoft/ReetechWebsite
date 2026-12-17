"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  actualizarFoto,
  borrarCategoria,
  borrarFoto,
  guardarCategoria,
  intercambiarOrdenFotos,
  registrarFotos,
  type Resultado,
} from "@/app/acciones/admin";
import { Aviso } from "@/components/ui";
import { nombreUnico, optimizarFoto, subirPublico } from "@/lib/admin/subir";
import type { Categoria, GaleriaImagen } from "@/lib/tipos";

const FORMATOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_ORIGINAL = 15 * 1024 * 1024;

interface FotoPendiente {
  archivo: File;
  previa: string;
  categoria_id: string;
  texto_alt: string;
  error?: string;
}

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function AdminGaleria({ categorias, fotos }: { categorias: Categoria[]; fotos: (GaleriaImagen & { src: string })[] }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);
  const [nuevas, setNuevas] = useState<FotoPendiente[]>([]);
  const [filtro, setFiltro] = useState("");
  const [nuevaCategoria, setNuevaCategoria] = useState("");

  const correr = (accion: () => Promise<Resultado>, exito?: string) =>
    iniciar(async () => {
      const r = await accion();
      if (!r.ok) setMensaje({ tipo: "error", texto: r.error });
      else {
        if (exito) setMensaje({ tipo: "exito", texto: exito });
        router.refresh();
      }
    });

  function elegirArchivos(lista: FileList | null) {
    if (!lista) return;
    const agregadas: FotoPendiente[] = [...lista].map((archivo) => ({
      archivo,
      previa: URL.createObjectURL(archivo),
      categoria_id: filtro || "",
      texto_alt: "",
      error: !FORMATOS.includes(archivo.type)
        ? "Formato no válido (usá JPG, PNG o WebP)."
        : archivo.size > MAX_ORIGINAL
          ? "La imagen pesa más de 15 MB."
          : undefined,
    }));
    setNuevas((n) => [...n, ...agregadas]);
  }

  function publicar() {
    const validas = nuevas.filter((f) => !f.error);
    if (validas.some((f) => !f.categoria_id)) return setMensaje({ tipo: "error", texto: "Cada foto necesita una categoría." });
    iniciar(async () => {
      const subidas: { ruta: string; texto_alt: string; categoria_id: string }[] = [];
      for (const f of validas) {
        try {
          const blob = await optimizarFoto(f.archivo);
          if (blob.size > 5 * 1024 * 1024) throw new Error("Aun optimizada supera los 5 MB.");
          const r = await subirPublico(`galeria/${nombreUnico("webp")}`, blob, "image/webp");
          if ("error" in r) throw new Error(r.error);
          subidas.push({ ruta: r.ruta, texto_alt: f.texto_alt, categoria_id: f.categoria_id });
        } catch (e) {
          setMensaje({ tipo: "error", texto: `${f.archivo.name}: ${(e as Error).message}` });
          return;
        }
      }
      const r = await registrarFotos(subidas);
      if (!r.ok) return setMensaje({ tipo: "error", texto: r.error });
      nuevas.forEach((f) => URL.revokeObjectURL(f.previa));
      setNuevas([]);
      setMensaje({ tipo: "exito", texto: `${subidas.length} foto(s) publicadas.` });
      router.refresh();
    });
  }

  const visibles = filtro ? fotos.filter((f) => f.categoria_id === filtro) : fotos;

  return (
    <div className="space-y-6">
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      <section className="tarjeta p-4">
        <h2 className="titulo mb-3">Categorías</h2>
        <ul className="mb-3 flex flex-wrap gap-2">
          {categorias.map((c) => (
            <li key={c.id} className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pr-1 pl-3 text-sm">
              {c.nombre}
              <button
                type="button"
                className="rounded-full px-2 hover:bg-slate-200"
                title="Renombrar"
                onClick={() => {
                  const n = window.prompt("Nombre de la categoría", c.nombre);
                  if (n) correr(() => guardarCategoria({ id: c.id, nombre: n, slug: c.slug, orden: c.orden }));
                }}
              >
                ✎
              </button>
              <button
                type="button"
                className="rounded-full px-2 hover:bg-red-100"
                title="Borrar"
                onClick={() => {
                  if (window.confirm(`¿Borrar la categoría ${c.nombre}?`)) correr(() => borrarCategoria(c.id));
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            correr(() => guardarCategoria({ nombre: nuevaCategoria, slug: slug(nuevaCategoria), orden: categorias.length + 1 }));
            setNuevaCategoria("");
          }}
        >
          <label htmlFor="nueva-cat" className="sr-only">Nueva categoría</label>
          <input id="nueva-cat" className="campo" placeholder="Nueva categoría" value={nuevaCategoria} onChange={(e) => setNuevaCategoria(e.target.value)} />
          <button className="btn btn-secundario" disabled={!slug(nuevaCategoria) || pendiente}>
            Crear
          </button>
        </form>
      </section>

      <section className="tarjeta p-4">
        <h2 className="titulo mb-3">Subir fotos</h2>
        <input type="file" accept={FORMATOS.join(",")} multiple onChange={(e) => elegirArchivos(e.target.files)} className="text-sm" aria-label="Elegir fotos" />
        <p className="mt-1 text-xs text-slate-500">Se optimizan solas (WebP, hasta 1920 px) antes de publicarse.</p>
        {nuevas.length > 0 && (
          <div className="mt-4 space-y-3">
            {nuevas.map((f, i) => (
              <div key={f.previa} className="flex flex-wrap items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.previa} alt="" className="h-16 w-16 rounded object-cover" />
                {f.error ? (
                  <span className="text-sm text-red-700">
                    {f.archivo.name}: {f.error}
                  </span>
                ) : (
                  <>
                    <select
                      className="campo w-44"
                      aria-label="Categoría"
                      value={f.categoria_id}
                      onChange={(e) => setNuevas((n) => n.map((x, j) => (j === i ? { ...x, categoria_id: e.target.value } : x)))}
                    >
                      <option value="">Categoría…</option>
                      {categorias.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))}
                    </select>
                    <input
                      className="campo w-64"
                      placeholder="Descripción (para accesibilidad)"
                      aria-label="Descripción"
                      value={f.texto_alt}
                      maxLength={200}
                      onChange={(e) => setNuevas((n) => n.map((x, j) => (j === i ? { ...x, texto_alt: e.target.value } : x)))}
                    />
                  </>
                )}
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => setNuevas((n) => n.filter((_, j) => j !== i))}>
                  Quitar
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-primario" disabled={pendiente || !nuevas.some((f) => !f.error)} onClick={publicar}>
              {pendiente ? "Publicando…" : "Publicar fotos"}
            </button>
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center gap-3">
          <h2 className="titulo">Fotos publicadas</h2>
          <select className="campo w-48" aria-label="Filtrar por categoría" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="">Todas</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
        {!visibles.length && <p className="text-sm text-slate-600">No hay fotos.</p>}
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {visibles.map((f, i) => (
            <li key={f.id} className={`tarjeta overflow-hidden ${f.visible ? "" : "opacity-50"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.src} alt={f.texto_alt} className="aspect-square w-full object-cover" />
              <div className="space-y-2 p-2 text-xs">
                <select
                  className="campo"
                  aria-label="Categoría"
                  value={f.categoria_id}
                  onChange={(e) => correr(() => actualizarFoto(f.id, { categoria_id: e.target.value }))}
                >
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-1">
                  <button type="button" className="btn btn-secundario btn-chico" disabled={i === 0 || pendiente} onClick={() => correr(() => intercambiarOrdenFotos(f.id, visibles[i - 1].id))} aria-label="Mover antes">
                    ←
                  </button>
                  <button
                    type="button"
                    className="btn btn-secundario btn-chico"
                    disabled={i === visibles.length - 1 || pendiente}
                    onClick={() => correr(() => intercambiarOrdenFotos(f.id, visibles[i + 1].id))}
                    aria-label="Mover después"
                  >
                    →
                  </button>
                  <button type="button" className="btn btn-secundario btn-chico" onClick={() => correr(() => actualizarFoto(f.id, { visible: !f.visible }))}>
                    {f.visible ? "Ocultar" : "Mostrar"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-peligro btn-chico"
                    onClick={() => {
                      if (window.confirm("¿Borrar la foto?")) correr(() => borrarFoto(f.id));
                    }}
                  >
                    Borrar
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
