import { Footer } from "./Footer";
import { Header } from "./Header";

/** Armazón común de las páginas públicas: enlace de salto, cabecera y pie. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-lg bg-brand-600 px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>
      <Header />
      <main id="contenido" className="flex flex-1 flex-col *:shrink-0 [&>:only-child]:grow">
        {children}
      </main>
      <Footer />
    </div>
  );
}
