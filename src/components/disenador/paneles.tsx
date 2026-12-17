"use client";

import type { FabricObject } from "fabric";
import { IText } from "fabric";
import { useState } from "react";
import type { Capa, TipoForma, TipoPatron } from "@/lib/disenador/motor";
import { NOMBRE_POSICION_SPONSOR, type PosicionSponsor } from "@/lib/disenador/layout";
import { FUENTE_DEFECTO, type EstadoEditor, type FuenteUsuario, type Pieza, type RolJugador } from "@/lib/disenador/tipos";
import { CUELLOS, MANGAS, NOMBRE_CUELLO, NOMBRE_MANGA, type Cuello, type Manga, type PlantillaDiseno, type VariantePrenda } from "@/lib/tipos";

export function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 border-b border-slate-200 pb-4 last:border-0">
      <h3 className="titulo text-sm text-slate-700">{titulo}</h3>
      {children}
    </section>
  );
}

function SelectorColor({ etiqueta, valor, onChange }: { etiqueta: string; valor: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{etiqueta}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-xs text-slate-500">{valor}</span>
        <input type="color" value={valor} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white" aria-label={etiqueta} />
      </span>
    </label>
  );
}

function SelectorFuente({ valor, fuentes, onChange }: { valor: string; fuentes: FuenteUsuario[]; onChange: (v: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="etiqueta">Tipografía</span>
      <select className="campo" value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value={FUENTE_DEFECTO}>Tipografía Reetech</option>
        {fuentes.map((f) => (
          <option key={f.nombre} value={f.nombre}>
            {f.etiqueta}
          </option>
        ))}
      </select>
    </label>
  );
}

// ---------------------------------------------------------------------------
// Base: variante, plantilla y colores
// ---------------------------------------------------------------------------
export function PanelBase(props: {
  estado: EstadoEditor;
  variantes: VariantePrenda[];
  plantillas: PlantillaDiseno[];
  onVariante: (cuello: Cuello, manga: Manga) => void;
  onPlantilla: (p: PlantillaDiseno) => void;
  onColor: (zona: string, color: string) => void;
}) {
  const { estado, variantes, plantillas } = props;
  const activa = (c: Cuello, m: Manga) => variantes.some((v) => v.prenda === "camiseta" && v.cuello === c && v.manga === m && v.activa);
  const plantilla = plantillas.find((p) => p.id === estado.plantillaId);
  return (
    <div className="space-y-4">
      <Seccion titulo="Cuello">
        <div className="grid grid-cols-3 gap-2">
          {CUELLOS.map((c) => (
            <button
              key={c}
              type="button"
              disabled={!activa(c, estado.manga)}
              onClick={() => props.onVariante(c, estado.manga)}
              aria-pressed={estado.cuello === c}
              className={`btn btn-chico ${estado.cuello === c ? "btn-oscuro" : "btn-secundario"}`}
              title={activa(c, estado.manga) ? undefined : "Próximamente"}
            >
              {NOMBRE_CUELLO[c]}
            </button>
          ))}
        </div>
      </Seccion>
      <Seccion titulo="Manga">
        <div className="grid grid-cols-2 gap-2">
          {MANGAS.map((m) => (
            <button
              key={m}
              type="button"
              disabled={!activa(estado.cuello, m)}
              onClick={() => props.onVariante(estado.cuello, m)}
              aria-pressed={estado.manga === m}
              className={`btn btn-chico ${estado.manga === m ? "btn-oscuro" : "btn-secundario"}`}
              title={activa(estado.cuello, m) ? undefined : "Próximamente"}
            >
              {NOMBRE_MANGA[m]}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">Las opciones grisadas se habilitan cuando Reetech carga su modelo 3D.</p>
      </Seccion>
      <Seccion titulo="Plantilla">
        <div className="grid grid-cols-3 gap-2">
          {plantillas.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => props.onPlantilla(p)}
              aria-pressed={estado.plantillaId === p.id}
              className={`rounded-[3px] border-2 p-1 text-xs ${estado.plantillaId === p.id ? "border-acento" : "border-slate-200 hover:border-slate-400"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.miniatura_url || p.svg_url} alt="" className="aspect-square w-full rounded object-cover" draggable={false} />
              <span className="mt-1 block truncate">{p.nombre}</span>
            </button>
          ))}
        </div>
      </Seccion>
      {plantilla && (
        <Seccion titulo="Colores">
          {plantilla.zonas_color.map((z) => (
            <SelectorColor key={z.id} etiqueta={z.nombre} valor={estado.colores[z.id] ?? z.color} onChange={(c) => props.onColor(z.id, c)} />
          ))}
        </Seccion>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Elementos: escudo, sponsors, textos, tipografía propia
// ---------------------------------------------------------------------------
export function PanelElementos(props: {
  conSesion: boolean;
  fuentes: FuenteUsuario[];
  onEscudo: (f: File) => void;
  onSponsor: (f: File, pos: PosicionSponsor) => void;
  onTexto: (t: { texto: string; color: string; contorno: string; grosorContorno: number; fuente: string; pieza: Pieza; lugar: "frente" | "espalda" }) => void;
  onTipografia: (f: File) => void;
  pedirSesion: () => void;
  ocupado: boolean;
}) {
  const [pos, setPos] = useState<PosicionSponsor>("frente");
  const [texto, setTexto] = useState({ texto: "", color: "#ffffff", contorno: "#000000", grosorContorno: 2, fuente: FUENTE_DEFECTO });
  const [lugar, setLugar] = useState<"camiseta-frente" | "camiseta-espalda" | "short-frente">("camiseta-frente");
  const archivo = (cb: (f: File) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) cb(f);
  };
  return (
    <div className="space-y-4">
      <Seccion titulo="Escudo">
        <label className="btn btn-secundario w-full">
          Subir escudo (PNG, JPG o SVG)
          <input type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" className="sr-only" onChange={archivo(props.onEscudo)} disabled={props.ocupado} />
        </label>
        <p className="text-xs text-slate-500">Movelo, escalalo y rotalo directo sobre el lienzo. Máximo 5 MB.</p>
      </Seccion>
      <Seccion titulo="Sponsors">
        <select className="campo" value={pos} onChange={(e) => setPos(e.target.value as PosicionSponsor)} aria-label="Posición del sponsor">
          {Object.entries(NOMBRE_POSICION_SPONSOR).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <label className="btn btn-secundario w-full">
          Agregar logo de sponsor
          <input type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" className="sr-only" onChange={archivo((f) => props.onSponsor(f, pos))} disabled={props.ocupado} />
        </label>
      </Seccion>
      <Seccion titulo="Textos">
        <input className="campo" placeholder="Nombre del equipo, frase…" value={texto.texto} maxLength={40} onChange={(e) => setTexto({ ...texto, texto: e.target.value })} aria-label="Texto" />
        <select className="campo" value={lugar} onChange={(e) => setLugar(e.target.value as typeof lugar)} aria-label="Ubicación del texto">
          <option value="camiseta-frente">Camiseta · frente</option>
          <option value="camiseta-espalda">Camiseta · espalda</option>
          <option value="short-frente">Short</option>
        </select>
        <SelectorColor etiqueta="Color" valor={texto.color} onChange={(color) => setTexto({ ...texto, color })} />
        <SelectorColor etiqueta="Contorno" valor={texto.contorno} onChange={(contorno) => setTexto({ ...texto, contorno })} />
        <label className="block text-sm">
          <span className="etiqueta">Grosor del contorno: {texto.grosorContorno}</span>
          <input type="range" min={0} max={10} value={texto.grosorContorno} onChange={(e) => setTexto({ ...texto, grosorContorno: Number(e.target.value) })} className="w-full" />
        </label>
        <SelectorFuente valor={texto.fuente} fuentes={props.fuentes} onChange={(fuente) => setTexto({ ...texto, fuente })} />
        <button
          type="button"
          className="btn btn-oscuro w-full"
          disabled={!texto.texto.trim()}
          onClick={() => {
            const [pieza, l] = lugar.split("-") as [Pieza, "frente" | "espalda"];
            props.onTexto({ ...texto, pieza, lugar: l });
            setTexto({ ...texto, texto: "" });
          }}
        >
          Agregar texto
        </button>
      </Seccion>
      <Seccion titulo="Tipografía propia">
        {props.conSesion ? (
          <label className="btn btn-secundario w-full">
            Subir tipografía (TTF, OTF o WOFF)
            <input type="file" accept=".ttf,.otf,.woff" className="sr-only" onChange={archivo(props.onTipografia)} disabled={props.ocupado} />
          </label>
        ) : (
          <button type="button" className="btn btn-secundario w-full" onClick={props.pedirSesion}>
            Ingresá para subir tu tipografía
          </button>
        )}
      </Seccion>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Número y nombre del jugador
// ---------------------------------------------------------------------------
const NOMBRE_POSICION: Record<RolJugador, string> = {
  numero_espalda: "Número en la espalda",
  nombre_espalda: "Nombre en la espalda",
  numero_frente: "Número en el frente",
  numero_short: "Número en el short",
};

export function PanelJugador(props: { estado: EstadoEditor; fuentes: FuenteUsuario[]; onCambio: (cambios: Partial<EstadoEditor>) => void }) {
  const { estado } = props;
  const estilo = estado.estiloJugador;
  return (
    <div className="space-y-4">
      <Seccion titulo="Jugador de ejemplo">
        <div className="grid grid-cols-[1fr_5rem] gap-2">
          <input
            className="campo"
            aria-label="Nombre de ejemplo"
            maxLength={20}
            value={estado.muestra.nombre}
            onChange={(e) => props.onCambio({ muestra: { ...estado.muestra, nombre: e.target.value } })}
          />
          <input
            className="campo"
            aria-label="Número de ejemplo"
            inputMode="numeric"
            maxLength={3}
            value={estado.muestra.numero}
            onChange={(e) => props.onCambio({ muestra: { ...estado.muestra, numero: e.target.value.replace(/\D/g, "") } })}
          />
        </div>
        <p className="text-xs text-slate-500">Es solo para ver el estilo: cada jugador lleva su nombre y número de la lista.</p>
      </Seccion>
      <Seccion titulo="Posiciones">
        {(Object.keys(NOMBRE_POSICION) as RolJugador[]).map((rol) => (
          <label key={rol} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={estado.posiciones[rol]}
              disabled={rol === "numero_espalda"}
              onChange={(e) => props.onCambio({ posiciones: { ...estado.posiciones, [rol]: e.target.checked } })}
            />
            {NOMBRE_POSICION[rol]}
          </label>
        ))}
        <p className="text-xs text-slate-500">Podés mover y escalar cada uno sobre el lienzo.</p>
      </Seccion>
      <Seccion titulo="Estilo">
        <SelectorColor etiqueta="Color" valor={estilo.color} onChange={(color) => props.onCambio({ estiloJugador: { ...estilo, color } })} />
        <SelectorColor etiqueta="Contorno" valor={estilo.contorno} onChange={(contorno) => props.onCambio({ estiloJugador: { ...estilo, contorno } })} />
        <label className="block text-sm">
          <span className="etiqueta">Grosor del contorno: {estilo.grosorContorno}</span>
          <input
            type="range"
            min={0}
            max={8}
            value={estilo.grosorContorno}
            onChange={(e) => props.onCambio({ estiloJugador: { ...estilo, grosorContorno: Number(e.target.value) } })}
            className="w-full"
          />
        </label>
        <SelectorFuente valor={estilo.fuente} fuentes={props.fuentes} onChange={(fuente) => props.onCambio({ estiloJugador: { ...estilo, fuente } })} />
      </Seccion>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Diseño libre y capas
// ---------------------------------------------------------------------------
export function PanelLibre(props: {
  pieza: Pieza;
  onForma: (t: TipoForma, color: string) => void;
  onDegradado: (a: string, b: string) => void;
  onPatron: (t: TipoPatron, color: string) => void;
}) {
  const [color, setColor] = useState("#DA291C");
  const [color2, setColor2] = useState("#000000");
  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">Se agrega a la pieza que estás editando ({props.pieza === "camiseta" ? "camiseta" : "short"}).</p>
      <Seccion titulo="Formas">
        <SelectorColor etiqueta="Color" valor={color} onChange={setColor} />
        <div className="grid grid-cols-3 gap-2">
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => props.onForma("rectangulo", color)}>Banda</button>
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => props.onForma("circulo", color)}>Círculo</button>
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => props.onForma("triangulo", color)}>Triángulo</button>
        </div>
      </Seccion>
      <Seccion titulo="Degradado">
        <SelectorColor etiqueta="Desde" valor={color} onChange={setColor} />
        <SelectorColor etiqueta="Hasta" valor={color2} onChange={setColor2} />
        <button type="button" className="btn btn-secundario w-full" onClick={() => props.onDegradado(color, color2)}>
          Agregar degradado
        </button>
      </Seccion>
      <Seccion titulo="Patrones">
        <div className="grid grid-cols-2 gap-2">
          {(["rayas", "puntos", "cuadros", "zigzag"] as TipoPatron[]).map((t) => (
            <button key={t} type="button" className="btn btn-secundario btn-chico capitalize" onClick={() => props.onPatron(t, color)}>
              {t}
            </button>
          ))}
        </div>
      </Seccion>
    </div>
  );
}

export function PanelCapas(props: {
  capas: Capa[];
  seleccionado: FabricObject | null;
  onSeleccionar: (o: FabricObject) => void;
  onMover: (o: FabricObject, d: "arriba" | "abajo") => void;
}) {
  if (!props.capas.length) return <p className="text-sm text-slate-500">Todavía no agregaste elementos a esta pieza.</p>;
  return (
    <ul className="space-y-1">
      {props.capas.map((c) => (
        <li key={c.indice} className={`flex items-center gap-2 rounded-[3px] border px-2 py-1 text-sm ${props.seleccionado === c.objeto ? "border-acento bg-red-50" : "border-slate-200"}`}>
          <button type="button" className="flex-1 truncate text-left" onClick={() => props.onSeleccionar(c.objeto)}>
            {c.nombre}
          </button>
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => props.onMover(c.objeto, "arriba")} aria-label={`Subir ${c.nombre}`}>
            ↑
          </button>
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => props.onMover(c.objeto, "abajo")} aria-label={`Bajar ${c.nombre}`}>
            ↓
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Propiedades del elemento seleccionado. */
export function PanelSeleccion(props: {
  objeto: FabricObject;
  fuentes: FuenteUsuario[];
  onCambiar: (p: Record<string, unknown>) => void;
  onEliminar: () => void;
  onDuplicar: () => void;
  onCapa: (d: "frente" | "fondo") => void;
}) {
  const o = props.objeto;
  const esTexto = o instanceof IText;
  const esJugador = !!o.rol && o.rol !== "texto" && esTexto;
  const fill = typeof o.fill === "string" ? o.fill : null;
  return (
    <div className="space-y-3 rounded-[3px] border border-red-200 bg-red-50 p-3">
      <p className="text-sm font-semibold">Elemento seleccionado</p>
      {esTexto && !esJugador && (
        <input className="campo" value={(o as IText).text} maxLength={40} onChange={(e) => props.onCambiar({ text: e.target.value })} aria-label="Texto" />
      )}
      {fill && !esJugador && <SelectorColor etiqueta="Color" valor={fill} onChange={(c) => props.onCambiar({ fill: c })} />}
      {esTexto && !esJugador && (
        <>
          <SelectorColor etiqueta="Contorno" valor={typeof o.stroke === "string" ? o.stroke : "#000000"} onChange={(c) => props.onCambiar({ stroke: c })} />
          <SelectorFuente valor={(o as IText).fontFamily} fuentes={props.fuentes} onChange={(f) => props.onCambiar({ fontFamily: f })} />
        </>
      )}
      <label className="block text-sm">
        <span className="etiqueta">Opacidad</span>
        <input type="range" min={0.1} max={1} step={0.05} value={o.opacity ?? 1} onChange={(e) => props.onCambiar({ opacity: Number(e.target.value) })} className="w-full" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-secundario btn-chico" onClick={() => props.onCapa("frente")}>Traer al frente</button>
        <button type="button" className="btn btn-secundario btn-chico" onClick={() => props.onCapa("fondo")}>Enviar al fondo</button>
        {!esJugador && o.rol !== "escudo" && (
          <button type="button" className="btn btn-secundario btn-chico" onClick={props.onDuplicar}>Duplicar</button>
        )}
        {!esJugador && (
          <button type="button" className="btn btn-peligro btn-chico" onClick={props.onEliminar}>Eliminar</button>
        )}
      </div>
      {esJugador && <p className="text-xs text-slate-500">El estilo del número y del nombre se cambia en la pestaña “Número y nombre”.</p>}
    </div>
  );
}
