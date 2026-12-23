import type { MetadataRoute } from "next";
import { site } from "@/content/site";

// Las herramientas gratuitas son provisionales y no se anuncian a los buscadores.
const paths = [
  "/",
  "/contacto.html",
  "/aviso-legal.html",
  "/privacidad.html",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: `${site.url}${path}` }));
}
