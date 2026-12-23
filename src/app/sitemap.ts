import type { MetadataRoute } from "next";
import { site } from "@/content/site";

const paths = ["/", "/contacto", "/aviso-legal", "/privacidad", "/cookies", "/terminos"];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: `${site.url}${path}` }));
}
