import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/disenar", "/galeria", "/quienes-somos", "/contacto"].map((ruta) => ({
    url: `${SITE_URL}${ruta}`,
    changeFrequency: ruta === "/galeria" ? "weekly" : "monthly",
    priority: ruta === "" ? 1 : 0.7,
  }));
}
