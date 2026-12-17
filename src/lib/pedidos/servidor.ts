import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { esEstadoEditor } from "../disenador/tipos";
import { esquemaLista, validarLista, type FilaLista, type ResultadoLista } from "../lista";
import { armarTablaAdicionales, calcularTotal, type ResultadoTotal } from "../precios";
import type { CopiaDiseno, Cuello, Diseno, Manga, Tela, TipoDiseno } from "../tipos";

export const esquemaDatosLista = z.object({
  equipoId: z.uuid(),
  telaId: z.uuid(),
  jugadores: esquemaLista,
  arqueroUsaJugador: z.boolean().default(false),
});

export const esquemaEnvio = esquemaDatosLista.extend({
  telefono: z.string().trim().min(6, "Ingresá un teléfono o WhatsApp válido").max(30),
  localidad: z.string().trim().min(2, "Ingresá tu localidad").max(80),
  confirmarRepetidos: z.boolean().default(false),
});

export type DatosLista = z.infer<typeof esquemaDatosLista>;

export interface PedidoCalculado {
  equipo: { id: string; nombre: string };
  tela: Tela;
  disenos: { jugador: Diseno; arquero: Diseno | null };
  variantes: Record<TipoDiseno, { cuello: Cuello; manga: Manga }>;
  copia: { jugador: CopiaDiseno; arquero: CopiaDiseno | null; arquero_usa_jugador: boolean };
  lista: ResultadoLista;
  filas: FilaLista[];
  total: ResultadoTotal;
}

export class ErrorPedido extends Error {}

/**
 * Arma y valida un pedido con datos de la base (nunca del navegador): diseños del equipo, talles,
 * tela, adicionales de cuello y manga, y calcula el total. `db` es el cliente con la sesión del
 * usuario, así RLS garantiza que el equipo y los diseños son suyos.
 */
export async function calcularPedido(db: SupabaseClient, datos: DatosLista): Promise<PedidoCalculado> {
  const [{ data: equipo }, { data: disenos }, { data: talles }, { data: tela }, { data: adicionales }] = await Promise.all([
    db.from("equipos").select("id, nombre").eq("id", datos.equipoId).maybeSingle(),
    db.from("disenos").select("*").eq("equipo_id", datos.equipoId),
    db.from("talles").select("prenda, etiqueta").order("orden"),
    db.from("telas").select("*").eq("id", datos.telaId).eq("activa", true).maybeSingle(),
    db.from("adicionales_precio").select("variable, opcion, monto"),
  ]);
  if (!equipo) throw new ErrorPedido("No encontramos el equipo.");
  if (!tela) throw new ErrorPedido("Elegí una tela disponible.");

  const jugador = (disenos ?? []).find((d) => d.tipo === "jugador") as Diseno | undefined;
  const arqueroPropio = ((disenos ?? []).find((d) => d.tipo === "arquero") as Diseno | undefined) ?? null;
  if (!jugador) throw new ErrorPedido("El equipo todavía no tiene un diseño de jugador guardado.");

  const hayArqueros = datos.jugadores.some((j) => j.tipo === "arquero");
  const arquero = datos.arqueroUsaJugador ? null : arqueroPropio;
  if (hayArqueros && !arquero && !datos.arqueroUsaJugador) {
    throw new ErrorPedido("Hay arqueros en la lista pero no hay diseño de arquero. Crealo o elegí usar el de jugador.");
  }

  const ids = [jugador.variante_id, arquero?.variante_id].filter((x): x is string => !!x);
  const { data: variantes } = await db.from("variantes_prenda").select("id, cuello, manga").in("id", ids);
  const variante = (d: Diseno) => {
    const v = (variantes ?? []).find((x) => x.id === d.variante_id);
    if (!v?.cuello || !v?.manga) throw new ErrorPedido("Uno de los diseños tiene una variante de prenda que ya no está disponible.");
    return { cuello: v.cuello as Cuello, manga: v.manga as Manga };
  };
  const vJugador = variante(jugador);
  const vArquero = arquero ? variante(arquero) : vJugador;

  const lista = validarLista(datos.jugadores, {
    camiseta: (talles ?? []).filter((t) => t.prenda === "camiseta").map((t) => t.etiqueta),
    short: (talles ?? []).filter((t) => t.prenda === "short").map((t) => t.etiqueta),
  });

  const total = calcularTotal({
    precioTela: Number(tela.precio_conjunto),
    adicionales: armarTablaAdicionales(adicionales ?? []),
    varianteJugador: vJugador,
    varianteArquero: arquero ? vArquero : null,
    integrantes: datos.jugadores,
  });

  const copiar = (d: Diseno, v: { cuello: Cuello; manga: Manga }): CopiaDiseno => {
    if (!esEstadoEditor(d.estado_editor)) throw new ErrorPedido("Uno de los diseños está dañado. Abrilo y guardalo de nuevo.");
    return { id: d.id, tipo: d.tipo, variante: v, estado_editor: d.estado_editor, preview_urls: d.preview_urls };
  };

  return {
    equipo,
    tela: { ...tela, precio_conjunto: Number(tela.precio_conjunto) } as Tela,
    disenos: { jugador, arquero },
    variantes: { jugador: vJugador, arquero: vArquero },
    copia: { jugador: copiar(jugador, vJugador), arquero: arquero ? copiar(arquero, vArquero) : null, arquero_usa_jugador: !arquero },
    lista,
    filas: datos.jugadores,
    total,
  };
}

/** Normaliza cada fila (talles con su etiqueta oficial, nombre en mayúsculas) y le agrega su precio. */
export function filasParaGuardar(calc: PedidoCalculado, talles: { camiseta: string[]; short: string[] }) {
  const canon = (v: string, lista: string[]) => lista.find((t) => t.toUpperCase() === v.trim().toUpperCase()) ?? v.trim();
  return calc.filas.map((f, i) => ({
    tipo: f.tipo,
    nombre: f.nombre.trim().toUpperCase(),
    numero: Number(f.numero.trim()),
    talle_camiseta: canon(f.talle_camiseta, talles.camiseta),
    talle_short: canon(f.talle_short, talles.short),
    precio_unitario: calc.total.preciosUnitarios[i],
  }));
}
