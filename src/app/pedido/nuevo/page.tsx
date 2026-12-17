import type { Metadata } from "next";
import Link from "next/link";
import { ListaJugadores } from "@/components/pedido/lista-jugadores";
import { SelectorEquipo } from "@/components/pedido/selector-equipo";
import { Aviso, Contenedor, TituloPagina } from "@/components/ui";
import { obtenerContenido } from "@/lib/contenido";
import { enlaceWhatsApp } from "@/lib/formato";
import type { FilaLista } from "@/lib/lista";
import { ESTADOS_ABIERTOS } from "@/lib/pedidos/estados";
import { armarTablaAdicionales } from "@/lib/precios";
import { requerirPerfil } from "@/lib/sesion";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Cuello, Manga, Tela } from "@/lib/tipos";

export const metadata: Metadata = { title: "Lista de jugadores", robots: { index: false } };

export default async function PaginaNuevoPedido({ searchParams }: PageProps<"/pedido/nuevo">) {
  const sp = await searchParams;
  const equipoId = typeof sp.equipo === "string" ? sp.equipo : null;
  const perfil = await requerirPerfil(`/pedido/nuevo${equipoId ? `?equipo=${equipoId}` : ""}`);
  const db = await supabaseServidor();
  const { data: equipos } = await db.from("equipos").select("id, nombre").order("creado_en");
  const equipo = (equipos ?? []).find((e) => e.id === equipoId);

  if (!equipo) {
    return (
      <Contenedor angosto>
        <TituloPagina bajada="Elegí el equipo del pedido o creá uno nuevo.">Cargá la lista de jugadores</TituloPagina>
        <SelectorEquipo equipos={equipos ?? []} />
      </Contenedor>
    );
  }

  const [{ data: disenos }, { data: telas }, { data: adicionales }, { data: talles }, { data: variantes }, { data: abierto }, contenido] = await Promise.all([
    db.from("disenos").select("id, tipo, variante_id, preview_urls").eq("equipo_id", equipo.id),
    db.from("telas").select("*").eq("activa", true).order("orden"),
    db.from("adicionales_precio").select("variable, opcion, monto"),
    db.from("talles").select("prenda, etiqueta").order("orden"),
    db.from("variantes_prenda").select("id, cuello, manga"),
    db.from("pedidos").select("id, numero, estado, nota_revision, telefono, localidad, tela_id, copia_disenos").eq("equipo_id", equipo.id).in("estado", ESTADOS_ABIERTOS).maybeSingle(),
    obtenerContenido(),
  ]);

  if (abierto && abierto.estado !== "cambios_pedidos") {
    return (
      <Contenedor angosto>
        <TituloPagina>{equipo.nombre}</TituloPagina>
        <Aviso tipo="info">
          Ya hay un pedido en curso para este equipo (#{abierto.numero}).{" "}
          <Link href={`/cuenta/pedidos/${abierto.id}`} className="font-semibold underline">
            Ver el pedido
          </Link>
        </Aviso>
      </Contenedor>
    );
  }

  let filasPrevias: FilaLista[] | null = null;
  if (abierto) {
    const { data: jugadores } = await db.from("pedido_jugadores").select("*").eq("pedido_id", abierto.id).order("orden");
    filasPrevias = (jugadores ?? []).map((j) => ({ tipo: j.tipo, nombre: j.nombre, numero: String(j.numero), talle_camiseta: j.talle_camiseta, talle_short: j.talle_short }));
  }

  const variante = (id: string | null) => {
    const v = (variantes ?? []).find((x) => x.id === id);
    return v?.cuello && v?.manga ? { cuello: v.cuello as Cuello, manga: v.manga as Manga } : null;
  };
  const jugador = (disenos ?? []).find((d) => d.tipo === "jugador");
  const arquero = (disenos ?? []).find((d) => d.tipo === "arquero");

  return (
    <Contenedor>
      <TituloPagina bajada="Cargá una fila por integrante. Podés pegar la lista desde Excel o Google Sheets.">Lista de jugadores · {equipo.nombre}</TituloPagina>
      {abierto?.estado === "cambios_pedidos" && (
        <div className="mb-4">
          <Aviso tipo="alerta">
            <p className="font-semibold">Reetech pidió cambios en el pedido #{abierto.numero}:</p>
            <p className="mt-1 whitespace-pre-line">{abierto.nota_revision}</p>
            <p className="mt-2">
              Ajustá el diseño o la lista y volvé a enviarlo. {" "}
              <Link href={`/disenar?equipo=${equipo.id}`} className="font-semibold underline">
                Editar el diseño
              </Link>
            </p>
          </Aviso>
        </div>
      )}
      <ListaJugadores
        equipo={equipo}
        disenos={{
          jugador: jugador ? { variante: variante(jugador.variante_id), preview: jugador.preview_urls?.frente ?? null } : null,
          arquero: arquero ? { variante: variante(arquero.variante_id), preview: arquero.preview_urls?.frente ?? null } : null,
        }}
        telas={((telas ?? []) as Tela[]).map((t) => ({ ...t, precio_conjunto: Number(t.precio_conjunto) }))}
        adicionales={armarTablaAdicionales(adicionales ?? [])}
        talles={{
          camiseta: (talles ?? []).filter((t) => t.prenda === "camiseta").map((t) => t.etiqueta),
          short: (talles ?? []).filter((t) => t.prenda === "short").map((t) => t.etiqueta),
        }}
        cliente={{ nombre: perfil.nombre, apellido: perfil.apellido, email: perfil.email }}
        previo={
          abierto
            ? {
                filas: filasPrevias ?? [],
                telefono: abierto.telefono,
                localidad: abierto.localidad,
                telaId: abierto.tela_id,
                arqueroUsaJugador: Boolean(abierto.copia_disenos?.arquero_usa_jugador),
              }
            : null
        }
        whatsapp={enlaceWhatsApp(contenido.whatsapp, `Hola Reetech, tengo una consulta sobre el diseño del equipo ${equipo.nombre}.`)}
      />
    </Contenedor>
  );
}
