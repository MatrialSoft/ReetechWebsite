"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { agregarNotaInterna, aprobarPedido, cambiarEstado, pedirCambios, type Resultado } from "@/app/acciones/admin";
import { Aviso } from "@/components/ui";
import { NOMBRE_ESTADO, TRANSICIONES_ADMIN } from "@/lib/pedidos/estados";
import type { EstadoPedido } from "@/lib/tipos";

export function AccionesPedido({ pedidoId, estado }: { pedidoId: string; estado: EstadoPedido }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [nota, setNota] = useState("");
  const [mostrarCambios, setMostrarCambios] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "error" | "exito"; texto: string } | null>(null);

  const ejecutar = (accion: () => Promise<Resultado>, exito: string) =>
    iniciar(async () => {
      const r = await accion();
      setMensaje(r.ok ? { tipo: "exito", texto: exito } : { tipo: "error", texto: r.error });
      if (r.ok) {
        setNota("");
        setMostrarCambios(false);
        router.refresh();
      }
    });

  const otros = TRANSICIONES_ADMIN[estado].filter((e) => e !== "aprobado_pendiente_pago" && e !== "cambios_pedidos");

  return (
    <div className="space-y-3">
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {estado === "en_revision" && (
        <div className="space-y-2">
          <button
            type="button"
            className="btn btn-primario w-full"
            disabled={pendiente}
            onClick={() => {
              if (window.confirm("¿Aprobar el diseño? El cliente recibe un email y tiene 3 días para pagar.")) ejecutar(() => aprobarPedido(pedidoId), "Pedido aprobado. Le avisamos al cliente.");
            }}
          >
            Aprobar diseño
          </button>
          {!mostrarCambios ? (
            <button type="button" className="btn btn-secundario w-full" onClick={() => setMostrarCambios(true)}>
              Pedir cambios
            </button>
          ) : (
            <div className="space-y-2">
              <label htmlFor="nota-cambios" className="etiqueta">
                Qué tiene que cambiar (le llega al cliente)
              </label>
              <textarea id="nota-cambios" className="campo min-h-28" value={nota} maxLength={2000} onChange={(e) => setNota(e.target.value)} />
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-oscuro flex-1"
                  disabled={pendiente || nota.trim().length < 3}
                  onClick={() => ejecutar(() => pedirCambios(pedidoId, nota), "Le pedimos los cambios al cliente.")}
                >
                  Enviar pedido de cambios
                </button>
                <button type="button" className="btn btn-secundario" onClick={() => setMostrarCambios(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {otros.length > 0 && (
        <div className="space-y-1">
          <p className="etiqueta">Cambiar estado</p>
          <div className="flex flex-wrap gap-2">
            {otros.map((e) => (
              <button
                key={e}
                type="button"
                disabled={pendiente}
                className={`btn btn-chico ${e === "cancelado" ? "btn-peligro" : "btn-secundario"}`}
                onClick={() => {
                  if (window.confirm(`¿Pasar el pedido a "${NOMBRE_ESTADO[e]}"? El cliente recibe un email.`))
                    ejecutar(() => cambiarEstado(pedidoId, e), `Pedido en "${NOMBRE_ESTADO[e]}".`);
                }}
              >
                {NOMBRE_ESTADO[e]}
              </button>
            ))}
          </div>
        </div>
      )}
      {estado === "aprobado_pendiente_pago" && (
        <p className="text-xs text-slate-500">El pedido pasa a &quot;Pagado&quot; solo, cuando Mercado Pago confirma el pago.</p>
      )}
    </div>
  );
}

export function NotaInterna({ pedidoId }: { pedidoId: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  return (
    <form
      className="space-y-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        iniciar(async () => {
          const r = await agregarNotaInterna(pedidoId, texto);
          if (!r.ok) return setError(r.error);
          setError(null);
          setTexto("");
          router.refresh();
        });
      }}
    >
      <label htmlFor="nota-interna" className="sr-only">
        Nota interna
      </label>
      <textarea id="nota-interna" className="campo min-h-20" placeholder="Nota interna (el cliente no la ve)" value={texto} maxLength={4000} onChange={(e) => setTexto(e.target.value)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <button className="btn btn-secundario btn-chico" disabled={pendiente || !texto.trim()}>
        Agregar nota
      </button>
    </form>
  );
}
