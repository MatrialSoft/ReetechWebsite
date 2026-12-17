import Link from "next/link";
import { Simbolo } from "@/components/marca/logo";

export default function NoEncontrada() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-start px-4 py-24 md:py-32">
      <Simbolo version="color" className="w-24" titulo="" />
      <p className="rotulo mt-10">Error 404</p>
      <h1 className="titulo mt-3 text-4xl md:text-5xl">Esta página no existe</h1>
      <p className="mt-4 max-w-lg text-slate-600">Puede que el enlace esté mal escrito o que la página se haya movido.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-oscuro">
          Ir al inicio
        </Link>
        <Link href="/disenar" className="btn btn-secundario">
          Abrir el diseñador
        </Link>
      </div>
    </div>
  );
}
