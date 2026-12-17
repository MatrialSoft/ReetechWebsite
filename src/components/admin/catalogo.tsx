"use client";

import DOMPurify from "dompurify";
import { useState } from "react";
import {
  borrarPlantilla,
  borrarTalle,
  definirTipografiaDefecto,
  guardarPlantilla,
  guardarTalle,
  guardarTipografia,
  guardarVariante,
} from "@/app/acciones/admin";
import { Aviso } from "@/components/ui";
import { nombreUnico, subirPublico } from "@/lib/admin/subir";
import { SUPABASE_URL } from "@/lib/env";
import { NOMBRE_CUELLO, NOMBRE_MANGA, type PlantillaDiseno, type Talle, type Tipografia, type VariantePrenda, type ZonaColor } from "@/lib/tipos";
import { useAccion } from "./usar-accion";

const urlDe = (ruta: string) => `${SUPABASE_URL}/storage/v1/object/public/publico/${ruta}`;

const PIEZAS_UV = { camiseta: ["frente", "espalda", "manga_izq", "manga_der", "cuello"], short: ["cintura", "delantero_der", "delantero_izq", "trasero_izq", "trasero_der"] };

async function subir(carpeta: string, archivo: Blob, extension: string, tipo: string): Promise<string> {
  const r = await subirPublico(`${carpeta}/${nombreUnico(extension)}`, archivo, tipo);
  if ("error" in r) throw new Error(r.error);
  return urlDe(r.ruta);
}

function leerSvg(texto: string): Document | null {
  const limpio = DOMPurify.sanitize(texto, { USE_PROFILES: { svg: true, svgFilters: true } });
  const doc = new DOMParser().parseFromString(limpio, "image/svg+xml");
  return doc.querySelector("parsererror") || doc.documentElement.tagName.toLowerCase() !== "svg" ? null : doc;
}

// ---------------------------------------------------------------------------
// Plantillas
// ---------------------------------------------------------------------------

function NuevaPlantilla({ onListo }: { onListo: (datos: { nombre: string; svg_url: string; zonas_color: ZonaColor[] }) => void }) {
  const [archivo, setArchivo] = useState<{ svg: string; zonas: ZonaColor[] } | null>(null);
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  async function elegir(f: File | undefined) {
    setError(null);
    setArchivo(null);
    if (!f) return;
    if (f.size > 1024 * 1024) return setError("El SVG pesa más de 1 MB.");
    const doc = leerSvg(await f.text());
    if (!doc) return setError("El archivo no es un SVG válido.");
    const zonas = [...doc.querySelectorAll("[id^='zona_']")]
      .map((el) => el.id)
      .filter((id) => /^zona_\d+$/.test(id))
      .sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)))
      .map((id, i) => ({ id, nombre: i === 0 ? "Base" : `Zona ${i + 1}`, color: ["#000000", "#ffffff", "#DA291C", "#E6E4DE"][i % 4] }));
    if (!zonas.length) return setError("El SVG no tiene zonas de color: los elementos a pintar llevan id zona_1, zona_2, etc.");
    setArchivo({ svg: new XMLSerializer().serializeToString(doc), zonas });
  }

  return (
    <div className="space-y-2 border-t border-slate-100 pt-3">
      <p className="text-sm font-semibold">Nueva plantilla</p>
      <p className="text-xs text-slate-500">SVG de 1024 × 1024 con las zonas de color identificadas como zona_1, zona_2, …</p>
      <div className="flex flex-wrap items-end gap-2">
        <input className="campo w-48" placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} aria-label="Nombre de la plantilla" />
        <input type="file" accept=".svg,image/svg+xml" className="text-sm" onChange={(e) => void elegir(e.target.files?.[0])} aria-label="Archivo SVG" />
        <button
          type="button"
          className="btn btn-oscuro btn-chico"
          disabled={!archivo || !nombre.trim() || subiendo}
          onClick={async () => {
            if (!archivo) return;
            setSubiendo(true);
            try {
              const url = await subir("plantillas", new Blob([archivo.svg], { type: "image/svg+xml" }), "svg", "image/svg+xml");
              onListo({ nombre, svg_url: url, zonas_color: archivo.zonas });
              setNombre("");
              setArchivo(null);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setSubiendo(false);
            }
          }}
        >
          {subiendo ? "Subiendo…" : "Agregar"}
        </button>
      </div>
      {archivo && <p className="text-xs text-slate-600">Zonas encontradas: {archivo.zonas.map((z) => z.id).join(", ")}</p>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  );
}

function FilaPlantilla({ p, correr, pendiente }: { p: PlantillaDiseno; correr: ReturnType<typeof useAccion>["correr"]; pendiente: boolean }) {
  const [zonas, setZonas] = useState(p.zonas_color);
  const [nombre, setNombre] = useState(p.nombre);
  const [orden, setOrden] = useState(p.orden);
  const guardar = (activa = p.activa) => correr(() => guardarPlantilla({ id: p.id, nombre, svg_url: p.svg_url, zonas_color: zonas, activa, orden }));
  return (
    <div className={`flex flex-wrap items-start gap-3 border-t border-slate-100 py-3 ${p.activa ? "" : "opacity-60"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.miniatura_url || p.svg_url} alt="" className="h-20 w-20 rounded bg-slate-100 object-cover" />
      <div className="flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <input className="campo w-48" value={nombre} onChange={(e) => setNombre(e.target.value)} aria-label="Nombre" />
          <input className="campo w-20" type="number" min={0} value={orden} onChange={(e) => setOrden(Number(e.target.value))} aria-label="Orden" title="Orden" />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {zonas.map((z, i) => (
            <label key={z.id} className="flex items-center gap-1 rounded bg-slate-50 p-1">
              <input type="color" value={z.color} onChange={(e) => setZonas(zonas.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))} aria-label={`Color por defecto de ${z.nombre}`} />
              <input className="w-24 rounded border border-slate-200 px-1" value={z.nombre} onChange={(e) => setZonas(zonas.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))} aria-label={`Nombre de ${z.id}`} />
            </label>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        <button type="button" className="btn btn-oscuro btn-chico" disabled={pendiente} onClick={() => guardar()}>
          Guardar
        </button>
        <button type="button" className="btn btn-secundario btn-chico" disabled={pendiente} onClick={() => guardar(!p.activa)}>
          {p.activa ? "Desactivar" : "Activar"}
        </button>
        <button
          type="button"
          className="btn btn-peligro btn-chico"
          disabled={pendiente}
          onClick={() => {
            if (window.confirm(`¿Borrar la plantilla ${p.nombre}?`)) correr(() => borrarPlantilla(p.id), "Plantilla borrada.");
          }}
        >
          Borrar
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Variantes
// ---------------------------------------------------------------------------

function FilaVariante({ v, correr, pendiente }: { v: VariantePrenda; correr: ReturnType<typeof useAccion>["correr"]; pendiente: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const nombre = v.prenda === "short" ? "Short" : `Camiseta · cuello ${NOMBRE_CUELLO[v.cuello!]} · manga ${NOMBRE_MANGA[v.manga!]}`;

  async function subirArchivo(f: File | undefined, campo: "modelo_url" | "plantilla_uv_url") {
    setError(null);
    if (!f) return;
    setSubiendo(true);
    try {
      let url: string;
      if (campo === "modelo_url") {
        const cabecera = new Uint8Array(await f.slice(0, 4).arrayBuffer());
        if (String.fromCharCode(...cabecera) !== "glTF") throw new Error("El modelo tiene que ser un .glb (glTF binario).");
        if (f.size > 5 * 1024 * 1024) throw new Error("El modelo pesa más de 5 MB (el contrato del Anexo A pide comprimirlo).");
        url = await subir("modelos", f, "glb", "model/gltf-binary");
      } else {
        const doc = leerSvg(await f.text());
        if (!doc) throw new Error("La plantilla UV no es un SVG válido.");
        const faltan = PIEZAS_UV[v.prenda].filter((id) => !doc.getElementById(id));
        if (faltan.length === PIEZAS_UV[v.prenda].length) throw new Error(`La plantilla UV no tiene las piezas esperadas (${PIEZAS_UV[v.prenda].join(", ")}).`);
        url = await subir("plantillas-uv", new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml" }), "svg", "image/svg+xml");
      }
      correr(() => guardarVariante({ id: v.id, modelo_url: v.modelo_url, plantilla_uv_url: v.plantilla_uv_url, activa: v.activa, [campo]: url }), "Archivo cargado.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubiendo(false);
    }
  }

  return (
    <div className={`space-y-1 border-t border-slate-100 py-3 text-sm ${v.activa ? "" : "text-slate-500"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto font-semibold">{nombre}</span>
        <span className={`rounded-full px-2 text-xs ${v.activa ? "bg-slate-200 text-negro" : "bg-slate-100"}`}>{v.activa ? "Activa" : "Inactiva"}</span>
        <button
          type="button"
          className="btn btn-secundario btn-chico"
          disabled={pendiente || subiendo || (!v.activa && (!v.modelo_url || !v.plantilla_uv_url))}
          title={!v.modelo_url || !v.plantilla_uv_url ? "Cargá el modelo y la plantilla UV para activarla" : undefined}
          onClick={() => correr(() => guardarVariante({ id: v.id, modelo_url: v.modelo_url, plantilla_uv_url: v.plantilla_uv_url, activa: !v.activa }))}
        >
          {v.activa ? "Desactivar" : "Activar"}
        </button>
      </div>
      <div className="flex flex-wrap gap-4 text-xs">
        <label className="flex items-center gap-1">
          Modelo 3D (.glb): {v.modelo_url ? <a href={v.modelo_url} className="underline">cargado</a> : "—"}
          <input type="file" accept=".glb" className="w-48" disabled={subiendo} onChange={(e) => void subirArchivo(e.target.files?.[0], "modelo_url")} />
        </label>
        <label className="flex items-center gap-1">
          Plantilla UV (.svg): {v.plantilla_uv_url ? <a href={v.plantilla_uv_url} className="underline">cargada</a> : "—"}
          <input type="file" accept=".svg,image/svg+xml" className="w-48" disabled={subiendo} onChange={(e) => void subirArchivo(e.target.files?.[0], "plantilla_uv_url")} />
        </label>
      </div>
      {subiendo && <p className="text-xs">Subiendo…</p>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------------

export function AdminCatalogo(props: { plantillas: PlantillaDiseno[]; variantes: VariantePrenda[]; talles: Talle[]; tipografias: Tipografia[] }) {
  const { pendiente, mensaje, setMensaje, correr } = useAccion();
  const [fuente, setFuente] = useState({ nombre: "", subiendo: false });

  return (
    <div className="space-y-6">
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      <section className="tarjeta p-4">
        <h2 className="titulo">Plantillas de diseño</h2>
        <p className="mb-2 text-sm text-slate-600">Los diseños base que elige el cliente. Los colores son los que aparecen por defecto.</p>
        {props.plantillas.map((p) => (
          <FilaPlantilla key={`${p.id}-${p.activa}`} p={p} correr={correr} pendiente={pendiente} />
        ))}
        <NuevaPlantilla
          onListo={(d) => correr(() => guardarPlantilla({ ...d, activa: true, orden: props.plantillas.length + 1 }), "Plantilla agregada.")}
        />
      </section>

      <section className="tarjeta p-4">
        <h2 className="titulo">Variantes de prenda</h2>
        <p className="mb-2 text-sm text-slate-600">
          Cada combinación de cuello y manga necesita su modelo 3D y su plantilla UV (ver el Anexo A de la especificación). Solo las variantes activas aparecen en el diseñador.
        </p>
        {props.variantes.map((v) => (
          <FilaVariante key={`${v.id}-${v.activa}-${v.modelo_url}-${v.plantilla_uv_url}`} v={v} correr={correr} pendiente={pendiente} />
        ))}
      </section>

      <section className="tarjeta p-4">
        <h2 className="titulo">Talles</h2>
        <div className="mt-2 grid gap-6 sm:grid-cols-2">
          {(["camiseta", "short"] as const).map((prenda) => {
            const lista = props.talles.filter((t) => t.prenda === prenda).sort((a, b) => a.orden - b.orden);
            return (
              <div key={prenda}>
                <p className="mb-2 font-semibold capitalize">{prenda}</p>
                <ul className="mb-2 flex flex-wrap gap-2">
                  {lista.map((t) => (
                    <li key={t.id} className="flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pr-1 pl-3 text-sm">
                      {t.etiqueta}
                      <button
                        type="button"
                        className="rounded-full px-2 hover:bg-red-100"
                        aria-label={`Borrar talle ${t.etiqueta}`}
                        onClick={() => {
                          if (window.confirm(`¿Borrar el talle ${t.etiqueta}? Los pedidos ya enviados no cambian.`)) correr(() => borrarTalle(t.id));
                        }}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const ultimo = lista.at(-1)?.orden ?? 0;
                    correr(() => guardarTalle({ prenda, etiqueta: String(f.get("etiqueta")), orden: Number(f.get("orden") || ultimo + 1) }));
                    e.currentTarget.reset();
                  }}
                >
                  <input name="etiqueta" className="campo w-28" placeholder="Talle" maxLength={12} required aria-label={`Nuevo talle de ${prenda}`} />
                  <input name="orden" type="number" min={0} className="campo w-24" placeholder="Orden" aria-label="Orden" />
                  <button className="btn btn-secundario btn-chico" disabled={pendiente}>
                    Agregar
                  </button>
                </form>
              </div>
            );
          })}
        </div>
      </section>

      <section className="tarjeta p-4">
        <h2 className="titulo">Tipografía por defecto</h2>
        <p className="mb-2 text-sm text-slate-600">La que usa el diseñador para nombres, números y textos. &quot;Sin archivo&quot; es Saira Condensed Bold, la de dorsales del manual de marca, incluida en el sitio.</p>
        <ul className="mb-3 space-y-1 text-sm">
          {props.tipografias.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <span className={t.por_defecto ? "font-semibold" : ""}>
                {t.nombre} {!t.archivo_url && <span className="text-xs text-slate-500">(sin archivo)</span>}
              </span>
              {t.por_defecto ? (
                <span className="rounded-full bg-slate-200 px-2 text-xs text-negro">Por defecto</span>
              ) : (
                <button type="button" className="btn btn-secundario btn-chico" disabled={pendiente} onClick={() => correr(() => definirTipografiaDefecto(t.id))}>
                  Usar por defecto
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-end gap-2">
          <input className="campo w-48" placeholder="Nombre de la tipografía" value={fuente.nombre} onChange={(e) => setFuente({ ...fuente, nombre: e.target.value })} aria-label="Nombre de la tipografía" />
          <input
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            className="text-sm"
            aria-label="Archivo de la tipografía"
            disabled={!fuente.nombre.trim() || fuente.subiendo}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
              const tipos: Record<string, string> = { ttf: "font/ttf", otf: "font/otf", woff: "font/woff", woff2: "font/woff2" };
              if (!tipos[ext]) return setMensaje({ tipo: "error", texto: "Formato no válido (TTF, OTF o WOFF)." });
              if (f.size > 5 * 1024 * 1024) return setMensaje({ tipo: "error", texto: "La tipografía pesa más de 5 MB." });
              setFuente({ ...fuente, subiendo: true });
              try {
                await new FontFace("prueba-reetech", await f.arrayBuffer()).load();
                const url = await subir("tipografias", f, ext, tipos[ext]);
                correr(() => guardarTipografia({ nombre: fuente.nombre, archivo_url: url, por_defecto: true }), "Tipografía cargada y elegida por defecto.");
                setFuente({ nombre: "", subiendo: false });
              } catch (err) {
                setMensaje({ tipo: "error", texto: err instanceof Error && err.message.startsWith("No se pudo") ? err.message : "El archivo no es una tipografía válida." });
                setFuente({ ...fuente, subiendo: false });
              }
            }}
          />
        </div>
      </section>
    </div>
  );
}
