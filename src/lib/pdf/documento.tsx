import "server-only";
import path from "node:path";
import { Document, Font, G, Image, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { LOCKUP, NOMBRE, TRAZO_ROJO, TRAZO_VINO } from "@/components/marca/logo";
import { formatoFecha, formatoPesos } from "../formato";
import { NOMBRE_CUELLO, NOMBRE_MANGA, type Cuello, type Manga, type TipoDiseno } from "../tipos";
import type { ResumenTalles } from "../lista";

export interface DatosPdf {
  titulo: string; // "Pedido #1001" o "Resumen del pedido"
  fecha: Date;
  equipo: string;
  cliente?: { nombre: string; email: string; telefono?: string; localidad?: string };
  tela: string;
  disenos: { tipo: TipoDiseno; variante: { cuello: Cuello; manga: Manga }; precio: number; imagenes: string[] }[];
  integrantes: { tipo: TipoDiseno; nombre: string; numero: string | number; talle_camiseta: string; talle_short: string }[];
  resumen: ResumenTalles;
  total: number;
  conMarcaAgua: boolean;
  estado?: string;
  plazoSemanas?: number;
  referencia?: boolean; // archivos con modelo provisorio
}

// Tipografía de la marca (Saira). Los archivos se incluyen en el deploy desde next.config (outputFileTracingIncludes).
const fuentes = path.join(process.cwd(), "node_modules/@fontsource");
Font.register({
  family: "Saira",
  fonts: [
    { src: path.join(fuentes, "saira/files/saira-latin-400-normal.woff"), fontWeight: 400 },
    { src: path.join(fuentes, "saira/files/saira-latin-600-normal.woff"), fontWeight: 600 },
  ],
});
Font.register({ family: "Saira Condensed", src: path.join(fuentes, "saira-condensed/files/saira-condensed-latin-700-normal.woff"), fontWeight: 700 });
Font.registerHyphenationCallback((palabra) => [palabra]);

const NEGRO = "#000000";
const GRIS = "#E6E4DE";
const SUAVE = "#6C6A65";

const s = StyleSheet.create({
  pagina: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 36, fontSize: 9.5, fontFamily: "Saira", color: NEGRO, lineHeight: 1.5 },
  cabecera: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingBottom: 12, marginBottom: 16, borderBottom: `1pt solid ${NEGRO}` },
  rotulo: { fontSize: 7.5, letterSpacing: 0.7, textTransform: "uppercase", color: SUAVE },
  titulo: { fontSize: 15, fontWeight: 600, textAlign: "right" },
  subtitulo: { fontSize: 7.5, letterSpacing: 0.7, textTransform: "uppercase", color: SUAVE, marginTop: 16, marginBottom: 6 },
  fila: { flexDirection: "row", gap: 24 },
  datos: { width: "50%", borderTop: `0.5pt solid ${GRIS}` },
  dato: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, borderBottom: `0.5pt solid ${GRIS}` },
  datoClave: { color: SUAVE },
  datoValor: { fontWeight: 600, textAlign: "right", maxWidth: "70%" },
  disenos: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tarjetaDiseno: { width: "48.5%", border: `0.5pt solid ${GRIS}`, padding: 8 },
  imagenes: { flexDirection: "row", gap: 6, position: "relative" },
  imagen: { width: "49%", height: 150, objectFit: "contain", backgroundColor: "#F7F6F3" },
  marcaAgua: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", opacity: 0.12 },
  tabla: { borderTop: `1pt solid ${NEGRO}` },
  th: { flexDirection: "row", paddingVertical: 4, borderBottom: `0.5pt solid ${NEGRO}`, fontSize: 7.5, letterSpacing: 0.7, textTransform: "uppercase", color: SUAVE },
  tr: { flexDirection: "row", paddingVertical: 3.5, borderBottom: `0.5pt solid ${GRIS}` },
  dorsal: { fontFamily: "Saira Condensed", fontWeight: 700, fontSize: 11 },
  total: { marginTop: 16, paddingTop: 10, borderTop: `1pt solid ${NEGRO}`, flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  pie: { position: "absolute", bottom: 22, left: 36, right: 36, fontSize: 7.5, color: SUAVE, flexDirection: "row", justifyContent: "space-between" },
});

/** Lockup horizontal a color (fondo claro), con los vectores originales del manual. */
function LogoPdf({ ancho }: { ancho: number }) {
  const l = LOCKUP.horizontal;
  return (
    <Svg viewBox={`0 0 ${l.ancho} ${l.alto}`} style={{ width: ancho, height: (ancho * l.alto) / l.ancho }}>
      <Path d={TRAZO_ROJO} fill="#DA291C" />
      <Path d={TRAZO_VINO} fill="#540000" />
      <G transform={l.nombre}>
        <Path d={NOMBRE} fill="#000000" />
      </G>
    </Svg>
  );
}

/** Marca de agua: el símbolo en una sola tinta (negro). */
function MarcaAgua() {
  return (
    <Svg viewBox="0 0 222.1 110.78" style={{ width: 150, height: 75, transform: "rotate(-18deg)" }}>
      <Path d={TRAZO_ROJO} fill="#000000" />
      <Path d={TRAZO_VINO} fill="#000000" />
    </Svg>
  );
}

function Dato({ clave, valor }: { clave: string; valor: string }) {
  return (
    <View style={s.dato}>
      <Text style={s.datoClave}>{clave}</Text>
      <Text style={s.datoValor}>{valor}</Text>
    </View>
  );
}


const col = (w: string) => ({ width: w });

function Resumen({ titulo, datos }: { titulo: string; datos: Record<string, number> }) {
  const talles = Object.entries(datos);
  if (!talles.length) return null;
  return (
    <View style={s.dato}>
      <Text style={s.datoClave}>{titulo}</Text>
      <Text style={s.datoValor}>{talles.map(([t, n]) => `${t} × ${n}`).join("   ")}</Text>
    </View>
  );
}

function DocumentoPedido({ d }: { d: DatosPdf }) {
  const jugadores = d.integrantes.filter((i) => i.tipo === "jugador").length;
  const arqueros = d.integrantes.length - jugadores;
  return (
    <Document title={`${d.titulo} · ${d.equipo}`} author="Reetech">
      <Page size="A4" style={s.pagina}>
        <View style={s.cabecera}>
          <LogoPdf ancho={150} />
          <View>
            <Text style={[s.rotulo, { textAlign: "right" }]}>{formatoFecha(d.fecha)}</Text>
            <Text style={s.titulo}>{d.titulo}</Text>
          </View>
        </View>

        <View style={s.fila}>
          <View style={s.datos}>
            <Dato clave="Equipo" valor={d.equipo} />
            {d.cliente && <Dato clave="Cliente" valor={d.cliente.nombre} />}
            {d.cliente && <Dato clave="Email" valor={d.cliente.email} />}
            {d.cliente?.telefono && <Dato clave="Teléfono" valor={d.cliente.telefono} />}
            {d.cliente?.localidad && <Dato clave="Localidad" valor={d.cliente.localidad} />}
          </View>
          <View style={s.datos}>
            <Dato clave="Tela" valor={d.tela} />
            {d.estado && <Dato clave="Estado" valor={d.estado} />}
            <Dato clave="Conjuntos" valor={`${d.integrantes.length} (${jugadores} jugadores, ${arqueros} arqueros)`} />
            {d.plazoSemanas && <Dato clave="Entrega" valor={`${d.plazoSemanas} semanas desde el pago`} />}
          </View>
        </View>

        <Text style={s.subtitulo}>Diseños</Text>
        <View style={s.disenos}>
          {d.disenos.map((dis) => (
            <View key={dis.tipo} style={s.tarjetaDiseno} wrap={false}>
              <Text style={{ fontWeight: 600 }}>{dis.tipo === "jugador" ? "Jugador" : "Arquero"}</Text>
              <Text style={{ color: SUAVE, marginBottom: 6 }}>
                Cuello {NOMBRE_CUELLO[dis.variante.cuello].toLowerCase()} · Manga {NOMBRE_MANGA[dis.variante.manga].toLowerCase()} · {formatoPesos(dis.precio)} por conjunto
              </Text>
              <View style={s.imagenes}>
                {dis.imagenes.length ? (
                  // eslint-disable-next-line jsx-a11y/alt-text
                  dis.imagenes.map((src) => <Image key={src} src={src} style={s.imagen} />)
                ) : (
                  <Text style={{ color: SUAVE }}>Sin imágenes del diseño.</Text>
                )}
                {d.conMarcaAgua && (
                  <View style={s.marcaAgua}>
                    <MarcaAgua />
                  </View>
                )}
              </View>
            </View>
          ))}
        </View>
        {d.referencia && <Text style={{ marginTop: 6, color: "#540000" }}>Imágenes generadas con el modelo 3D provisorio: son una referencia visual.</Text>}

        <Text style={s.subtitulo}>Lista de jugadores</Text>
        <View style={s.tabla}>
          <View style={s.th} fixed>
            <Text style={col("8%")}>#</Text>
            <Text style={col("40%")}>Nombre</Text>
            <Text style={col("12%")}>Número</Text>
            <Text style={col("15%")}>Camiseta</Text>
            <Text style={col("12%")}>Short</Text>
            <Text style={col("13%")}>Tipo</Text>
          </View>
          {d.integrantes.map((i, n) => (
            <View key={n} style={s.tr} wrap={false}>
              <Text style={col("8%")}>{n + 1}</Text>
              <Text style={col("40%")}>{i.nombre}</Text>
              <Text style={[col("12%"), s.dorsal]}>{i.numero}</Text>
              <Text style={col("15%")}>{i.talle_camiseta}</Text>
              <Text style={col("12%")}>{i.talle_short}</Text>
              <Text style={col("13%")}>{i.tipo === "arquero" ? "Arquero" : "Jugador"}</Text>
            </View>
          ))}
        </View>

        <Text style={s.subtitulo}>Resumen por talle</Text>
        <Resumen titulo="Jugadores · camiseta" datos={d.resumen.jugador.camiseta} />
        <Resumen titulo="Jugadores · short" datos={d.resumen.jugador.short} />
        <Resumen titulo="Arqueros · camiseta" datos={d.resumen.arquero.camiseta} />
        <Resumen titulo="Arqueros · short" datos={d.resumen.arquero.short} />

        <View style={s.total} wrap={false}>
          <Text style={s.rotulo}>Total</Text>
          <Text style={{ fontWeight: 600, fontSize: 16 }}>{formatoPesos(d.total)}</Text>
        </View>
        <Text style={{ marginTop: 6, color: SUAVE }}>El envío se coordina aparte con Reetech y no está incluido en el total.</Text>

        <View style={s.pie} fixed>
          <Text>Reetech · Rendimiento a medida</Text>
          <Text render={({ pageNumber, totalPages }) => `${d.titulo} · página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export function generarPdf(datos: DatosPdf): Promise<Buffer> {
  return renderToBuffer(<DocumentoPedido d={datos} />);
}
