"use client";

import { borrarTela, guardarAdicional, guardarTela } from "@/app/acciones/admin";
import { Aviso } from "@/components/ui";
import { CUELLOS, MANGAS, NOMBRE_CUELLO, NOMBRE_MANGA, type AdicionalPrecio, type Tela } from "@/lib/tipos";
import { useAccion } from "./usar-accion";

function FilaTela({ tela, onGuardar, onBorrar, pendiente }: { tela?: Tela; onGuardar: (f: FormData) => void; onBorrar?: () => void; pendiente: boolean }) {
  return (
    <form
      className="grid items-end gap-2 border-t border-slate-100 py-3 sm:grid-cols-[1.2fr_2fr_140px_70px_auto_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        onGuardar(new FormData(e.currentTarget));
      }}
    >
      <div>
        <label className="etiqueta">Nombre</label>
        <input name="nombre" className="campo" defaultValue={tela?.nombre} required maxLength={80} />
      </div>
      <div>
        <label className="etiqueta">Descripción</label>
        <input name="descripcion" className="campo" defaultValue={tela?.descripcion} maxLength={500} />
      </div>
      <div>
        <label className="etiqueta">Precio por conjunto ($)</label>
        <input name="precio" type="number" min={0} step="0.01" className="campo" defaultValue={tela?.precio_conjunto} required />
      </div>
      <div>
        <label className="etiqueta">Orden</label>
        <input name="orden" type="number" min={0} className="campo" defaultValue={tela?.orden ?? 0} />
      </div>
      <label className="flex items-center gap-1 pb-2 text-sm">
        <input name="activa" type="checkbox" defaultChecked={tela?.activa ?? true} /> Activa
      </label>
      <div className="flex gap-1">
        <button className="btn btn-oscuro btn-chico" disabled={pendiente}>
          {tela ? "Guardar" : "Agregar"}
        </button>
        {onBorrar && (
          <button type="button" className="btn btn-peligro btn-chico" disabled={pendiente} onClick={onBorrar}>
            Borrar
          </button>
        )}
      </div>
    </form>
  );
}

export function AdminPrecios({ telas, adicionales }: { telas: Tela[]; adicionales: AdicionalPrecio[] }) {
  const { pendiente, mensaje, correr } = useAccion();
  const monto = (variable: string, opcion: string) => adicionales.find((a) => a.variable === variable && a.opcion === opcion)?.monto ?? 0;
  const guardar = (id: string | undefined) => (f: FormData) =>
    correr(() =>
      guardarTela({
        id,
        nombre: String(f.get("nombre")),
        descripcion: String(f.get("descripcion") ?? ""),
        precio_conjunto: String(f.get("precio")),
        orden: String(f.get("orden") ?? 0),
        activa: f.get("activa") === "on",
      }),
    );

  return (
    <div className="space-y-6">
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <section className="tarjeta p-4">
        <h2 className="titulo">Telas</h2>
        <p className="mb-2 text-sm text-slate-600">El precio por conjunto (camiseta + short) es la base; después se suman los adicionales de cuello y manga.</p>
        {telas.map((t) => (
          <FilaTela
            key={`${t.id}-${t.precio_conjunto}-${t.nombre}-${t.activa}`}
            tela={t}
            pendiente={pendiente}
            onGuardar={guardar(t.id)}
            onBorrar={() => {
              if (window.confirm(`¿Borrar la tela ${t.nombre}?`)) correr(() => borrarTela(t.id), "Tela borrada.");
            }}
          />
        ))}
        <FilaTela key={`nueva-${telas.length}`} pendiente={pendiente} onGuardar={guardar(undefined)} />
      </section>

      <section className="tarjeta p-4">
        <h2 className="titulo">Adicionales por conjunto</h2>
        <p className="mb-3 text-sm text-slate-600">Se suman al precio de la tela según el cuello y la manga del diseño. Poné 0 si no tienen recargo.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { variable: "cuello" as const, opciones: CUELLOS.map((o) => ({ o, n: `Cuello ${NOMBRE_CUELLO[o]}` })) },
            { variable: "manga" as const, opciones: MANGAS.map((o) => ({ o, n: `Manga ${NOMBRE_MANGA[o]}` })) },
          ].map((g) => (
            <div key={g.variable} className="space-y-2">
              {g.opciones.map(({ o, n }) => (
                <form
                  key={`${o}-${monto(g.variable, o)}`}
                  className="flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const valor = String(new FormData(e.currentTarget).get("monto"));
                    correr(() => guardarAdicional({ variable: g.variable, opcion: o, monto: valor } as Parameters<typeof guardarAdicional>[0]));
                  }}
                >
                  <label htmlFor={`ad-${o}`} className="w-36 text-sm">
                    {n}
                  </label>
                  <input id={`ad-${o}`} name="monto" type="number" min={0} step="0.01" className="campo w-32" defaultValue={monto(g.variable, o)} />
                  <button className="btn btn-secundario btn-chico" disabled={pendiente}>
                    Guardar
                  </button>
                </form>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
