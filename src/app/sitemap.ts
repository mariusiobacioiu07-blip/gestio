import type { MetadataRoute } from "next";
import { site } from "@/content/site";

const paths = [
  "/",
  "/herramientas.html",
  "/facturas.html",
  "/albaranes.html",
  "/presupuestos.html",
  "/nominas.html",
  "/contratos.html",
  "/gastos.html",
  "/contacto.html",
  "/aviso-legal.html",
  "/privacidad.html",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: `${site.url}${path}` }));
}
