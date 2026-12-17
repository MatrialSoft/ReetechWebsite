import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : undefined;
  } catch {
    return undefined;
  }
})();

const nextConfig: NextConfig = {
  // El sitio depende de la sesión en casi todas las páginas: se renderiza dinámicamente.
  serverExternalPackages: ["@react-pdf/renderer"],
  // Tipografías de la marca que usa el PDF (se leen del disco en el servidor).
  outputFileTracingIncludes: Object.fromEntries(
    ["/api/pdf/lista", "/api/pedidos/[id]/pdf", "/api/webhooks/mercadopago", "/opengraph-image"].map((ruta) => [
      ruta,
      [
        "./node_modules/@fontsource/saira/files/saira-latin-400-normal.woff",
        "./node_modules/@fontsource/saira/files/saira-latin-600-normal.woff",
        "./node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-700-normal.woff",
      ],
    ]),
  ),
  images: {
    remotePatterns: supabaseHost ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }] : [],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
