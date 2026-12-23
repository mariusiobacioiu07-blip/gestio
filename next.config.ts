import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async rewrites() {
    // Fichas de producto servidas desde Supabase (antes definido en vercel.json).
    return [{ source: "/productos/:slug", destination: "/api/producto?slug=:slug" }];
  },
  async redirects() {
    // Las herramientas gratuitas enlazan a "index.html" como su portada:
    // esa portada vive ahora en /herramientas.html.
    return [{ source: "/index.html", destination: "/herramientas.html", permanent: false }];
  },
};

export default nextConfig;
