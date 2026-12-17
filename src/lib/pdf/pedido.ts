import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { validarLista } from "../lista";
import { NOMBRE_ESTADO } from "../pedidos/estados";
import { supabaseAdmin } from "../supabase/admin";
import type { CopiaDiseno, Pedido, PedidoJugador } from "../tipos";
import { generarPdf } from "./documento";

/**
 * PDF de un pedido guardado. Para el cliente lleva marca de agua; para el panel usa las imágenes
 * sin marca (bucket privado, URL firmada de corta duración).
 */
export async function pdfDePedido(db: SupabaseClient, pedido: Pedido, paraAdmin: boolean): Promise<Buffer> {
  const [{ data: jugadores }, { data: tela }, { data: talles }, { data: plazo }] = await Promise.all([
    db.from("pedido_jugadores").select("*").eq("pedido_id", pedido.id).order("orden"),
    db.from("telas").select("nombre").eq("id", pedido.tela_id).maybeSingle(),
    db.from("talles").select("prenda, etiqueta"),
    db.from("contenido_sitio").select("valor").eq("clave", "plazo_entrega_semanas").maybeSingle(),
  ]);
  const lista = (jugadores ?? []) as PedidoJugador[];
  const filas = lista.map((j) => ({ tipo: j.tipo, nombre: j.nombre, numero: String(j.numero), talle_camiseta: j.talle_camiseta, talle_short: j.talle_short }));
  const validacion = validarLista(filas, {
    camiseta: (talles ?? []).filter((t) => t.prenda === "camiseta").map((t) => t.etiqueta),
    short: (talles ?? []).filter((t) => t.prenda === "short").map((t) => t.etiqueta),
  });

  const imagenes = async (c: CopiaDiseno): Promise<string[]> => {
    if (!paraAdmin) return [c.preview_urls.frente, c.preview_urls.espalda].filter((x): x is string => !!x);
    const rutas = [c.preview_urls.frente_limpia, c.preview_urls.espalda_limpia].filter((x): x is string => !!x);
    if (!rutas.length) return [c.preview_urls.frente, c.preview_urls.espalda].filter((x): x is string => !!x);
    const { data } = await supabaseAdmin().storage.from("privado").createSignedUrls(rutas, 300);
    return (data ?? []).map((d) => d.signedUrl).filter((u): u is string => !!u);
  };

  const precio = (tipo: "jugador" | "arquero") => lista.find((j) => j.tipo === tipo)?.precio_unitario ?? 0;
  const copia = pedido.copia_disenos;
  const disenos: { tipo: "jugador" | "arquero"; variante: CopiaDiseno["variante"]; precio: number; imagenes: string[] }[] = [{ tipo: "jugador", variante: copia.jugador.variante, precio: Number(precio("jugador")), imagenes: await imagenes(copia.jugador) }];
  if (lista.some((j) => j.tipo === "arquero")) {
    const c = copia.arquero ?? copia.jugador;
    disenos.push({ tipo: "arquero", variante: c.variante, precio: Number(precio("arquero")), imagenes: await imagenes(c) });
  }

  return generarPdf({
    titulo: `Pedido #${pedido.numero}`,
    fecha: new Date(pedido.creado_en),
    equipo: pedido.nombre_equipo,
    cliente: {
      nombre: `${pedido.nombre_cliente} ${pedido.apellido_cliente}`,
      email: pedido.email_cliente,
      telefono: pedido.telefono,
      localidad: pedido.localidad,
    },
    tela: tela?.nombre ?? "",
    disenos,
    integrantes: lista,
    resumen: validacion.resumen,
    total: Number(pedido.total),
    conMarcaAgua: !paraAdmin,
    estado: NOMBRE_ESTADO[pedido.estado],
    plazoSemanas: Number.parseInt(plazo?.valor ?? "4", 10) || 4,
    referencia: paraAdmin,
  });
}
