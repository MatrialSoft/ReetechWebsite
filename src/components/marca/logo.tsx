/**
 * Logo Reetech (Manual de marca v1.0, secciones 2 a 4).
 * Los trazos son los vectores originales del manual: no se redibujan ni se deforman.
 * - Se escala siempre por ancho; la altura sale sola.
 * - Sobre fondo oscuro: versión "negativo" (el vino pasa a blanco hueso) o "blanco". Nunca el vino.
 * - En una sola tinta, los dos trazos y el nombre van del mismo color.
 */

export const SIMBOLO_ANCHO = 222.1;
export const SIMBOLO_ALTO = 110.78;

export const TRAZO_ROJO =
  "M72.44 82.89C64.49 82.7 56.53 82.5 48.82 83.75C41.1 85 33.63 87.68 26.16 90.37C15.93 96.34 6.87 102.87 0 110.44C81.3 83.97 129.41 101.5 162.5 110.78C181.34 79.82 203.91 108.98 211.46 76.26C63.52 63.32 222.1 95.98 72.44 82.89Z";
export const TRAZO_VINO =
  "M48.82 83.75C56.53 82.5 64.49 82.7 72.44 82.89L181.8 0.55C180.44 0.43 179.12 0.32 177.86 0.24C176.6 0.15 175.42 0.1 174.06 0.06C172.69 0.02 171.12 0 169.71 0.01C168.3 0.01 167.06 0.04 165.65 0.11C164.23 0.17 162.64 0.27 160.91 0.42C159.18 0.57 157.31 0.78 155.69 0.98C154.07 1.19 152.69 1.4 151.47 1.61C150.24 1.81 149.16 2.02 148.08 2.24C147 2.46 145.91 2.69 145.04 2.89C144.18 3.09 143.49 3.26 143.04 3.37C142.59 3.48 142.33 3.54 142.05 3.62C136.28 49.09 70.32 64.59 26.16 90.37C33.63 87.68 41.1 85 48.82 83.75Z";

export type VersionLogo = "color" | "negativo" | "blanco" | "rojo" | "negro";

const COLORES: Record<VersionLogo, { rojo: string; vino: string; nombre: string }> = {
  color: { rojo: "#DA291C", vino: "#540000", nombre: "#000000" },
  negativo: { rojo: "#DA291C", vino: "#E6E4DE", nombre: "#FFFFFF" },
  blanco: { rojo: "#FFFFFF", vino: "#FFFFFF", nombre: "#FFFFFF" },
  rojo: { rojo: "#DA291C", vino: "#DA291C", nombre: "#DA291C" },
  negro: { rojo: "#000000", vino: "#000000", nombre: "#000000" },
};

function Trazos({ version }: { version: VersionLogo }) {
  const c = COLORES[version];
  return (
    <>
      <path fill={c.rojo} d={TRAZO_ROJO} />
      <path fill={c.vino} d={TRAZO_VINO} />
    </>
  );
}

interface PropsLogo {
  version?: VersionLogo;
  className?: string;
  /** Texto accesible; vacío si el logo es decorativo. */
  titulo?: string;
}

/** Símbolo solo (etiquetas, favicon, marca de agua). */
export function Simbolo({ version = "color", className, titulo = "Reetech" }: PropsLogo) {
  return (
    <svg viewBox={`0 0 ${SIMBOLO_ANCHO} ${SIMBOLO_ALTO}`} className={className} role={titulo ? "img" : undefined} aria-label={titulo || undefined} aria-hidden={titulo ? undefined : true}>
      <Trazos version={version} />
    </svg>
  );
}

/**
 * "REETECH" en Saira SemiBold 600 con interletrado de 160 milésimas, convertido a vectores
 * (el manual pide no reemplazar el nombre por texto suelto). Unidades de la fuente: alto 704, ancho 5168.
 */
export const NOMBRE_ANCHO = 5168;
export const NOMBRE_ALTO = 704;
export const NOMBRE =
  "M82 0V-688H411Q478 -688 518.5 -673.0Q559 -658 580.0 -629.5Q601 -601 608.5 -560.5Q616 -520 616 -470Q616 -435 610.0 -395.0Q604 -355 583.5 -321.0Q563 -287 519 -271L629 0H479L384 -252Q378 -252 372 -252H224V0ZM224 -367H354Q396 -367 420.0 -372.0Q444 -377 456.0 -388.5Q468 -400 471.0 -419.5Q474 -439 474.0 -470.0Q474 -501 471.0 -521.0Q468 -541 457.0 -552.0Q446 -563 421.5 -568.0Q397 -573 355 -573H224ZM918.0 0V-688H1388.0V-572H1060.0V-405H1341.0V-289H1060.0V-116H1388.0V0ZM1685.0 0V-688H2155.0V-572H1827.0V-405H2108.0V-289H1827.0V-116H2155.0V0ZM2590.0 0V-568H2391.0V-688H2931.0V-568H2732.0V0ZM3194.0 0V-688H3664.0V-572H3336.0V-405H3617.0V-289H3336.0V-116H3664.0V0ZM4228.0 8Q4152.0 8 4101.0 -2.0Q4050.0 -12 4018.0 -36.0Q3986.0 -60 3969.5 -100.0Q3953.0 -140 3947.0 -200.0Q3941.0 -260 3941.0 -344Q3941.0 -428 3947.0 -488.0Q3953.0 -548 3969.5 -588.0Q3986.0 -628 4018.0 -652.0Q4050.0 -676 4101.0 -686.0Q4152.0 -696 4228.0 -696Q4257.0 -696 4288.5 -694.0Q4320.0 -692 4349.0 -688.0Q4378.0 -684 4398.0 -679V-570Q4371.0 -573 4346.0 -575.5Q4321.0 -578 4299.5 -579.0Q4278.0 -580 4263.0 -580Q4212.0 -580 4179.0 -576.0Q4146.0 -572 4126.5 -559.5Q4107.0 -547 4098.0 -521.5Q4089.0 -496 4086.0 -453.0Q4083.0 -410 4083.0 -344Q4083.0 -279 4086.0 -235.5Q4089.0 -192 4098.0 -166.5Q4107.0 -141 4126.5 -128.5Q4146.0 -116 4179.0 -112.0Q4212.0 -108 4263.0 -108Q4296.0 -108 4335.0 -111.0Q4374.0 -114 4402.0 -118V-7Q4380.0 -3 4350.0 0.5Q4320.0 4 4288.5 6.0Q4257.0 8 4228.0 8ZM4692.0 0V-688H4834.0V-407H5108.0V-688H5250.0V0H5108.0V-285H4834.0V0Z";
const NOMBRE_ORIGEN = "translate(-82 696)";

// Lockup horizontal: separación = 15 % del ancho del símbolo; el nombre centrado en la altura del símbolo.
const H_SEPARACION = SIMBOLO_ANCHO * 0.15;
const H_ESCALA = (SIMBOLO_ALTO * 0.25) / NOMBRE_ALTO;
const H_ANCHO = SIMBOLO_ANCHO + H_SEPARACION + NOMBRE_ANCHO * H_ESCALA;

// Lockup vertical: el nombre mide lo mismo que el símbolo; separación = 10 % de su altura.
const V_ESCALA = SIMBOLO_ANCHO / NOMBRE_ANCHO;
const V_SEPARACION = SIMBOLO_ALTO * 0.1;
const V_ALTO = SIMBOLO_ALTO + V_SEPARACION + NOMBRE_ALTO * V_ESCALA;

export const LOCKUP = {
  horizontal: { ancho: H_ANCHO, alto: SIMBOLO_ALTO, nombre: `translate(${SIMBOLO_ANCHO + H_SEPARACION} ${(SIMBOLO_ALTO - NOMBRE_ALTO * H_ESCALA) / 2}) scale(${H_ESCALA}) ${NOMBRE_ORIGEN}` },
  vertical: { ancho: SIMBOLO_ANCHO, alto: V_ALTO, nombre: `translate(0 ${SIMBOLO_ALTO + V_SEPARACION}) scale(${V_ESCALA}) ${NOMBRE_ORIGEN}` },
};

export function coloresLogo(version: VersionLogo) {
  return COLORES[version];
}

export function Logo({ version = "color", className, titulo = "Reetech", variante = "horizontal" }: PropsLogo & { variante?: "horizontal" | "vertical" }) {
  const l = LOCKUP[variante];
  return (
    <svg viewBox={`0 0 ${l.ancho} ${l.alto}`} className={className} role="img" aria-label={titulo}>
      <Trazos version={version} />
      <path fill={COLORES[version].nombre} d={NOMBRE} transform={l.nombre} />
    </svg>
  );
}
