"use client";

import DOMPurify from "dompurify";
import type { FabricObject } from "fabric";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { compartirDiseno, crearEquipo, guardarDiseno, registrarTipografia } from "@/app/acciones/disenos";
import { Aviso } from "@/components/ui";
import { coincideFirma, mimeDeArchivo, validarArchivo } from "@/lib/archivos";
import { formatoPesos } from "@/lib/formato";
import { Historial } from "@/lib/disenador/historial";
import { PIEZAS_LIENZO, area, leerAreas, posicionSponsor, type Areas, type PosicionSponsor } from "@/lib/disenador/layout";
import { MotorEditor, cargarFuente, configurarFuenteDefecto } from "@/lib/disenador/motor";
import { blobADataUrl, previewPlano } from "@/lib/disenador/previews";
import { dataUrlABlob, subirArchivo } from "@/lib/disenador/subir";
import { PIEZAS, esEstadoEditor, estadoVacio, normalizarEstado, type EstadoEditor, type FuenteUsuario, type Pieza } from "@/lib/disenador/tipos";
import { precioConjunto, type TablaAdicionales } from "@/lib/precios";
import type { Cuello, Manga, PlantillaDiseno, TipoDiseno, VariantePrenda } from "@/lib/tipos";
import { PanelBase, PanelCapas, PanelElementos, PanelJugador, PanelLibre, PanelSeleccion } from "./paneles";
import { soportaWebGL, type Api3D, type ModoVista } from "./vista-3d";

const Vista3D = dynamic(() => import("./vista-3d"), { ssr: false, loading: () => <p className="p-4 text-sm text-slate-500">Cargando vista 3D…</p> });

const CLAVE_LOCAL = "reetech:disenador";
const MODELO_MANIQUI = "/modelos/maniqui.glb";

export type AccionPendiente = "guardar" | "compartir" | "lista";

export interface CatalogoDisenador {
  plantillas: PlantillaDiseno[];
  variantes: VariantePrenda[];
  adicionales: TablaAdicionales;
  precioTelaMinimo: number | null;
  /** Archivo de la tipografía por defecto (null = la incluida en el sitio). */
  fuenteDefectoUrl: string | null;
}

export interface ContextoDisenador {
  conSesion: boolean;
  equipos: { id: string; nombre: string }[];
  equipoInicial: string | null;
  disenosIniciales: Partial<Record<TipoDiseno, { id: string; estado: unknown }>>;
  tipoInicial: TipoDiseno;
  pedidoEnCurso: number | null;
  accion: AccionPendiente | null;
  fuentesUsuario: FuenteUsuario[];
  soloLectura?: boolean;
  nombreEquipo?: string;
}

interface Local {
  equipoId: string | null;
  tipo: TipoDiseno;
  borradores: Partial<Record<TipoDiseno, EstadoEditor>>;
}

function leerLocal(): Local | null {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_LOCAL) ?? "null");
    if (!v || typeof v !== "object" || !v.borradores) return null;
    const borradores: Local["borradores"] = {};
    for (const t of ["jugador", "arquero"] as TipoDiseno[]) if (esEstadoEditor(v.borradores[t])) borradores[t] = normalizarEstado(v.borradores[t]);
    return Object.keys(borradores).length ? { equipoId: v.equipoId ?? null, tipo: v.tipo === "arquero" ? "arquero" : "jugador", borradores } : null;
  } catch {
    return null;
  }
}

const cacheSvg = new Map<string, Promise<string>>();
function traerSvg(url: string): Promise<string> {
  if (!cacheSvg.has(url)) cacheSvg.set(url, fetch(url).then((r) => (r.ok ? r.text() : Promise.reject(new Error("No se pudo cargar la plantilla")))));
  return cacheSvg.get(url)!;
}

/** Sanea un SVG subido y le asegura un tamaño para poder rasterizarlo. */
function sanearSvg(texto: string): string | null {
  const limpio = DOMPurify.sanitize(texto, { USE_PROFILES: { svg: true, svgFilters: true } });
  const doc = new DOMParser().parseFromString(limpio, "image/svg+xml");
  const svg = doc.documentElement;
  if (!svg || svg.tagName.toLowerCase() !== "svg") return null;
  if (!svg.getAttribute("width") || !svg.getAttribute("height") || svg.getAttribute("width")?.includes("%")) {
    const vb = (svg.getAttribute("viewBox") ?? "0 0 1000 1000").split(/[\s,]+/).map(Number);
    const [w, h] = [vb[2] || 1000, vb[3] || 1000];
    const escala = 1000 / Math.max(w, h);
    svg.setAttribute("width", String(Math.round(w * escala)));
    svg.setAttribute("height", String(Math.round(h * escala)));
  }
  return new XMLSerializer().serializeToString(svg);
}

async function reducirImagen(archivo: File, max: number): Promise<{ dataUrl: string; ancho: number; alto: number }> {
  const bmp = await createImageBitmap(archivo);
  const escala = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * escala);
  c.height = Math.round(bmp.height * escala);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return { dataUrl: c.toDataURL(archivo.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.92), ancho: bmp.width, alto: bmp.height };
}

type Pestana = "base" | "elementos" | "jugador" | "libre" | "capas";
const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: "base", texto: "Base" },
  { id: "elementos", texto: "Escudo y textos" },
  { id: "jugador", texto: "Número y nombre" },
  { id: "libre", texto: "Diseño libre" },
  { id: "capas", texto: "Capas" },
];

export default function Disenador({ catalogo, contexto }: { catalogo: CatalogoDisenador; contexto: ContextoDisenador }) {
  const router = useRouter();
  const soloLectura = !!contexto.soloLectura;
  const contenedores = useRef<Record<Pieza, HTMLDivElement | null>>({ camiseta: null, short: null });
  const [motor, setMotor] = useState<MotorEditor | null>(null);
  const [estado, setEstado] = useState<EstadoEditor>(() => estadoVacio(contexto.tipoInicial));
  const estadoRef = useRef(estado);
  const [tipo, setTipo] = useState<TipoDiseno>(contexto.tipoInicial);
  const tipoRef = useRef(tipo);
  const borradores = useRef<Partial<Record<TipoDiseno, EstadoEditor>>>({});
  const sucio = useRef<Record<TipoDiseno, boolean>>({ jugador: false, arquero: false });
  const [equipoId, setEquipoId] = useState<string | null>(contexto.equipoInicial);
  const equipoRef = useRef(equipoId);
  // Últimos valores para callbacks imperativos (Fabric, temporizadores): se actualizan antes de los efectos.
  useLayoutEffect(() => {
    estadoRef.current = estado;
    tipoRef.current = tipo;
    equipoRef.current = equipoId;
  });
  const [equipos, setEquipos] = useState(contexto.equipos);
  const [pieza, setPieza] = useState<Pieza>("camiseta");
  const [pestana, setPestana] = useState<Pestana>("base");
  const [vistaMovil, setVistaMovil] = useState<"2d" | "3d">("3d");
  const [modo3d, setModo3d] = useState<ModoVista>("conjunto");
  // El diseñador se carga solo en el navegador (ssr: false), así que se puede detectar WebGL al iniciar.
  const [webgl] = useState(soportaWebGL);
  const [imagenFija, setImagenFija] = useState<string | null>(null);
  const [seleccion, setSeleccion] = useState<{ objeto: FabricObject; pieza: Pieza } | null>(null);
  const [version, setVersion] = useState(0);
  const [mensaje, setMensaje] = useState<{ tipo: "info" | "error" | "exito" | "alerta"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [modal, setModal] = useState<null | { tipo: "equipo"; accion: AccionPendiente } | { tipo: "compartir"; url: string }>(null);
  const [retomado, setRetomado] = useState(false);
  const [guias, setGuias] = useState(true);
  const [areas, setAreas] = useState<Areas>({});
  const [cargado, setCargado] = useState(false);
  const [fuentesExtra, setFuentesExtra] = useState<FuenteUsuario[]>([]);
  const historial = useRef(new Historial());
  const [puede, setPuede] = useState({ deshacer: false, rehacer: false });
  const leerHistorial = useCallback(() => setPuede({ deshacer: historial.current.puedeDeshacer, rehacer: historial.current.puedeRehacer }), []);
  const api3d = useRef<Api3D | null>(null);
  const plantillaAplicada = useRef<string | null | undefined>(undefined);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const avisoCuota = useRef(false);
  const accionEjecutada = useRef(false);

  const fuentes = useMemo(() => {
    const todas = [...contexto.fuentesUsuario, ...estado.fuentes, ...fuentesExtra];
    return todas.filter((f, i) => todas.findIndex((x) => x.nombre === f.nombre) === i);
  }, [contexto.fuentesUsuario, estado.fuentes, fuentesExtra]);

  const varianteCamiseta = catalogo.variantes.find((v) => v.prenda === "camiseta" && v.cuello === estado.cuello && v.manga === estado.manga && v.activa);
  const varianteShort = catalogo.variantes.find((v) => v.prenda === "short" && v.activa);
  const precio =
    catalogo.precioTelaMinimo !== null ? precioConjunto(catalogo.precioTelaMinimo, catalogo.adicionales, { cuello: estado.cuello, manga: estado.manga }) : null;

  // ---------------------------------------------------------------------------
  // Estado, guardado local e historial
  // ---------------------------------------------------------------------------
  const construirEstado = useCallback((): EstadoEditor => {
    const meta = estadoRef.current;
    return { ...meta, tipo: tipoRef.current, fuentes: meta.fuentes, lienzos: motor ? motor.exportar() : meta.lienzos };
  }, [motor]);

  const guardarLocal = useCallback(() => {
    if (soloLectura || !motor) return;
    borradores.current[tipoRef.current] = construirEstado();
    try {
      localStorage.setItem(CLAVE_LOCAL, JSON.stringify({ equipoId: equipoRef.current, tipo: tipoRef.current, borradores: borradores.current }));
    } catch {
      if (!avisoCuota.current) {
        avisoCuota.current = true;
        setMensaje({ tipo: "alerta", texto: "El diseño es muy pesado para guardarlo en este navegador. Ingresá para guardarlo en tu cuenta." });
      }
    }
  }, [construirEstado, motor, soloLectura]);

  const alCambiar = useCallback(() => {
    if (!cargado) return;
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => {
      if (!motor) return;
      const actual = construirEstado();
      historial.current.registrar(JSON.stringify(actual));
      leerHistorial();
      sucio.current[tipoRef.current] = true;
      guardarLocal();
      setVersion((v) => v + 1);
    }, 350);
  }, [cargado, motor, construirEstado, guardarLocal, leerHistorial]);

  const cambiarEstado = useCallback((cambios: Partial<EstadoEditor>) => setEstado((e) => ({ ...e, ...cambios })), []);

  // ---------------------------------------------------------------------------
  // Inicialización de los lienzos
  // ---------------------------------------------------------------------------
  const fuenteDefectoUrl = catalogo.fuenteDefectoUrl;
  useEffect(() => {
    // Fabric reemplaza el <canvas>, así que se crean a mano dentro de cada contenedor.
    const nodos = { ...contenedores.current };
    const elementos = {} as Record<Pieza, HTMLCanvasElement>;
    for (const p of PIEZAS) {
      const el = document.createElement("canvas");
      nodos[p]!.appendChild(el);
      elementos[p] = el;
    }
    configurarFuenteDefecto(fuenteDefectoUrl);
    const m = new MotorEditor(elementos);
    // Crear el motor es sincronizar con un sistema externo (Fabric): se guarda una sola vez al montar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMotor(m);
    return () => {
      m.destruir();
      for (const p of PIEZAS) nodos[p]?.replaceChildren();
    };
  }, [fuenteDefectoUrl]);

  useEffect(() => {
    if (!motor) return;
    // El motor es un objeto imperativo (Fabric), no estado de React: se le conectan los callbacks.
    // eslint-disable-next-line react-hooks/immutability
    motor.onCambio = alCambiar;
    motor.onSeleccion = (objeto, p) => {
      setSeleccion(objeto ? { objeto, pieza: p } : null);
      if (objeto) setVersion((v) => v + 1);
    };
  }, [motor, alCambiar]);

  const estadoInicialPorDefecto = useCallback(
    (t: TipoDiseno): EstadoEditor => {
      const plantilla = catalogo.plantillas[0];
      const variante = catalogo.variantes.find((v) => v.prenda === "camiseta" && v.activa);
      return estadoVacio(t, {
        plantillaId: plantilla?.id ?? null,
        colores: Object.fromEntries((plantilla?.zonas_color ?? []).map((z) => [z.id, z.color])),
        cuello: variante?.cuello ?? "v",
        manga: variante?.manga ?? "corta",
      });
    },
    [catalogo.plantillas, catalogo.variantes],
  );

  const cargarDiseno = useCallback(
    async (e: EstadoEditor) => {
      if (!motor) return;
      const n = normalizarEstado(e);
      const disponible = catalogo.variantes.some((v) => v.prenda === "camiseta" && v.cuello === n.cuello && v.manga === n.manga && v.activa);
      if (!disponible) {
        const v = catalogo.variantes.find((x) => x.prenda === "camiseta" && x.activa);
        if (v?.cuello && v.manga) Object.assign(n, { cuello: v.cuello, manga: v.manga });
      }
      const plantilla = catalogo.plantillas.find((p) => p.id === n.plantillaId);
      plantillaAplicada.current = n.plantillaId;
      await motor.aplicarPlantilla(plantilla ? await traerSvg(plantilla.svg_url).catch(() => null) : null, n.colores);
      await motor.cargarObjetos(n.lienzos, n.fuentes);
      estadoRef.current = n;
      setEstado(n);
      historial.current.reiniciar(JSON.stringify({ ...n, lienzos: motor.exportar() }));
      leerHistorial();
      setVersion((v) => v + 1);
    },
    [motor, catalogo.variantes, catalogo.plantillas, leerHistorial],
  );

  // Carga inicial: diseño de la cuenta, o el guardado en el navegador, o uno nuevo.
  useEffect(() => {
    if (!motor || cargado) return;
    (async () => {
      const desdeBase = (t: TipoDiseno) => {
        const d = contexto.disenosIniciales[t];
        return d && esEstadoEditor(d.estado) ? normalizarEstado({ ...d.estado, tipo: t }) : null;
      };
      const local = soloLectura ? null : leerLocal();
      let inicial: EstadoEditor;
      const usarBase = soloLectura || (contexto.equipoInicial && !contexto.accion && (desdeBase("jugador") || desdeBase("arquero")));
      if (usarBase) {
        for (const t of ["jugador", "arquero"] as TipoDiseno[]) {
          const d = desdeBase(t);
          if (d) borradores.current[t] = d;
        }
        inicial = borradores.current[contexto.tipoInicial] ?? estadoInicialPorDefecto(contexto.tipoInicial);
      } else if (local) {
        borradores.current = local.borradores;
        const t = contexto.accion ? local.tipo : contexto.tipoInicial;
        inicial = local.borradores[t] ?? local.borradores[local.tipo]!;
        setTipo(inicial.tipo);
        tipoRef.current = inicial.tipo;
        if (!contexto.equipoInicial && local.equipoId && contexto.equipos.some((e) => e.id === local.equipoId)) setEquipoId(local.equipoId);
        if (!contexto.accion) setRetomado(true);
        sucio.current = { jugador: !!local.borradores.jugador, arquero: !!local.borradores.arquero };
      } else {
        inicial = estadoInicialPorDefecto(contexto.tipoInicial);
      }
      await cargarDiseno(inicial);
      if (soloLectura) motor.deseleccionar();
      setCargado(true);
    })().catch((e) => {
      console.error(e);
      setMensaje({ tipo: "error", texto: "No pudimos cargar el diseñador. Recargá la página." });
    });
  }, [motor, cargado, contexto, soloLectura, cargarDiseno, estadoInicialPorDefecto]);

  // Solo lectura: nada se puede seleccionar ni mover.
  useEffect(() => {
    if (!motor || !soloLectura || !cargado) return;
    for (const p of PIEZAS) {
      const l = motor.lienzos[p];
      // eslint-disable-next-line react-hooks/immutability -- lienzo de Fabric (objeto externo)
      l.selection = false;
      for (const o of l.getObjects()) o.set({ selectable: false, evented: false });
      l.requestRenderAll();
    }
  }, [motor, soloLectura, cargado]);

  // Plantilla de fondo.
  useEffect(() => {
    if (!motor || !cargado || plantillaAplicada.current === estado.plantillaId) return;
    plantillaAplicada.current = estado.plantillaId;
    const plantilla = catalogo.plantillas.find((p) => p.id === estado.plantillaId);
    (plantilla ? traerSvg(plantilla.svg_url) : Promise.resolve(null))
      .then((svg) => motor.aplicarPlantilla(svg, estadoRef.current.colores))
      .then(alCambiar)
      .catch(() => setMensaje({ tipo: "error", texto: "No pudimos cargar la plantilla." }));
  }, [motor, cargado, estado.plantillaId, catalogo.plantillas, alCambiar]);

  // Colores de las zonas.
  useEffect(() => {
    if (!motor || !cargado) return;
    motor.setColores(estado.colores);
    alCambiar();
  }, [motor, cargado, estado.colores, alCambiar]);

  // Áreas de estampado de las plantillas UV.
  useEffect(() => {
    const urls = [varianteCamiseta?.plantilla_uv_url, varianteShort?.plantilla_uv_url].filter((u): u is string => !!u);
    Promise.all(urls.map((u) => traerSvg(u).then(leerAreas).catch(() => ({}))))
      .then((lista) => setAreas(Object.assign({}, ...lista)))
      .catch(() => undefined);
  }, [varianteCamiseta?.plantilla_uv_url, varianteShort?.plantilla_uv_url]);

  // Número y nombre del jugador de ejemplo.
  const fuenteUrl = (nombre: string) => fuentes.find((f) => f.nombre === nombre)?.url;
  useEffect(() => {
    if (!motor || !cargado || soloLectura) return;
    void motor.sincronizarJugador(estado.muestra, { ...estado.estiloJugador, fuenteUrl: fuenteUrl(estado.estiloJugador.fuente) }, estado.posiciones, areas);
    alCambiar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motor, cargado, estado.muestra, estado.estiloJugador, estado.posiciones, areas]);

  // Cambio de variante (cuello/manga) también se guarda.
  useEffect(() => {
    if (cargado) alCambiar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.cuello, estado.manga]);

  // Imagen fija cuando no hay WebGL.
  useEffect(() => {
    if (!motor || !cargado || webgl) return;
    previewPlano(motor, "frente", true).then((b) => (b ? blobADataUrl(b).then(setImagenFija) : null));
  }, [motor, cargado, webgl, version]);

  // ---------------------------------------------------------------------------
  // Deshacer / rehacer
  // ---------------------------------------------------------------------------
  const restaurar = useCallback(
    async (s: string | null) => {
      if (!s || !motor) return;
      const e = JSON.parse(s) as EstadoEditor;
      await motor.cargarObjetos(e.lienzos, e.fuentes);
      estadoRef.current = e;
      setEstado(e);
      guardarLocal();
      setVersion((v) => v + 1);
    },
    [motor, guardarLocal],
  );
  const deshacer = useCallback(() => {
    const s = historial.current.deshacer();
    leerHistorial();
    void restaurar(s);
  }, [restaurar, leerHistorial]);
  const rehacer = useCallback(() => {
    const s = historial.current.rehacer();
    leerHistorial();
    void restaurar(s);
  }, [restaurar, leerHistorial]);

  useEffect(() => {
    if (soloLectura) return;
    const tecla = (e: KeyboardEvent) => {
      const destino = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(destino.tagName) || destino.isContentEditable) return;
      const editando = motor?.lienzos[pieza].getActiveObject() as { isEditing?: boolean } | undefined;
      if (editando?.isEditing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) rehacer();
        else deshacer();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        rehacer();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (motor?.lienzos[pieza].getActiveObject()) {
          e.preventDefault();
          motor.eliminarSeleccion(pieza);
        }
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [motor, pieza, deshacer, rehacer, soloLectura]);

  // ---------------------------------------------------------------------------
  // Jugador / arquero
  // ---------------------------------------------------------------------------
  async function cambiarTipo(nuevo: TipoDiseno) {
    if (!motor || nuevo === tipo) return;
    borradores.current[tipo] = construirEstado();
    let siguiente = borradores.current[nuevo];
    if (!siguiente) {
      siguiente = { ...construirEstado(), tipo: nuevo };
      setMensaje({ tipo: "info", texto: "Arrancamos el diseño de arquero con una copia del de jugador: cambiale los colores para diferenciarlo." });
    }
    setTipo(nuevo);
    tipoRef.current = nuevo;
    setSeleccion(null);
    await cargarDiseno(siguiente);
    guardarLocal();
  }

  // ---------------------------------------------------------------------------
  // Elementos
  // ---------------------------------------------------------------------------
  async function prepararImagen(archivo: File): Promise<string | null> {
    const error = validarArchivo(archivo, "imagen");
    if (error) {
      setMensaje({ tipo: "error", texto: error });
      return null;
    }
    const mime = mimeDeArchivo(archivo.name)!;
    const cabecera = new Uint8Array(await archivo.slice(0, 512).arrayBuffer());
    if (!coincideFirma(cabecera, mime)) {
      setMensaje({ tipo: "error", texto: "El archivo no es una imagen PNG, JPG o SVG válida." });
      return null;
    }
    let blob: Blob = archivo;
    let dataUrl: string;
    if (mime === "image/svg+xml") {
      const svg = sanearSvg(await archivo.text());
      if (!svg) {
        setMensaje({ tipo: "error", texto: "No pudimos leer el SVG." });
        return null;
      }
      blob = new Blob([svg], { type: mime });
      dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } else {
      const r = await reducirImagen(archivo, 1600);
      dataUrl = r.dataUrl;
      if (Math.max(r.ancho, r.alto) < 500) {
        setMensaje({ tipo: "alerta", texto: `La imagen es chica (${r.ancho}×${r.alto} px): puede verse pixelada al estampar. Si tenés una versión más grande o en SVG, mejor.` });
      }
    }
    if (!contexto.conSesion) return dataUrl;
    try {
      const { url } = await subirArchivo(blob, mime, "recurso");
      return url ?? dataUrl;
    } catch (e) {
      setMensaje({ tipo: "alerta", texto: `${(e as Error).message} La imagen queda solo en este navegador por ahora.` });
      return dataUrl;
    }
  }

  async function agregarEscudo(archivo: File) {
    if (!motor) return;
    setOcupado("Cargando escudo…");
    try {
      const url = await prepararImagen(archivo);
      if (url) {
        await motor.agregarImagen("camiseta", url, area(areas, "escudo"), "escudo");
        setPieza("camiseta");
        setVistaMovil("2d");
      }
    } finally {
      setOcupado(null);
    }
  }

  async function agregarSponsor(archivo: File, pos: PosicionSponsor) {
    if (!motor) return;
    setOcupado("Cargando logo…");
    try {
      const url = await prepararImagen(archivo);
      if (url) {
        const destino = posicionSponsor(pos, areas);
        await motor.agregarImagen(destino.pieza, url, destino.rect, "sponsor");
        setPieza(destino.pieza);
        setVistaMovil("2d");
      }
    } finally {
      setOcupado(null);
    }
  }

  async function agregarTexto(t: { texto: string; color: string; contorno: string; grosorContorno: number; fuente: string; pieza: Pieza; lugar: "frente" | "espalda" }) {
    if (!motor) return;
    const base = t.pieza === "camiseta" ? PIEZAS_LIENZO.camiseta[t.lugar] : PIEZAS_LIENZO.short.frente;
    const rect = { x: base.x + base.w * 0.1, y: base.y + base.h * (t.lugar === "espalda" ? 0.62 : 0.6), w: base.w * 0.8, h: base.h * 0.1 };
    await motor.agregarTexto(t.pieza, t.texto, { ...t, fuenteUrl: fuenteUrl(t.fuente) }, rect);
    setPieza(t.pieza);
    setVistaMovil("2d");
  }

  async function subirTipografia(archivo: File) {
    const error = validarArchivo(archivo, "tipografia");
    if (error) return setMensaje({ tipo: "error", texto: error });
    const mime = mimeDeArchivo(archivo.name)!;
    if (!coincideFirma(new Uint8Array(await archivo.slice(0, 16).arrayBuffer()), mime)) {
      return setMensaje({ tipo: "error", texto: "El archivo no es una tipografía TTF, OTF o WOFF válida." });
    }
    setOcupado("Subiendo tipografía…");
    try {
      const { ruta } = await subirArchivo(archivo, mime, "recurso");
      const etiqueta = archivo.name.replace(/\.[^.]+$/, "").slice(0, 60);
      const r = await registrarTipografia(etiqueta, ruta);
      if (!r.ok) return setMensaje({ tipo: "error", texto: r.error });
      const fuente: FuenteUsuario = { nombre: `usr_${r.id.replace(/-/g, "").slice(0, 12)}`, etiqueta, url: r.url };
      await cargarFuente(fuente.nombre, fuente.url);
      setFuentesExtra((f) => [...f, fuente]);
      cambiarEstado({ fuentes: [...estadoRef.current.fuentes, fuente] });
      setMensaje({ tipo: "exito", texto: `Tipografía “${etiqueta}” lista: elegila en textos o en número y nombre.` });
    } catch (e) {
      setMensaje({ tipo: "error", texto: (e as Error).message });
    } finally {
      setOcupado(null);
    }
  }

  // ---------------------------------------------------------------------------
  // Guardar, compartir y continuar (requieren sesión)
  // ---------------------------------------------------------------------------
  async function capturar(v: "frente" | "espalda", conMarca: boolean): Promise<Blob | null> {
    if (!motor) return null;
    if (webgl && api3d.current) {
      motor.usarMarcaAgua(conMarca);
      try {
        return await api3d.current.capturar(v);
      } finally {
        motor.usarMarcaAgua(true);
      }
    }
    return previewPlano(motor, v, conMarca);
  }

  async function guardarActual(eqId: string, confirmar = false): Promise<string | null> {
    if (!motor) return null;
    motor.deseleccionar();
    for (const { imagen } of motor.imagenesLocales()) {
      const { blob, mime } = dataUrlABlob(imagen.getSrc());
      const { url } = await subirArchivo(blob, mime, "recurso");
      if (url) await motor.reemplazarFuente(imagen, url);
    }
    const previews: Record<string, string> = {};
    for (const v of ["frente", "espalda"] as const) {
      const conMarca = await capturar(v, true);
      if (conMarca) previews[v] = (await subirArchivo(conMarca, "image/png", "preview")).ruta;
      const limpia = await capturar(v, false);
      if (limpia) previews[`${v}_limpia`] = (await subirArchivo(limpia, "image/png", "preview_limpia")).ruta;
    }
    const t = tipoRef.current;
    let r = await guardarDiseno({ equipoId: eqId, tipo: t, estado: construirEstado(), previews, confirmarRevision: confirmar });
    if (!r.ok && r.requiereConfirmacion) {
      if (!window.confirm(`${r.error}\n\n¿Guardar igual?`)) return null;
      r = await guardarDiseno({ equipoId: eqId, tipo: t, estado: construirEstado(), previews, confirmarRevision: true });
    }
    if (!r.ok) {
      setMensaje({ tipo: "error", texto: r.error });
      return null;
    }
    sucio.current[t] = false;
    if (r.volvioARevision) setMensaje({ tipo: "info", texto: `Guardamos el diseño y el pedido #${r.volvioARevision} volvió a revisión.` });
    guardarLocal();
    return r.disenoId;
  }

  /** Guarda el diseño actual y, si el otro tipo tiene cambios sin guardar, también. */
  async function guardarTodo(eqId: string): Promise<string | null> {
    const actual = tipoRef.current;
    const otro: TipoDiseno = actual === "jugador" ? "arquero" : "jugador";
    const id = await guardarActual(eqId);
    if (!id) return null;
    if (borradores.current[otro] && sucio.current[otro]) {
      borradores.current[actual] = construirEstado();
      setTipo(otro);
      tipoRef.current = otro;
      await cargarDiseno(borradores.current[otro]!);
      await guardarActual(eqId);
      setTipo(actual);
      tipoRef.current = actual;
      await cargarDiseno(borradores.current[actual]!);
    }
    return id;
  }

  const ejecutarAccion = useCallback(
    async (accion: AccionPendiente, eqId = equipoRef.current) => {
      if (!contexto.conSesion) {
        guardarLocal();
        router.push(`/ingresar?next=${encodeURIComponent(`/disenar?accion=${accion}`)}`);
        return;
      }
      if (!eqId) {
        setModal({ tipo: "equipo", accion });
        return;
      }
      setOcupado("Guardando el diseño…");
      setMensaje(null);
      try {
        const id = await guardarTodo(eqId);
        if (!id) return;
        if (accion === "guardar") setMensaje((m) => m ?? { tipo: "exito", texto: "Diseño guardado en tu cuenta." });
        if (accion === "compartir") {
          const r = await compartirDiseno(id);
          if (r.ok) setModal({ tipo: "compartir", url: `${window.location.origin}/d/${r.codigo}` });
          else setMensaje({ tipo: "error", texto: r.error });
        }
        if (accion === "lista") router.push(`/pedido/nuevo?equipo=${eqId}`);
      } catch (e) {
        setMensaje({ tipo: "error", texto: (e as Error).message || "No se pudo guardar el diseño." });
      } finally {
        setOcupado(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contexto.conSesion, guardarLocal, router],
  );

  // Acción elegida antes de iniciar sesión: se retoma al volver.
  useEffect(() => {
    if (!cargado || !contexto.accion || accionEjecutada.current || !contexto.conSesion) return;
    accionEjecutada.current = true;
    const t = setTimeout(() => void ejecutarAccion(contexto.accion!), 600);
    router.replace("/disenar", { scroll: false });
    return () => clearTimeout(t);
  }, [cargado, contexto.accion, contexto.conSesion, ejecutarAccion, router]);

  async function elegirEquipo(eqId: string, accion: AccionPendiente) {
    setEquipoId(eqId);
    equipoRef.current = eqId;
    setModal(null);
    await ejecutarAccion(accion, eqId);
  }

  async function empezarDeNuevo() {
    if (!window.confirm("¿Descartar el diseño guardado en este navegador y empezar uno nuevo?")) return;
    borradores.current = {};
    localStorage.removeItem(CLAVE_LOCAL);
    setRetomado(false);
    await cargarDiseno(estadoInicialPorDefecto(tipo));
  }

  // "version" fuerza a releer las capas del motor (que cambia por fuera de React).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const capas = useMemo(() => (motor && cargado ? motor.capas(pieza) : []), [motor, cargado, pieza, version]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const uvActual = pieza === "camiseta" ? varianteCamiseta?.plantilla_uv_url : varianteShort?.plantilla_uv_url;
  const piezaBotones = (
    <div className="flex gap-1 rounded-[3px] bg-slate-100 p-1" role="tablist" aria-label="Pieza del lienzo">
      {PIEZAS.map((p) => (
        <button key={p} type="button" role="tab" aria-selected={pieza === p} onClick={() => setPieza(p)} className={`btn btn-chico flex-1 ${pieza === p ? "bg-white shadow" : ""}`}>
          {p === "camiseta" ? "Camiseta" : "Short"}
        </button>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1440px] px-3 py-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {soloLectura ? (
          <h1 className="titulo mr-auto text-xl">
            Diseño compartido{contexto.nombreEquipo ? ` · ${contexto.nombreEquipo}` : ""}
          </h1>
        ) : (
          <>
            <div className="flex gap-1 rounded-[3px] bg-slate-200 p-1" role="tablist" aria-label="Conjunto">
              {(["jugador", "arquero"] as TipoDiseno[]).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={tipo === t} onClick={() => void cambiarTipo(t)} className={`btn btn-chico ${tipo === t ? "bg-white shadow" : ""}`}>
                  {t === "jugador" ? "Jugador" : "Arquero"}
                </button>
              ))}
            </div>
            {precio !== null && (
              <p className="text-sm">
                <span className="text-slate-500">Por conjunto desde</span> <strong>{formatoPesos(precio)}</strong>
              </p>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <button type="button" className="btn btn-secundario btn-chico" onClick={deshacer} disabled={!puede.deshacer} aria-label="Deshacer">
                ↶ Deshacer
              </button>
              <button type="button" className="btn btn-secundario btn-chico" onClick={rehacer} disabled={!puede.rehacer} aria-label="Rehacer">
                ↷ Rehacer
              </button>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => void ejecutarAccion("guardar")} disabled={!!ocupado || !cargado}>
                Guardar
              </button>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => void ejecutarAccion("compartir")} disabled={!!ocupado || !cargado}>
                Compartir
              </button>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => void ejecutarAccion("lista")} disabled={!!ocupado || !cargado}>
                Exportar PDF
              </button>
              <button type="button" className="btn btn-primario btn-chico" onClick={() => void ejecutarAccion("lista")} disabled={!!ocupado || !cargado}>
                Continuar con la lista →
              </button>
            </div>
          </>
        )}
      </div>

      <div className="mb-3 space-y-2">
        {contexto.pedidoEnCurso && !soloLectura && (
          <Aviso tipo="alerta">
            Este diseño está en el pedido #{contexto.pedidoEnCurso}, que está en revisión o esperando el pago. Si lo cambiás y lo guardás, el pedido vuelve a revisión.
          </Aviso>
        )}
        {retomado && (
          <Aviso>
            Retomamos el diseño que tenías guardado en este navegador.{" "}
            <button type="button" className="font-semibold underline" onClick={() => void empezarDeNuevo()}>
              Empezar uno nuevo
            </button>
          </Aviso>
        )}
        {mensaje && (
          <Aviso tipo={mensaje.tipo}>
            <span>{mensaje.texto}</span>{" "}
            <button type="button" className="ml-2 underline" onClick={() => setMensaje(null)}>
              Cerrar
            </button>
          </Aviso>
        )}
        {ocupado && <Aviso>{ocupado}</Aviso>}
      </div>

      <div className="mb-2 flex gap-1 rounded-[3px] bg-slate-100 p-1 lg:hidden" role="tablist" aria-label="Vista">
        {(["3d", "2d"] as const).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={vistaMovil === v} onClick={() => setVistaMovil(v)} className={`btn btn-chico flex-1 ${vistaMovil === v ? "bg-white shadow" : ""}`}>
            {v === "3d" ? "Vista 3D" : "Plantilla 2D"}
          </button>
        ))}
      </div>

      <div className={`grid gap-4 ${soloLectura ? "lg:grid-cols-2" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_340px]"}`}>
        {/* Lienzo 2D */}
        <div className={`${vistaMovil === "2d" ? "" : "hidden"} space-y-2 lg:block`}>
          <div className="flex items-center gap-2">
            {piezaBotones}
            <label className="flex shrink-0 items-center gap-1 text-xs text-slate-600">
              <input type="checkbox" checked={guias} onChange={(e) => setGuias(e.target.checked)} /> Guías
            </label>
          </div>
          <div className="protegido relative aspect-square w-full overflow-hidden rounded-[3px] border border-slate-200 bg-white shadow-sm" onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}>
            {PIEZAS.map((p) => (
              <div key={p} ref={(el) => void (contenedores.current[p] = el)} className={`absolute inset-0 ${pieza === p ? "" : "invisible"}`} />
            ))}
            {guias && uvActual && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={uvActual} alt="" className="pointer-events-none absolute inset-0 h-full w-full opacity-70" draggable={false} />
            )}
            <div className="marca-agua" aria-hidden />
          </div>
          {!soloLectura && (
            <p className="text-xs text-slate-500">
              Plantilla plana de {pieza === "camiseta" ? "la camiseta (frente, espalda, mangas)" : "el short (frente y espalda)"}. Tocá un elemento para moverlo, escalarlo o rotarlo.
            </p>
          )}
        </div>

        {/* Vista 3D */}
        <div className={`${vistaMovil === "3d" ? "" : "hidden"} space-y-2 lg:block`}>
          <div className="flex flex-wrap gap-1">
            {(["conjunto", "camiseta", "short"] as ModoVista[]).map((m) => (
              <button key={m} type="button" onClick={() => setModo3d(m)} aria-pressed={modo3d === m} className={`btn btn-chico ${modo3d === m ? "btn-oscuro" : "btn-secundario"}`}>
                {m === "conjunto" ? "Conjunto" : m === "camiseta" ? "Camiseta" : "Short"}
              </button>
            ))}
            <span className="mx-1 w-px bg-slate-300" />
            {(["frente", "espalda", "costado"] as const).map((v) => (
              <button key={v} type="button" onClick={() => api3d.current?.vista(v)} className="btn btn-secundario btn-chico capitalize" disabled={!webgl}>
                {v}
              </button>
            ))}
          </div>
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[3px] border border-slate-200 bg-gradient-to-b from-slate-100 to-slate-300 lg:aspect-auto lg:h-[calc(100%-2.75rem)] lg:min-h-[480px]">
            {webgl && varianteCamiseta?.modelo_url && varianteShort?.modelo_url ? (
              <Vista3D motor={motor} modeloCamiseta={varianteCamiseta.modelo_url} modeloShort={varianteShort.modelo_url} modeloManiqui={MODELO_MANIQUI} modo={modo3d} apiRef={api3d} />
            ) : (
              <div className="protegido flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-slate-600" onContextMenu={(e) => e.preventDefault()}>
                {!webgl && <p>Tu navegador no muestra 3D. Te mostramos una imagen fija del conjunto.</p>}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {imagenFija && <img src={imagenFija} alt="Vista del conjunto" className="max-h-[90%] rounded" draggable={false} />}
                {webgl && <p>No hay un modelo 3D cargado para esta variante.</p>}
              </div>
            )}
          </div>
        </div>

        {/* Paneles */}
        {!soloLectura && (
          <aside className="tarjeta space-y-4 p-3 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Herramientas">
              {PESTANAS.map((p) => (
                <button key={p.id} type="button" role="tab" aria-selected={pestana === p.id} onClick={() => setPestana(p.id)} className={`btn btn-chico ${pestana === p.id ? "btn-oscuro" : "btn-secundario"}`}>
                  {p.texto}
                </button>
              ))}
            </div>
            {seleccion && motor && (
              <PanelSeleccion
                key={version}
                objeto={seleccion.objeto}
                fuentes={fuentes}
                onCambiar={(props) => void motor.modificarSeleccion(seleccion.pieza, props, typeof props.fontFamily === "string" ? fuenteUrl(props.fontFamily) : undefined).then(() => setVersion((v) => v + 1))}
                onEliminar={() => motor.eliminarSeleccion(seleccion.pieza)}
                onDuplicar={() => void motor.duplicarSeleccion(seleccion.pieza)}
                onCapa={(d) => motor.moverCapa(seleccion.pieza, seleccion.objeto, d)}
              />
            )}
            {pestana === "base" && (
              <PanelBase
                estado={estado}
                variantes={catalogo.variantes}
                plantillas={catalogo.plantillas}
                onVariante={(cuello: Cuello, manga: Manga) => cambiarEstado({ cuello, manga })}
                onPlantilla={(p) =>
                  cambiarEstado({ plantillaId: p.id, colores: Object.fromEntries(p.zonas_color.map((z) => [z.id, estado.colores[z.id] ?? z.color])) })
                }
                onColor={(zona, color) => cambiarEstado({ colores: { ...estado.colores, [zona]: color } })}
              />
            )}
            {pestana === "elementos" && (
              <PanelElementos
                conSesion={contexto.conSesion}
                fuentes={fuentes}
                ocupado={!!ocupado}
                onEscudo={(f) => void agregarEscudo(f)}
                onSponsor={(f, pos) => void agregarSponsor(f, pos)}
                onTexto={(t) => void agregarTexto(t)}
                onTipografia={(f) => void subirTipografia(f)}
                pedirSesion={() => {
                  guardarLocal();
                  router.push(`/ingresar?next=${encodeURIComponent("/disenar")}`);
                }}
              />
            )}
            {pestana === "jugador" && <PanelJugador estado={estado} fuentes={fuentes} onCambio={cambiarEstado} />}
            {pestana === "libre" && motor && (
              <>
                {piezaBotones}
                <PanelLibre
                  pieza={pieza}
                  onForma={(t, c) => motor.agregarForma(pieza, t, c)}
                  onDegradado={(a, b) => motor.agregarDegradado(pieza, a, b)}
                  onPatron={(t, c) => void motor.agregarPatron(pieza, t, c)}
                />
              </>
            )}
            {pestana === "capas" && motor && (
              <>
                {piezaBotones}
                <PanelCapas
                  capas={capas}
                  seleccionado={seleccion?.objeto ?? null}
                  onSeleccionar={(o) => motor.seleccionar(pieza, o)}
                  onMover={(o, d) => motor.moverCapa(pieza, o, d)}
                />
              </>
            )}
          </aside>
        )}
      </div>

      {soloLectura && (
        <div className="mt-4 text-center">
          <a href="/disenar" className="btn btn-primario">
            Diseñá el tuyo
          </a>
        </div>
      )}

      {modal?.tipo === "equipo" && (
        <ModalEquipo
          equipos={equipos}
          onCerrar={() => setModal(null)}
          onElegir={(id) => void elegirEquipo(id, modal.accion)}
          onCrear={async (nombre) => {
            const r = await crearEquipo(nombre);
            if (!r.ok) return r.error;
            setEquipos((e) => [...e, { id: r.equipoId, nombre }]);
            await elegirEquipo(r.equipoId, modal.accion);
            return null;
          }}
        />
      )}
      {modal?.tipo === "compartir" && <ModalCompartir url={modal.url} onCerrar={() => setModal(null)} />}
    </div>
  );
}

function Modal({ titulo, children, onCerrar }: { titulo: string; children: React.ReactNode; onCerrar: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={titulo} onClick={onCerrar}>
      <div className="w-full max-w-md rounded-[3px] bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="titulo text-lg">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-2xl leading-none text-slate-500">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ModalEquipo(props: { equipos: { id: string; nombre: string }[]; onElegir: (id: string) => void; onCrear: (nombre: string) => Promise<string | null>; onCerrar: () => void }) {
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  return (
    <Modal titulo="¿De qué equipo es este diseño?" onCerrar={props.onCerrar}>
      {props.equipos.length > 0 && (
        <ul className="mb-4 space-y-2">
          {props.equipos.map((e) => (
            <li key={e.id}>
              <button type="button" className="btn btn-secundario w-full justify-start" onClick={() => props.onElegir(e.id)}>
                {e.nombre}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setCargando(true);
          setError(await props.onCrear(nombre));
          setCargando(false);
        }}
      >
        <label htmlFor="nuevo-equipo" className="etiqueta">
          Nuevo equipo
        </label>
        <div className="flex gap-2">
          <input id="nuevo-equipo" className="campo" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre del equipo" />
          <button type="submit" className="btn btn-primario" disabled={!nombre.trim() || cargando}>
            Crear
          </button>
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </form>
    </Modal>
  );
}

function ModalCompartir({ url, onCerrar }: { url: string; onCerrar: () => void }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <Modal titulo="Compartí tu diseño" onCerrar={onCerrar}>
      <p className="mb-3 text-sm text-slate-600">Cualquiera con este enlace puede ver el diseño en 3D, sin cuenta. No puede modificarlo.</p>
      <div className="flex gap-2">
        <input className="campo" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Enlace" />
        <button
          type="button"
          className="btn btn-primario"
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopiado(true);
          }}
        >
          {copiado ? "¡Copiado!" : "Copiar"}
        </button>
      </div>
      <a href={`https://wa.me/?text=${encodeURIComponent(`Mirá el diseño de nuestro conjunto: ${url}`)}`} target="_blank" rel="noopener noreferrer" className="btn btn-secundario mt-3 w-full">
        Enviar por WhatsApp
      </a>
    </Modal>
  );
}
