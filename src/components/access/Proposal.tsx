"use client";

import { ArrowLeft, ArrowRight, Check, ChevronDown, HelpCircle, RefreshCw } from "lucide-react";
import { Gaps } from "@/components/config/Gaps";
import { AdviceBadge, MoreInfo } from "@/components/config/Options";
import { Templates } from "@/components/config/Templates";
import { Panel } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { activeModules, isOn } from "@/features/catalog/catalog";
import { accessQuestions, advise, adviceIn, pendingQuestions, relevant, uncovered, type Advice } from "@/features/catalog/recommend";
import type { Access } from "@/features/catalog/storage";
import type { PickupConfig } from "@/features/pickups/config";
import { Title } from "./Access";

const parts: { status: Advice["status"]; text: string; open: boolean }[] = [
  { status: "recomendado", text: "Sale de lo que has contestado.", open: true },
  { status: "general", text: "No sale de tus respuestas: es un punto de partida que suele servir. Si contestas lo que falta, se ajusta.", open: true },
  { status: "opcional", text: "Compatible con tu forma de trabajar, pero no hace falta.", open: false },
  { status: "despues", text: "Conviene dejarlo para cuando ya trabajes con soltura.", open: false },
];

export function Proposal({ access, stale, onPropose, onChoose, onAdjust, onAccept, onBack, onQuestions }: {
  access: Access; stale: boolean; onPropose: () => void; onChoose: (config: PickupConfig) => void; onAdjust: (config?: PickupConfig) => void; onAccept: () => void; onBack: () => void; onQuestions: () => void;
}) {
  const answered = Object.keys(relevant(access.answers)).length > 0;
  const pending = answered ? pendingQuestions(access.answers) : [];
  const none = uncovered(access.answers);
  const groups = answered ? adviceIn(advise(access.answers), activeModules(access.config)) : [];
  return (
    <div className="space-y-4">
      <div data-tour="propuesta">
        <Title>{none ? "Gestio todavía no cubre lo que necesitas" : answered ? "Esta es la propuesta para tu empresa" : "Elige un punto de partida"}</Title>
        <p className="mt-1 text-ink-700">{none ? "Puedes explorar la demostración con Entregas y Recogidas activadas como ejemplo. No es una recomendación para tu empresa." : answered ? "Se ha preparado con reglas fijas. Cada opción dice si sale de tus respuestas o es una sugerencia general. Nada es definitivo: decides tú." : "Las tres plantillas se pueden cambiar por completo."}</p>
      </div>
      {answered && (
        <>
          {stale && (
            <div role="status" className="rounded-2xl bg-amber-50 p-4 text-amber-900">
              <p className="font-semibold">Tu configuración actual no es la de esta propuesta, porque la has cambiado a mano o has contestado otra cosa.</p>
              <button type="button" onClick={onPropose} className={buttonClass("outline", "sm", "mt-2")}><RefreshCw className="size-4" aria-hidden="true" /> Usar la propuesta tal cual</button>
            </div>
          )}
          {pending.length > 0 && (
            <div className="rounded-2xl bg-white p-4 shadow-card" data-falta={pending.length}>
              <p className="font-bold">{pending.length === 1 ? "Queda 1 pregunta sin contestar" : `Quedan ${pending.length} preguntas sin contestar`}</p>
              <p className="text-sm text-ink-700">No damos nada por supuesto: lo que depende de ellas aparece como «Sugerencia general».</p>
              <button type="button" onClick={onQuestions} className={buttonClass("soft", "sm", "mt-2")}><HelpCircle className="size-4" aria-hidden="true" /> Contestar lo que falta</button>
            </div>
          )}
          <Gaps answers={access.answers} />
          {parts.map((part) => {
            const list = groups.map((g) => ({ ...g, options: g.options.filter((o) => o.status === part.status) })).filter((g) => g.options.length);
            const count = list.reduce((n, g) => n + g.options.length, 0);
            if (!count) return null;
            return (
              <details key={part.status} open={part.open} className="group rounded-2xl bg-white p-4 shadow-card">
                <summary className="flex min-h-11 cursor-pointer items-center gap-2"><AdviceBadge status={part.status} /><span className="font-bold">{count}</span><ChevronDown className="ml-auto size-5 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                <p className="mb-2 text-sm text-ink-500">{part.text}</p>
                {list.map(({ group, options }) => (
                  <section key={group.id} className="border-t border-line py-2">
                    <h2 className="font-extrabold">{group.title}</h2>
                    <ul>
                      {options.map(({ option, why, ask }) => (
                        <li key={option.id} className="flex items-start gap-2 py-1">
                          <Check className={`mt-1 size-4 shrink-0 ${isOn(option, access.config) ? "text-green-800" : "opacity-0"}`} aria-hidden="true" />
                          <p className="min-w-0 flex-1 text-sm"><b>{option.name}</b>{isOn(option, access.config) && <span className="sr-only"> (activada)</span>}. {part.status === "recomendado" || part.status === "general" ? why : option.text.short}{ask && <span className="block text-ink-500">Depende de: {accessQuestions.find((q) => q.id === ask)!.text}</span>}</p>
                          <MoreInfo id={option.id} name={option.name} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </details>
            );
          })}
        </>
      )}
      <div className="flex flex-wrap gap-2" data-tour="decidir">
        <button type="button" onClick={onBack} className={buttonClass("outline", "md")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
        {answered && <button type="button" onClick={onAccept} className={buttonClass("soft", "md")}>Aceptar y ver el resumen</button>}
        <button type="button" onClick={() => onAdjust()} className={buttonClass("primary", "md", "ml-auto max-sm:px-4 max-sm:whitespace-normal")}>Revisar apartado por apartado <ArrowRight className="size-5" aria-hidden="true" /></button>
      </div>
      <Panel title={answered ? "O parte de una plantilla" : "Plantillas"}><Templates config={access.config} onChoose={onChoose} onCustomize={onAdjust} /></Panel>
    </div>
  );
}
