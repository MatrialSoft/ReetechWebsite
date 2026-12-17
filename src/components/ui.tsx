import type { ReactNode } from "react";

/** Avisos dentro de la paleta: neutros para información, vino y rojo para lo que requiere atención. */
export function Aviso({ tipo = "info", children }: { tipo?: "info" | "error" | "exito" | "alerta"; children: ReactNode }) {
  const estilos = {
    info: "border-l-slate-400 bg-slate-50 text-slate-800",
    exito: "border-l-negro bg-slate-100 text-negro",
    alerta: "border-l-vino bg-red-50 text-vino",
    error: "border-l-rojo bg-red-50 text-red-800",
  }[tipo];
  return (
    <div role={tipo === "error" ? "alert" : "status"} className={`border border-l-[3px] border-slate-200 px-4 py-3 text-sm leading-relaxed ${estilos}`}>
      {children}
    </div>
  );
}

export function Contenedor({ children, angosto = false }: { children: ReactNode; angosto?: boolean }) {
  return <div className={`mx-auto w-full px-4 py-10 md:py-14 ${angosto ? "max-w-md" : "max-w-6xl"}`}>{children}</div>;
}

export function TituloPagina({ children, bajada, rotulo }: { children: ReactNode; bajada?: ReactNode; rotulo?: string }) {
  return (
    <div className="mb-8">
      {rotulo && <p className="rotulo mb-3">{rotulo}</p>}
      <h1 className="titulo text-3xl md:text-4xl">{children}</h1>
      {bajada && <p className="mt-3 max-w-2xl text-slate-600">{bajada}</p>}
    </div>
  );
}
