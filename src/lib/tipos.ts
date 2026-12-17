// Tipos de las tablas (docs/SPEC.md, sección 5).

export type Rol = "cliente" | "administrador";
export type TipoDiseno = "jugador" | "arquero";
export type Prenda = "camiseta" | "short";
export type Cuello = "redondo" | "v" | "polo";
export type Manga = "corta" | "larga";

export const CUELLOS: Cuello[] = ["redondo", "v", "polo"];
export const MANGAS: Manga[] = ["corta", "larga"];
export const NOMBRE_CUELLO: Record<Cuello, string> = { redondo: "Redondo", v: "En V", polo: "Polo" };
export const NOMBRE_MANGA: Record<Manga, string> = { corta: "Corta", larga: "Larga" };

export type EstadoPedido =
  | "en_revision"
  | "cambios_pedidos"
  | "aprobado_pendiente_pago"
  | "pagado"
  | "en_produccion"
  | "listo_para_entregar"
  | "entregado"
  | "cancelado";

export interface Perfil {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  proveedor: "email" | "google";
  rol: Rol;
  creado_en: string;
}

export interface Equipo {
  id: string;
  usuario_id: string;
  nombre: string;
  creado_en: string;
}

export interface Categoria {
  id: string;
  nombre: string;
  slug: string;
  orden: number;
}

export interface GaleriaImagen {
  id: string;
  url: string;
  texto_alt: string;
  categoria_id: string;
  orden: number;
  visible: boolean;
}

export interface ZonaColor {
  id: string;
  nombre: string;
  color: string;
}

export interface PlantillaDiseno {
  id: string;
  nombre: string;
  svg_url: string;
  zonas_color: ZonaColor[];
  miniatura_url: string | null;
  activa: boolean;
  orden: number;
}

export interface VariantePrenda {
  id: string;
  prenda: Prenda;
  cuello: Cuello | null;
  manga: Manga | null;
  modelo_url: string | null;
  plantilla_uv_url: string | null;
  activa: boolean;
}

export interface Tela {
  id: string;
  nombre: string;
  descripcion: string;
  precio_conjunto: number;
  activa: boolean;
  orden: number;
}

export interface AdicionalPrecio {
  id: string;
  variable: "cuello" | "manga";
  opcion: Cuello | Manga;
  monto: number;
}

export interface Talle {
  id: string;
  prenda: Prenda;
  etiqueta: string;
  orden: number;
}

export interface Tipografia {
  id: string;
  nombre: string;
  archivo_url: string | null;
  usuario_id: string | null;
  por_defecto: boolean;
}

export interface PreviewUrls {
  frente?: string;
  espalda?: string;
  /** Rutas en el bucket privado, sin marca de agua (solo panel). */
  frente_limpia?: string;
  espalda_limpia?: string;
}

export interface Diseno {
  id: string;
  usuario_id: string;
  equipo_id: string;
  tipo: TipoDiseno;
  codigo_publico: string | null;
  variante_id: string | null;
  plantilla_id: string | null;
  estado_editor: unknown;
  preview_urls: PreviewUrls;
  archivos_produccion: Record<string, unknown>;
  creado_en: string;
  actualizado_en: string;
}

export interface CopiaDiseno {
  id: string;
  tipo: TipoDiseno;
  variante: { cuello: Cuello; manga: Manga };
  estado_editor: unknown;
  preview_urls: PreviewUrls;
}

export interface Pedido {
  id: string;
  numero: number;
  usuario_id: string;
  equipo_id: string;
  diseno_jugador_id: string | null;
  diseno_arquero_id: string | null;
  copia_disenos: { jugador: CopiaDiseno; arquero: CopiaDiseno | null; arquero_usa_jugador: boolean };
  tela_id: string;
  total: number;
  estado: EstadoPedido;
  nota_revision: string | null;
  aprobado_en: string | null;
  pagado_en: string | null;
  nombre_cliente: string;
  apellido_cliente: string;
  email_cliente: string;
  nombre_equipo: string;
  telefono: string;
  localidad: string;
  mp_preference_id: string | null;
  mp_payment_id: string | null;
  pdf_url: string | null;
  creado_en: string;
  actualizado_en: string;
}

export interface PedidoJugador {
  id: string;
  pedido_id: string;
  tipo: TipoDiseno;
  nombre: string;
  numero: number;
  talle_camiseta: string;
  talle_short: string;
  precio_unitario: number;
  orden: number;
}
