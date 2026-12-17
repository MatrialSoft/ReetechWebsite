import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { LOCKUP, NOMBRE, TRAZO_ROJO, TRAZO_VINO } from "@/components/marca/logo";

export const alt = "Reetech · Rendimiento a medida";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fuente = (archivo: string) => readFile(path.join(process.cwd(), "node_modules/@fontsource", archivo));

// Imagen para compartir: fondo negro, lockup en versión negativa (el vino pasa a blanco hueso).
export default async function ImagenOg() {
  const [saira400, saira600] = await Promise.all([fuente("saira/files/saira-latin-400-normal.woff"), fuente("saira/files/saira-latin-600-normal.woff")]);
  const l = LOCKUP.horizontal;
  const anchoLogo = 420;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#000000", color: "#ffffff", fontFamily: "Saira" }}>
        <svg width={anchoLogo} height={(anchoLogo * l.alto) / l.ancho} viewBox={`0 0 ${l.ancho} ${l.alto}`}>
          <path d={TRAZO_ROJO} fill="#DA291C" />
          <path d={TRAZO_VINO} fill="#E6E4DE" />
          <g transform={l.nombre}>
            <path d={NOMBRE} fill="#FFFFFF" />
          </g>
        </svg>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 68, fontWeight: 600, lineHeight: 1.1, letterSpacing: -1 }}>Diseñá el conjunto de tu equipo</div>
          <div style={{ marginTop: 24, fontSize: 30, color: "rgba(255,255,255,0.65)" }}>Camisetas y shorts de fútbol fabricados a pedido</div>
          <div style={{ marginTop: 40, fontSize: 20, letterSpacing: 4, textTransform: "uppercase", color: "rgba(255,255,255,0.5)" }}>Rendimiento a medida</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Saira", data: saira400, weight: 400, style: "normal" },
        { name: "Saira", data: saira600, weight: 600, style: "normal" },
      ],
    },
  );
}
