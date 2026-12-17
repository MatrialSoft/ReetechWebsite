"use client";

// Motor del editor 2D: maneja los dos lienzos de Fabric.js (camiseta y short), la plantilla de fondo,
// los elementos y la textura que usa la vista 3D (lienzo + marca de agua).

import { TRAZO_ROJO, TRAZO_VINO } from "@/components/marca/logo";
import {
  Canvas,
  Circle,
  FabricImage,
  FabricObject,
  Gradient,
  IText,
  Pattern,
  Rect,
  Triangle,
  loadSVGFromString,
  util,
  type TPointerEventInfo,
} from "fabric";
import { FUENTE_DEFECTO, PIEZAS, ROLES_JUGADOR, esRolJugador, type RolJugador, type EstiloJugador, type FuenteUsuario, type Pieza, type RolElemento } from "./tipos";
import { PIEZAS_LIENZO, TAM_LIENZO, area, centro, type Areas, type Rect as RectArea } from "./layout";

declare module "fabric" {
  interface FabricObject {
    rol?: RolElemento;
    zona?: string;
  }
}

FabricObject.customProperties = ["rol"];

const CONTROLES = {
  cornerSize: 28,
  touchCornerSize: 56,
  transparentCorners: false,
  cornerColor: "#DA291C",
  cornerStrokeColor: "#ffffff",
  borderColor: "#DA291C",
  cornerStyle: "circle" as const,
  borderScaleFactor: 2.5,
  padding: 4,
};

export type TipoForma = "rectangulo" | "circulo" | "triangulo";
export type TipoPatron = "rayas" | "puntos" | "cuadros" | "zigzag";

export interface Capa {
  indice: number;
  nombre: string;
  objeto: FabricObject;
}

const NOMBRE_ROL: Record<RolElemento, string> = {
  escudo: "Escudo",
  sponsor: "Sponsor",
  texto: "Texto",
  forma: "Forma",
  numero_espalda: "Número (espalda)",
  nombre_espalda: "Nombre (espalda)",
  numero_frente: "Número (frente)",
  numero_short: "Número (short)",
};

/**
 * Patrón de marca de agua para la textura 3D: el símbolo Reetech en una sola tinta.
 * Se alternan una copia negra y una blanca (separadas, sin sombra) para que se vea sobre telas claras y oscuras.
 */
function crearMarcaAgua(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 200;
  const ctx = c.getContext("2d")!;
  const simbolo = new Path2D(`${TRAZO_ROJO} ${TRAZO_VINO}`);
  const dibujar = (x: number, y: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.3);
    ctx.scale(0.42, 0.42);
    ctx.translate(-111, -55);
    ctx.fillStyle = color;
    ctx.fill(simbolo);
    ctx.restore();
  };
  dibujar(80, 50, "rgba(0, 0, 0, 0.14)");
  dibujar(240, 150, "rgba(255, 255, 255, 0.16)");
  return c;
}

/** Carga una tipografía (por defecto o subida) antes de usarla en el lienzo. */
let urlFuenteDefecto = "/fuentes/saira-condensed-700.woff2";

/** Archivo de la tipografía por defecto elegida en el panel (null = la incluida en el sitio). */
export function configurarFuenteDefecto(url: string | null | undefined): void {
  if (url) urlFuenteDefecto = url;
}

export async function cargarFuente(familia: string, url?: string): Promise<void> {
  if (typeof document === "undefined") return;
  if (familia === FUENTE_DEFECTO && !url) url = urlFuenteDefecto;
  if (url && ![...document.fonts].some((f) => f.family.replace(/"/g, "") === familia)) {
    const cara = new FontFace(familia, `url(${url})`);
    document.fonts.add(await cara.load());
  }
  await document.fonts.load(`700 64px "${familia}"`).catch(() => undefined);
}

function patronDataUrl(tipo: TipoPatron, color: string, fondo: string): string {
  const c = document.createElement("canvas");
  c.width = c.height = 40;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, 40, 40);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  switch (tipo) {
    case "rayas":
      ctx.lineWidth = 8;
      ctx.beginPath();
      for (let i = -40; i <= 80; i += 20) {
        ctx.moveTo(i, 40);
        ctx.lineTo(i + 40, 0);
      }
      ctx.stroke();
      break;
    case "puntos":
      ctx.beginPath();
      ctx.arc(10, 10, 5, 0, Math.PI * 2);
      ctx.arc(30, 30, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "cuadros":
      ctx.fillRect(0, 0, 20, 20);
      ctx.fillRect(20, 20, 20, 20);
      break;
    case "zigzag":
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, 25);
      ctx.lineTo(10, 15);
      ctx.lineTo(20, 25);
      ctx.lineTo(30, 15);
      ctx.lineTo(40, 25);
      ctx.stroke();
      break;
  }
  return c.toDataURL("image/png");
}

export class MotorEditor {
  readonly lienzos: Record<Pieza, Canvas>;
  readonly texturas: Record<Pieza, HTMLCanvasElement>;
  private marcaAgua: HTMLCanvasElement;
  private silenciar = 0;
  private colores: Record<string, string> = {};
  private fondos: Partial<Record<Pieza, FabricObject>> = {};
  private conMarca = true;

  /** La textura de una pieza cambió (la vista 3D marca needsUpdate). */
  onTextura?: (pieza: Pieza) => void;
  /** Cambió algún elemento (para guardar y registrar en el historial). */
  onCambio?: () => void;
  onSeleccion?: (objeto: FabricObject | null, pieza: Pieza) => void;

  constructor(elementos: Record<Pieza, HTMLCanvasElement>) {
    this.marcaAgua = crearMarcaAgua();
    this.texturas = { camiseta: this.crearTextura(), short: this.crearTextura() };
    this.lienzos = {} as Record<Pieza, Canvas>;
    for (const pieza of PIEZAS) {
      const lienzo = new Canvas(elementos[pieza], {
        width: TAM_LIENZO,
        height: TAM_LIENZO,
        enableRetinaScaling: false,
        preserveObjectStacking: true,
        stopContextMenu: true,
        fireRightClick: false,
        selectionColor: "rgba(249,115,22,0.1)",
        selectionBorderColor: "#DA291C",
        backgroundColor: "#ffffff",
      });
      lienzo.setDimensions({ width: "100%", height: "100%" }, { cssOnly: true });
      lienzo.on("after:render", () => this.pintarTextura(pieza));
      const cambio = () => {
        if (!this.silenciar) this.onCambio?.();
      };
      lienzo.on("object:added", cambio);
      lienzo.on("object:removed", cambio);
      lienzo.on("object:modified", cambio);
      lienzo.on("text:changed", cambio);
      lienzo.on("selection:created", () => this.onSeleccion?.(lienzo.getActiveObject() ?? null, pieza));
      lienzo.on("selection:updated", () => this.onSeleccion?.(lienzo.getActiveObject() ?? null, pieza));
      lienzo.on("selection:cleared", () => this.onSeleccion?.(null, pieza));
      // Doble toque en un texto: edición directa.
      lienzo.on("mouse:dblclick", (e: TPointerEventInfo) => {
        if (e.target instanceof IText && !e.target.rol?.startsWith("numero") && e.target.rol !== "nombre_espalda") e.target.enterEditing();
      });
      this.lienzos[pieza] = lienzo;
    }
  }

  private crearTextura(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = c.height = TAM_LIENZO;
    return c;
  }

  /** Copia el lienzo a la textura 3D y le agrega la marca de agua. */
  pintarTextura(pieza: Pieza, conMarca = this.conMarca): void {
    const ctx = this.texturas[pieza].getContext("2d")!;
    ctx.clearRect(0, 0, TAM_LIENZO, TAM_LIENZO);
    ctx.drawImage(this.lienzos[pieza].getElement(), 0, 0, TAM_LIENZO, TAM_LIENZO);
    if (conMarca) {
      ctx.fillStyle = ctx.createPattern(this.marcaAgua, "repeat")!;
      ctx.fillRect(0, 0, TAM_LIENZO, TAM_LIENZO);
    }
    this.onTextura?.(pieza);
  }

  /** Para capturas sin marca de agua (solo el panel las ve). */
  usarMarcaAgua(activa: boolean): void {
    this.conMarca = activa;
    for (const p of PIEZAS) this.pintarTextura(p);
  }

  // -------------------------------------------------------------------------
  // Plantilla de fondo y colores
  // -------------------------------------------------------------------------
  async aplicarPlantilla(svg: string | null, colores: Record<string, string>): Promise<void> {
    this.colores = { ...colores };
    for (const pieza of PIEZAS) {
      const lienzo = this.lienzos[pieza];
      if (!svg) {
        lienzo.backgroundImage = undefined;
        this.fondos[pieza] = undefined;
        lienzo.requestRenderAll();
        continue;
      }
      const resultado = await loadSVGFromString(svg, (elemento, objeto) => {
        let el: Element | null = elemento;
        while (el && el.tagName.toLowerCase() !== "svg") {
          const id = el.getAttribute("id");
          if (id && /^zona_\d+$/.test(id)) {
            objeto.zona = id;
            break;
          }
          el = el.parentElement;
        }
      });
      const objetos = resultado.objects.filter((o): o is FabricObject => !!o);
      const grupo = util.groupSVGElements(objetos, resultado.options);
      const ancho = Number(resultado.options.width) || TAM_LIENZO;
      const alto = Number(resultado.options.height) || TAM_LIENZO;
      grupo.set({
        scaleX: TAM_LIENZO / ancho,
        scaleY: TAM_LIENZO / alto,
        left: TAM_LIENZO / 2,
        top: TAM_LIENZO / 2,
        originX: "center",
        originY: "center",
        selectable: false,
        evented: false,
        objectCaching: false,
      });
      lienzo.backgroundImage = grupo;
      this.fondos[pieza] = grupo;
      this.pintarColores(pieza);
    }
  }

  setColores(colores: Record<string, string>): void {
    this.colores = { ...colores };
    for (const pieza of PIEZAS) this.pintarColores(pieza);
  }

  private pintarColores(pieza: Pieza): void {
    const fondo = this.fondos[pieza];
    const hijos = fondo && "getObjects" in fondo ? (fondo as unknown as { getObjects: () => FabricObject[] }).getObjects() : fondo ? [fondo] : [];
    for (const o of hijos) {
      if (o.zona && this.colores[o.zona]) o.set({ fill: this.colores[o.zona] });
    }
    this.lienzos[pieza].requestRenderAll();
  }

  // -------------------------------------------------------------------------
  // Cargar y exportar
  // -------------------------------------------------------------------------
  exportar(): Record<Pieza, Record<string, unknown>[]> {
    const r = {} as Record<Pieza, Record<string, unknown>[]>;
    for (const p of PIEZAS) r[p] = this.lienzos[p].getObjects().map((o) => o.toObject(["rol"]) as Record<string, unknown>);
    return r;
  }

  async cargarObjetos(lienzos: Record<Pieza, Record<string, unknown>[]>, fuentes: FuenteUsuario[] = []): Promise<void> {
    await Promise.all([cargarFuente(FUENTE_DEFECTO), ...fuentes.map((f) => cargarFuente(f.nombre, f.url).catch(() => undefined))]);
    this.silenciar++;
    try {
      for (const p of PIEZAS) {
        const lienzo = this.lienzos[p];
        lienzo.discardActiveObject();
        lienzo.remove(...lienzo.getObjects());
        const objetos = (await util.enlivenObjects(lienzos[p] ?? [])) as FabricObject[];
        for (const o of objetos) {
          o.set(CONTROLES);
          if (o instanceof IText) o.initDimensions();
          lienzo.add(o);
        }
        lienzo.requestRenderAll();
      }
    } finally {
      this.silenciar--;
    }
  }

  // -------------------------------------------------------------------------
  // Elementos
  // -------------------------------------------------------------------------
  private agregar(pieza: Pieza, objeto: FabricObject, seleccionar = true): FabricObject {
    objeto.set(CONTROLES);
    const lienzo = this.lienzos[pieza];
    lienzo.add(objeto);
    if (seleccionar) lienzo.setActiveObject(objeto);
    lienzo.requestRenderAll();
    return objeto;
  }

  async agregarImagen(pieza: Pieza, url: string, rect: RectArea, rol: RolElemento): Promise<FabricImage> {
    const img = await FabricImage.fromURL(url, { crossOrigin: "anonymous" });
    const escala = Math.min(rect.w / (img.width || 1), rect.h / (img.height || 1));
    const c = centro(rect);
    img.set({ left: c.x, top: c.y, scaleX: escala, scaleY: escala, rol });
    if (rol === "escudo") {
      // Un solo escudo: reemplaza al anterior.
      for (const p of PIEZAS) for (const o of this.lienzos[p].getObjects()) if (o.rol === "escudo") this.lienzos[p].remove(o);
    }
    this.agregar(pieza, img);
    return img;
  }

  async agregarTexto(pieza: Pieza, texto: string, estilo: { color: string; contorno: string; grosorContorno: number; fuente: string; fuenteUrl?: string }, rect: RectArea): Promise<IText> {
    await cargarFuente(estilo.fuente, estilo.fuenteUrl);
    const c = centro(rect);
    const t = new IText(texto, {
      left: c.x,
      top: c.y,
      fontFamily: estilo.fuente,
      fontWeight: 700,
      fontSize: Math.max(24, Math.min(rect.h * 0.8, 120)),
      fill: estilo.color,
      stroke: estilo.grosorContorno > 0 ? estilo.contorno : undefined,
      strokeWidth: estilo.grosorContorno,
      paintFirst: "stroke",
      textAlign: "center",
      rol: "texto",
    });
    if (t.width > rect.w * 1.2) t.scaleToWidth(rect.w * 1.2);
    this.agregar(pieza, t);
    return t;
  }

  agregarForma(pieza: Pieza, tipo: TipoForma, color: string): FabricObject {
    const base = PIEZAS_LIENZO[pieza].frente;
    const c = centro(base);
    const comunes = { left: c.x, top: c.y, fill: color, rol: "forma" as const };
    const forma =
      tipo === "circulo"
        ? new Circle({ ...comunes, radius: base.w * 0.18 })
        : tipo === "triangulo"
          ? new Triangle({ ...comunes, width: base.w * 0.4, height: base.w * 0.35 })
          : new Rect({ ...comunes, width: base.w * 0.9, height: base.h * 0.12 });
    return this.agregar(pieza, forma);
  }

  /** Degradado vertical que cubre toda la pieza visible (frente y espalda). */
  agregarDegradado(pieza: Pieza, desde: string, hasta: string): FabricObject {
    const rect = new Rect({
      left: TAM_LIENZO / 2,
      top: TAM_LIENZO / 2,
      width: TAM_LIENZO,
      height: TAM_LIENZO,
      rol: "forma",
      fill: new Gradient({
        type: "linear",
        gradientUnits: "pixels",
        coords: { x1: 0, y1: 0, x2: 0, y2: TAM_LIENZO },
        colorStops: [
          { offset: 0, color: desde },
          { offset: 1, color: hasta },
        ],
      }),
      opacity: 0.85,
    });
    return this.agregar(pieza, rect);
  }

  async agregarPatron(pieza: Pieza, tipo: TipoPatron, color: string): Promise<FabricObject> {
    const imagen = await util.loadImage(patronDataUrl(tipo, color, "rgba(0,0,0,0)"));
    const base = PIEZAS_LIENZO[pieza].frente;
    const rect = new Rect({
      left: TAM_LIENZO / 2,
      top: base.y + base.h * 0.75,
      width: TAM_LIENZO,
      height: base.h * 0.25,
      rol: "forma",
      fill: new Pattern({ source: imagen, repeat: "repeat" }),
    });
    return this.agregar(pieza, rect);
  }

  /** Crea, actualiza o quita número y nombre del jugador de ejemplo según el estilo elegido. */
  async sincronizarJugador(
    muestra: { nombre: string; numero: string },
    estilo: EstiloJugador & { fuenteUrl?: string },
    visibles: Record<RolJugador, boolean>,
    areas: Areas,
  ): Promise<void> {
    await cargarFuente(estilo.fuente, estilo.fuenteUrl);
    const piezaDe = (rol: RolJugador): Pieza => (rol === "numero_short" ? "short" : "camiseta");
    for (const rol of ROLES_JUGADOR) {
      const pieza = piezaDe(rol);
      const lienzo = this.lienzos[pieza];
      const existente = lienzo.getObjects().find((o) => o.rol === rol) as IText | undefined;
      const texto = rol === "nombre_espalda" ? muestra.nombre.toUpperCase() || "NOMBRE" : muestra.numero || "10";
      if (!visibles[rol]) {
        if (existente) lienzo.remove(existente);
        continue;
      }
      const props = {
        text: texto,
        fontFamily: estilo.fuente,
        fill: estilo.color,
        stroke: estilo.grosorContorno > 0 ? estilo.contorno : undefined,
        strokeWidth: estilo.grosorContorno * (rol === "numero_espalda" ? 2 : 1),
      };
      if (existente) {
        existente.set(props);
        existente.initDimensions();
        existente.setCoords();
        lienzo.requestRenderAll();
        this.onCambio?.();
      } else {
        const rect = area(areas, rol);
        const c = centro(rect);
        const t = new IText(texto, {
          ...props,
          left: c.x,
          top: c.y,
          fontWeight: 700,
          fontSize: rect.h * 0.95,
          paintFirst: "stroke",
          textAlign: "center",
          rol,
          editable: false,
        });
        if (t.width > rect.w) t.scaleToWidth(rect.w);
        this.agregar(pieza, t, false);
      }
    }
  }

  /** Cambia propiedades del objeto seleccionado (color, contorno, tipografía, texto, opacidad). */
  async modificarSeleccion(pieza: Pieza, props: Record<string, unknown>, fuenteUrl?: string): Promise<void> {
    const lienzo = this.lienzos[pieza];
    const obj = lienzo.getActiveObject();
    if (!obj) return;
    if (typeof props.fontFamily === "string") await cargarFuente(props.fontFamily, fuenteUrl);
    obj.set(props);
    if (obj instanceof IText) obj.initDimensions();
    obj.setCoords();
    lienzo.requestRenderAll();
    this.onCambio?.();
  }

  // -------------------------------------------------------------------------
  // Capas
  // -------------------------------------------------------------------------
  capas(pieza: Pieza): Capa[] {
    return this.lienzos[pieza]
      .getObjects()
      .map((objeto, indice) => ({
        indice,
        objeto,
        nombre: objeto.rol ? NOMBRE_ROL[objeto.rol] + (objeto instanceof IText && objeto.rol === "texto" ? `: ${objeto.text.slice(0, 16)}` : "") : "Elemento",
      }))
      .reverse();
  }

  seleccionar(pieza: Pieza, objeto: FabricObject): void {
    this.lienzos[pieza].setActiveObject(objeto);
    this.lienzos[pieza].requestRenderAll();
  }

  moverCapa(pieza: Pieza, objeto: FabricObject, direccion: "arriba" | "abajo" | "frente" | "fondo"): void {
    const l = this.lienzos[pieza];
    if (direccion === "arriba") l.bringObjectForward(objeto);
    if (direccion === "abajo") l.sendObjectBackwards(objeto);
    if (direccion === "frente") l.bringObjectToFront(objeto);
    if (direccion === "fondo") l.sendObjectToBack(objeto);
    l.requestRenderAll();
    this.onCambio?.();
  }

  eliminarSeleccion(pieza: Pieza): void {
    const l = this.lienzos[pieza];
    const activos = l.getActiveObjects();
    if (!activos.length) return;
    l.discardActiveObject();
    l.remove(...activos);
    l.requestRenderAll();
  }

  async duplicarSeleccion(pieza: Pieza): Promise<void> {
    const l = this.lienzos[pieza];
    const obj = l.getActiveObject();
    if (!obj || esRolJugador(obj.rol) || obj.rol === "escudo") return;
    const copia = await obj.clone(["rol"]);
    copia.set({ left: (obj.left ?? 0) + 24, top: (obj.top ?? 0) + 24 });
    this.agregar(pieza, copia);
  }

  deseleccionar(): void {
    for (const p of PIEZAS) {
      this.lienzos[p].discardActiveObject();
      this.lienzos[p].requestRenderAll();
    }
  }

  /** Imágenes cargadas como data URL (diseño hecho sin cuenta), para subirlas al guardar. */
  imagenesLocales(): { pieza: Pieza; imagen: FabricImage }[] {
    const r: { pieza: Pieza; imagen: FabricImage }[] = [];
    for (const p of PIEZAS) {
      for (const o of this.lienzos[p].getObjects()) if (o instanceof FabricImage && o.getSrc().startsWith("data:")) r.push({ pieza: p, imagen: o });
    }
    return r;
  }

  async reemplazarFuente(imagen: FabricImage, url: string): Promise<void> {
    this.silenciar++;
    try {
      const { scaleX, scaleY, width, height } = imagen;
      await imagen.setSrc(url, { crossOrigin: "anonymous" });
      imagen.set({ scaleX: (scaleX * width) / (imagen.width || width), scaleY: (scaleY * height) / (imagen.height || height) });
    } finally {
      this.silenciar--;
    }
  }

  destruir(): void {
    for (const p of PIEZAS) void this.lienzos[p].dispose();
  }
}
