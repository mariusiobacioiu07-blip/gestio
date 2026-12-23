"use client";

import { RotateCcw } from "lucide-react";
import { Welcome } from "@/components/help/Welcome";
import { buttonClass } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";

/** Armazón de una demostración interactiva: barra, perspectivas, reinicio y aviso. */
export function DemoShell<T extends string>({ name, backHref, tabs, tab, onTab, onReset, note = "Datos ficticios. Todo ocurre en tu navegador: no se envía nada y las operaciones se pierden al recargar.", welcome = true, children }: {
  name: string;
  backHref: string;
  tabs: { id: T; label: string; icon: React.ComponentType<{ className?: string }> }[];
  tab: T;
  onTab: (tab: T) => void;
  onReset: () => void;
  note?: string;
  /** Invitación a los recorridos. El primer acceso tiene la suya. */
  welcome?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-mist">
      <header className="border-b border-line bg-white">
        <div className="container-page flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <a href="/" aria-label="Gestio, ir al inicio" className="origin-left scale-90"><Logo /></a>
          <p className="rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-600">Demostración · {name}</p>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={onReset} className={buttonClass("soft", "sm")}>
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Reiniciar<span className="sr-only sm:not-sr-only"> demostración</span></span>
            </button>
            <a href={backHref} className={buttonClass("outline", "sm")}>Salir</a>
          </div>
        </div>
        {tabs.length > 0 && <nav aria-label="Perspectivas de la demostración" className="container-page">
          <ul className="flex gap-1 overflow-x-auto">
            {tabs.map(({ id, label, icon: Icon }) => (
              <li key={id} className="flex-1 sm:flex-none">
                <button type="button" aria-current={tab === id ? "page" : undefined} onClick={() => onTab(id)}
                  className="flex min-h-14 w-full flex-col items-center justify-center gap-1 border-b-3 border-transparent px-2 text-xs font-bold text-ink-500 aria-[current=page]:border-brand-600 aria-[current=page]:text-brand-600 sm:flex-row sm:gap-2 sm:px-5 sm:text-base">
                  <Icon className="size-5" />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>}
      </header>
      <main id="contenido" className="container-page pt-3 pb-28">
        <p className="mb-4 text-sm text-ink-500">
          {note}
        </p>
        {welcome && <Welcome />}
        {children}
      </main>
    </div>
  );
}
