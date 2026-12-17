"use client";

import dynamic from "next/dynamic";
import type { CatalogoDisenador, ContextoDisenador } from "./disenador";

// Fabric.js y Three.js solo corren en el navegador.
const Disenador = dynamic(() => import("./disenador"), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-slate-500">Cargando el diseñador…</p>,
});

export function CargadorDisenador(props: { catalogo: CatalogoDisenador; contexto: ContextoDisenador }) {
  return <Disenador {...props} />;
}
