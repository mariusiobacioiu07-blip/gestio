import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async rewrites() {
    // Fichas de producto servidas desde Supabase (antes definido en vercel.json).
    return [
      { source: "/productos/:slug", destination: "/api/producto?slug=:slug" },
      // Direcciones que las páginas heredadas declaran como canónicas.
      { source: "/pro", destination: "/pro.html" },
      { source: "/excel-facturacion", destination: "/excel-facturacion.html" },
    ];
  },
  async redirects() {
    // Las herramientas gratuitas enlazan a "index.html" como su portada:
    // esa portada vive ahora en /herramientas.html.
    return [
      { source: "/index.html", destination: "/herramientas.html", permanent: false },
      // Las páginas heredadas siguen enlazando a las direcciones terminadas en ".html".
      { source: "/contacto.html", destination: "/contacto", permanent: false },
      { source: "/aviso-legal.html", destination: "/aviso-legal", permanent: false },
      { source: "/privacidad.html", destination: "/privacidad", permanent: false },
    ];
  },
};

export default nextConfig;
