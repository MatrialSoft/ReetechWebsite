"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { enviarPedido } from "@/app/acciones/pedidos";
import { Aviso } from "@/components/ui";
import { formatoPesos } from "@/lib/formato";
import {
  MINIMO_CONJUNTOS,
  NOMBRES_CAMPO,
  aplicarMapeo,
  detectarMapeo,
  parsearTabla,
  validarLista,
  type CampoLista,
  type FilaLista,
  type MapeoColumnas,
} from "@/lib/lista";
import { calcularTotal, type TablaAdicionales } from "@/lib/precios";
import type { Cuello, Manga, Tela } from "@/lib/tipos";

interface DisenoResumen {
  variante: { cuello: Cuello; manga: Manga } | null;
  preview: string | null;
}

interface Props {
  equipo: { id: string; nombre: string };
  disenos: { jugador: DisenoResumen | null; arquero: DisenoResumen | null };
  telas: Tela[];
  adicionales: TablaAdicionales;
  talles: { camiseta: string[]; short: string[] };
  cliente: { nombre: string; apellido: string; email: string };
  previo: { filas: FilaLista[]; telefono: string; localidad: string; telaId: string; arqueroUsaJugador: boolean } | null;
  whatsapp: string | null;
}

const filaVacia = (): FilaLista => ({ tipo: "jugador", nombre: "", numero: "", talle_camiseta: "", talle_short: "" });

export function ListaJugadores(props: Props) {
  const router = useRouter();
  const clave = `reetech:lista:${props.equipo.id}`;
  const [filas, setFilas] = useState<FilaLista[]>(() => props.previo?.filas ?? Array.from({ length: MINIMO_CONJUNTOS }, filaVacia));
  const [telaId, setTelaId] = useState<string>(props.previo?.telaId ?? props.telas[0]?.id ?? "");
  const [telefono, setTelefono] = useState(props.previo?.telefono ?? "");
  const [localidad, setLocalidad] = useState(props.previo?.localidad ?? "");
  const [arqueroUsaJugador, setArqueroUsaJugador] = useState(props.previo?.arqueroUsaJugador ?? false);
  const [repetidosOk, setRepetidosOk] = useState(false);
  const [pegado, setPegado] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: "error" | "info" | "exito"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [intentoEnvio, setIntentoEnvio] = useState(false);

  // Borrador de la lista en el navegador.
  useEffect(() => {
    if (props.previo) return;
    try {
      const guardado = JSON.parse(localStorage.getItem(clave) ?? "null");
      if (guardado?.filas?.length) {
        // localStorage solo existe en el navegador: se lee después de hidratar para no desfasar el HTML del servidor.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFilas(guardado.filas);
        if (guardado.telefono) setTelefono(guardado.telefono);
        if (guardado.localidad) setLocalidad(guardado.localidad);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(clave, JSON.stringify({ filas, telefono, localidad }));
    } catch {}
  }, [clave, filas, telefono, localidad]);

  const validacion = useMemo(() => validarLista(filas, props.talles), [filas, props.talles]);
  const hayArqueros = validacion.cantidadArqueros > 0;
  const faltaDisenoArquero = hayArqueros && !props.disenos.arquero && !arqueroUsaJugador;
  const tela = props.telas.find((t) => t.id === telaId);
  const varianteJugador = props.disenos.jugador?.variante;
  const total = useMemo(() => {
    if (!tela || !varianteJugador) return null;
    return calcularTotal({
      precioTela: tela.precio_conjunto,
      adicionales: props.adicionales,
      varianteJugador,
      varianteArquero: arqueroUsaJugador ? null : (props.disenos.arquero?.variante ?? null),
      integrantes: filas,
    });
  }, [tela, varianteJugador, props.adicionales, props.disenos.arquero, arqueroUsaJugador, filas]);

  const cambiar = (i: number, campo: keyof FilaLista, valor: string) => setFilas((f) => f.map((fila, j) => (j === i ? { ...fila, [campo]: valor } : fila)));
  const quitar = (i: number) => setFilas((f) => f.filter((_, j) => j !== i));

  const datosLista = () => ({
    equipoId: props.equipo.id,
    telaId,
    jugadores: filas.filter((f) => f.nombre.trim() || f.numero.trim() || f.talle_camiseta.trim() || f.talle_short.trim()),
    arqueroUsaJugador,
  });

  async function exportarPdf() {
    setMensaje(null);
    setOcupado("Generando el PDF…");
    try {
      const r = await fetch("/api/pdf/lista", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(datosLista()) });
      if (!r.ok) {
        setMensaje({ tipo: "error", texto: (await r.json().catch(() => null))?.error ?? "No se pudo generar el PDF." });
        return;
      }
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `reetech-${props.equipo.nombre}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setOcupado(null);
    }
  }

  async function enviar() {
    setIntentoEnvio(true);
    setMensaje(null);
    if (validacion.hayErrores) return setMensaje({ tipo: "error", texto: "Hay filas incompletas o con talles que no existen: están marcadas en rojo." });
    if (!validacion.minimoAlcanzado) return setMensaje({ tipo: "error", texto: `El pedido tiene que tener al menos ${MINIMO_CONJUNTOS} conjuntos.` });
    if (faltaDisenoArquero) return setMensaje({ tipo: "error", texto: "Hay arqueros pero no hay diseño de arquero." });
    if (validacion.numerosRepetidos.length && !repetidosOk) return setMensaje({ tipo: "error", texto: "Hay números repetidos: corregilos o confirmá que son intencionales." });
    setOcupado("Enviando el pedido…");
    const r = await enviarPedido({ ...datosLista(), telefono, localidad, confirmarRepetidos: repetidosOk });
    setOcupado(null);
    if (!r.ok) return setMensaje({ tipo: "error", texto: r.error });
    localStorage.removeItem(clave);
    router.push(`/cuenta/pedidos/${r.pedidoId}?enviado=1`);
  }

  if (!props.disenos.jugador) {
    return (
      <Aviso tipo="alerta">
        Este equipo todavía no tiene un diseño de jugador guardado.{" "}
        <Link href={`/disenar?equipo=${props.equipo.id}`} className="font-semibold underline">
          Diseñalo primero
        </Link>
        .
      </Aviso>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => setFilas((f) => [...f, filaVacia()])}>
            + Agregar fila
          </button>
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => setPegado("")}>
            Pegar desde Excel / Sheets
          </button>
          <label className="btn btn-secundario btn-chico">
            Importar CSV
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f && f.size < 500_000) setPegado(await f.text());
              }}
            />
          </label>
        </div>

        {pegado !== null && (
          <Pegado
            texto={pegado}
            onCerrar={() => setPegado(null)}
            onConfirmar={(nuevas, reemplazar) => {
              setFilas((f) => (reemplazar ? nuevas : [...f.filter((x) => x.nombre.trim() || x.numero.trim()), ...nuevas]));
              setPegado(null);
            }}
          />
        )}

        <div className="overflow-x-auto rounded-[3px] border border-slate-200 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-600">
              <tr>
                <th className="px-2 py-2">#</th>
                <th className="px-2 py-2">Nombre para estampar</th>
                <th className="px-2 py-2">Número</th>
                <th className="px-2 py-2">Talle camiseta</th>
                <th className="px-2 py-2">Talle short</th>
                <th className="px-2 py-2">Tipo</th>
                <th className="px-2 py-2">
                  <span className="sr-only">Quitar</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => {
                const r = validacion.filas[i];
                const mostrarErrores = intentoEnvio || f.nombre || f.numero || f.talle_camiseta || f.talle_short;
                const errores = mostrarErrores ? r.errores : [];
                return (
                  <tr key={i} className={`border-t border-slate-100 align-top ${errores.length ? "bg-red-50" : r.numeroRepetido ? "bg-red-50" : ""}`}>
                    <td className="px-2 py-2 text-slate-500">{i + 1}</td>
                    <td className="px-2 py-1">
                      <input className="campo py-1" value={f.nombre} maxLength={30} onChange={(e) => cambiar(i, "nombre", e.target.value.toUpperCase())} aria-label={`Nombre fila ${i + 1}`} />
                      {errores.length > 0 && <p className="mt-1 text-xs text-red-700">{errores.join(" · ")}</p>}
                      {r.numeroRepetido && <p className="mt-1 text-xs text-vino">Número repetido</p>}
                    </td>
                    <td className="w-20 px-2 py-1">
                      <input className="campo py-1" inputMode="numeric" value={f.numero} maxLength={3} onChange={(e) => cambiar(i, "numero", e.target.value.replace(/\D/g, ""))} aria-label={`Número fila ${i + 1}`} />
                    </td>
                    <td className="w-28 px-2 py-1">
                      <SelectTalle valor={f.talle_camiseta} opciones={props.talles.camiseta} onChange={(v) => cambiar(i, "talle_camiseta", v)} etiqueta={`Talle camiseta fila ${i + 1}`} />
                    </td>
                    <td className="w-28 px-2 py-1">
                      <SelectTalle valor={f.talle_short} opciones={props.talles.short} onChange={(v) => cambiar(i, "talle_short", v)} etiqueta={`Talle short fila ${i + 1}`} />
                    </td>
                    <td className="w-28 px-2 py-1">
                      <select className="campo py-1" value={f.tipo} onChange={(e) => cambiar(i, "tipo", e.target.value)} aria-label={`Tipo fila ${i + 1}`}>
                        <option value="jugador">Jugador</option>
                        <option value="arquero">Arquero</option>
                      </select>
                    </td>
                    <td className="px-2 py-1">
                      <button type="button" className="btn btn-chico text-slate-500 hover:text-red-700" onClick={() => quitar(i)} aria-label={`Quitar fila ${i + 1}`}>
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <ResumenTalles validacion={validacion} />
      </div>

      <aside className="space-y-4">
        <div className="tarjeta space-y-3 p-4">
          <h2 className="titulo">Diseños</h2>
          <div className="grid grid-cols-2 gap-2 text-center text-xs">
            {(["jugador", "arquero"] as const).map((t) => (
              <div key={t}>
                <div className="marca-agua-contenedor protegido relative aspect-[3/4] overflow-hidden rounded-[3px] bg-slate-100">
                  {props.disenos[t]?.preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={props.disenos[t]!.preview!} alt={`Diseño de ${t}`} className="h-full w-full object-contain" draggable={false} onContextMenu={(e) => e.preventDefault()} />
                  ) : (
                    <span className="flex h-full items-center justify-center p-2 text-slate-500">Sin diseño</span>
                  )}
                  <div className="marca-agua" />
                </div>
                <Link href={`/disenar?equipo=${props.equipo.id}&tipo=${t}`} className="mt-1 inline-block underline">
                  {props.disenos[t] ? "Editar" : "Crear"} {t}
                </Link>
              </div>
            ))}
          </div>
          {hayArqueros && !props.disenos.arquero && (
            <Aviso tipo="alerta">
              Hay arqueros en la lista pero no hay diseño de arquero.{" "}
              <Link href={`/disenar?equipo=${props.equipo.id}&tipo=arquero`} className="font-semibold underline">
                Crearlo
              </Link>
              <label className="mt-2 flex items-center gap-2">
                <input type="checkbox" checked={arqueroUsaJugador} onChange={(e) => setArqueroUsaJugador(e.target.checked)} /> Usar el diseño de jugador
              </label>
            </Aviso>
          )}
        </div>

        <div className="tarjeta space-y-3 p-4">
          <h2 className="titulo">Tela</h2>
          {props.telas.map((t) => (
            <label key={t.id} className={`flex cursor-pointer gap-3 rounded-[3px] border p-3 ${telaId === t.id ? "border-acento bg-red-50" : "border-slate-200"}`}>
              <input type="radio" name="tela" checked={telaId === t.id} onChange={() => setTelaId(t.id)} />
              <span className="text-sm">
                <span className="font-semibold">{t.nombre}</span>
                {t.descripcion && <span className="block text-slate-600">{t.descripcion}</span>}
              </span>
            </label>
          ))}
          {total && (
            <dl className="space-y-1 border-t border-slate-200 pt-3 text-sm">
              <div className="flex justify-between">
                <dt>Jugadores ({total.cantidadJugadores})</dt>
                <dd>{formatoPesos(total.precioJugador)} c/u</dd>
              </div>
              {total.cantidadArqueros > 0 && (
                <div className="flex justify-between">
                  <dt>Arqueros ({total.cantidadArqueros})</dt>
                  <dd>{formatoPesos(total.precioArquero)} c/u</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-bold">
                <dt>Total ({total.cantidadConjuntos} conjuntos)</dt>
                <dd>{formatoPesos(total.total)}</dd>
              </div>
              <p className="text-xs text-slate-500">El total final lo confirma el servidor al enviar. El envío se coordina aparte.</p>
            </dl>
          )}
          <button type="button" className="btn btn-secundario w-full" onClick={() => void exportarPdf()} disabled={!!ocupado}>
            Exportar PDF
          </button>
        </div>

        <div className="tarjeta space-y-3 p-4">
          <h2 className="titulo">Tus datos</h2>
          <p className="text-sm text-slate-600">
            {props.cliente.nombre} {props.cliente.apellido} · {props.cliente.email}
            <br />
            Equipo: {props.equipo.nombre}
          </p>
          <div>
            <label htmlFor="telefono" className="etiqueta">Teléfono o WhatsApp</label>
            <input id="telefono" className="campo" inputMode="tel" autoComplete="tel" value={telefono} maxLength={30} onChange={(e) => setTelefono(e.target.value)} />
          </div>
          <div>
            <label htmlFor="localidad" className="etiqueta">Localidad</label>
            <input id="localidad" className="campo" autoComplete="address-level2" value={localidad} maxLength={80} onChange={(e) => setLocalidad(e.target.value)} />
          </div>
          {validacion.numerosRepetidos.length > 0 && (
            <label className="flex items-start gap-2 text-sm text-vino">
              <input type="checkbox" className="mt-1" checked={repetidosOk} onChange={(e) => setRepetidosOk(e.target.checked)} />
              Los números repetidos ({validacion.numerosRepetidos.join(", ")}) son intencionales.
            </label>
          )}
          {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
          {ocupado && <Aviso>{ocupado}</Aviso>}
          <button type="button" className="btn btn-primario w-full" onClick={() => void enviar()} disabled={!!ocupado || !telaId}>
            Enviar a revisión
          </button>
          <p className="text-xs text-slate-500">Reetech revisa el diseño antes de que puedas pagar. Mientras está en revisión, el diseño queda bloqueado.</p>
          {props.whatsapp && (
            <a href={props.whatsapp} target="_blank" rel="noopener noreferrer" className="block text-center text-sm underline">
              Consultas sobre el diseño por WhatsApp
            </a>
          )}
        </div>
      </aside>
    </div>
  );
}

function SelectTalle({ valor, opciones, onChange, etiqueta }: { valor: string; opciones: string[]; onChange: (v: string) => void; etiqueta: string }) {
  const valido = !valor || opciones.some((o) => o.toUpperCase() === valor.toUpperCase());
  return (
    <select className="campo py-1" value={valido ? (opciones.find((o) => o.toUpperCase() === valor.toUpperCase()) ?? "") : valor} onChange={(e) => onChange(e.target.value)} aria-label={etiqueta}>
      <option value="">—</option>
      {!valido && <option value={valor}>{valor} (no existe)</option>}
      {opciones.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function ResumenTalles({ validacion }: { validacion: ReturnType<typeof validarLista> }) {
  const bloque = (titulo: string, datos: Record<string, number>) => {
    const e = Object.entries(datos);
    if (!e.length) return null;
    return (
      <p>
        <span className="font-semibold">{titulo}:</span> {e.map(([t, n]) => `${t} × ${n}`).join(" · ")}
      </p>
    );
  };
  return (
    <div className="tarjeta space-y-1 p-4 text-sm">
      <p className="titulo">
        {validacion.totalConjuntos} conjuntos · {validacion.cantidadJugadores} jugadores · {validacion.cantidadArqueros} arqueros
      </p>
      {!validacion.minimoAlcanzado && <p className="text-vino">El mínimo por pedido es de {MINIMO_CONJUNTOS} conjuntos.</p>}
      {bloque("Jugadores · camiseta", validacion.resumen.jugador.camiseta)}
      {bloque("Jugadores · short", validacion.resumen.jugador.short)}
      {bloque("Arqueros · camiseta", validacion.resumen.arquero.camiseta)}
      {bloque("Arqueros · short", validacion.resumen.arquero.short)}
    </div>
  );
}

/** Vista previa del pegado para confirmar qué columna es cada dato (Flujo 3, paso 3). */
function Pegado({ texto, onCerrar, onConfirmar }: { texto: string; onCerrar: () => void; onConfirmar: (filas: FilaLista[], reemplazar: boolean) => void }) {
  const [valor, setValor] = useState(texto);
  const matriz = useMemo(() => parsearTabla(valor), [valor]);
  const detectado = useMemo(() => detectarMapeo(matriz), [matriz]);
  const [mapeo, setMapeo] = useState<MapeoColumnas | null>(null);
  const [encabezado, setEncabezado] = useState<boolean | null>(null);
  const m = mapeo ?? detectado.mapeo;
  const conEncabezado = encabezado ?? detectado.tieneEncabezado;
  const columnas = Math.max(0, ...matriz.map((f) => f.length));
  const filas = aplicarMapeo(matriz, m, conEncabezado);

  return (
    <div className="tarjeta space-y-3 border-acento p-4">
      <div className="flex items-center justify-between">
        <h2 className="titulo">Pegar lista</h2>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-2xl leading-none text-slate-500">
          ×
        </button>
      </div>
      {!matriz.length ? (
        <>
          <p className="text-sm text-slate-600">Copiá las filas desde Excel o Google Sheets (nombre, número, talle de camiseta, talle de short y, si querés, si es arquero) y pegalas acá.</p>
          <textarea className="campo min-h-40 font-mono text-xs" value={valor} onChange={(e) => setValor(e.target.value)} placeholder={"PÉREZ\t10\tM\tM\nGÓMEZ\t1\tL\tL\tarquero"} autoFocus />
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">Confirmá qué dato hay en cada columna.</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={conEncabezado} onChange={(e) => setEncabezado(e.target.checked)} /> La primera fila son títulos
          </label>
          <div className="overflow-x-auto">
            <table className="text-xs">
              <thead>
                <tr>
                  {Array.from({ length: columnas }, (_, c) => (
                    <th key={c} className="p-1">
                      <select
                        className="campo py-1 text-xs"
                        value={(Object.entries(m).find(([, v]) => v === c)?.[0] as CampoLista | undefined) ?? ""}
                        onChange={(e) => {
                          const nuevo: MapeoColumnas = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== c));
                          if (e.target.value) nuevo[e.target.value as CampoLista] = c;
                          setMapeo(nuevo);
                        }}
                      >
                        <option value="">(ignorar)</option>
                        {(Object.keys(NOMBRES_CAMPO) as CampoLista[]).map((k) => (
                          <option key={k} value={k}>
                            {NOMBRES_CAMPO[k]}
                          </option>
                        ))}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matriz.slice(0, 6).map((f, i) => (
                  <tr key={i} className={i === 0 && conEncabezado ? "text-slate-400 line-through" : ""}>
                    {Array.from({ length: columnas }, (_, c) => (
                      <td key={c} className="border-t border-slate-100 p-1">
                        {f[c]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {matriz.length > 6 && <p className="mt-1 text-xs text-slate-500">…y {matriz.length - 6} filas más.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primario btn-chico" onClick={() => onConfirmar(filas, true)}>
              Reemplazar la lista ({filas.length} filas)
            </button>
            <button type="button" className="btn btn-secundario btn-chico" onClick={() => onConfirmar(filas, false)}>
              Agregar al final
            </button>
            <button type="button" className="btn btn-secundario btn-chico" onClick={() => setValor("")}>
              Volver a pegar
            </button>
          </div>
        </>
      )}
    </div>
  );
}
