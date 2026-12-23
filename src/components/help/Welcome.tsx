"use client";

import { Compass } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { tours } from "@/content/help/es/tours";
import { withWelcome } from "@/features/help/progress";
import { useHelp } from "./HelpProvider";

const profile = { config: "Configurar", empresa: "Empresa", trabajador: "Trabajador", almacen: "Almacén", visitante: "La web" } as const;

/** Bienvenida de cada módulo. No bloquea la pantalla y desaparece al elegir. */
export function Welcome() {
  const { context, progress, updateProgress, setActive } = useHelp();
  const mine = tours.filter((t) => t.module === context.module && t.view !== "config");
  if (!progress || context.view !== "config" || progress.welcomed.includes(context.module) || !mine.length) return null;
  const done = () => updateProgress((p) => withWelcome(p, context.module));
  return (
    <section aria-labelledby="bienvenida" className="mx-auto mb-4 max-w-3xl rounded-2xl bg-ink-900 p-4 text-white sm:p-5">
      <h2 id="bienvenida" className="flex items-center gap-2 text-lg font-extrabold"><Compass className="size-6 shrink-0" aria-hidden="true" /> ¿Es tu primera vez aquí?</h2>
      <p className="mt-1 mb-3 text-slate-300">Elige un papel y te lo enseñamos sobre la propia pantalla. Puedes parar cuando quieras.</p>
      <div className="flex flex-wrap gap-2">
        {mine.map((t) => (
          <button key={t.id} type="button" className={buttonClass("soft", "sm")} onClick={() => { done(); setActive({ kind: "tour", id: t.id, step: 0 }); }}>
            {profile[t.view]}<span className="sr-only">: empezar recorrido</span>
          </button>
        ))}
        <button type="button" onClick={done} className="min-h-11 px-3 text-sm font-semibold underline">Ahora no</button>
      </div>
    </section>
  );
}
