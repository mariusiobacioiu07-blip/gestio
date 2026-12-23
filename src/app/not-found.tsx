import type { Metadata } from "next";
import { SiteShell } from "@/components/layout/SiteShell";
import { buttonClass } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Página no encontrada — Gestio" };

export default function NotFound() {
  return (
    <SiteShell>
      <div className="bg-mist">
        <div className="container-page flex flex-col items-center py-24 text-center">
          <h1 className="text-[clamp(2rem,8vw,3.5rem)] leading-tight font-extrabold tracking-[-0.04em]">Página no encontrada</h1>
          <p className="mt-4 text-lg text-ink-700">La dirección que has abierto no existe.</p>
          <a href="/" className={buttonClass("primary", "md", "mt-8")}>
            Volver al inicio
          </a>
        </div>
      </div>
    </SiteShell>
  );
}
