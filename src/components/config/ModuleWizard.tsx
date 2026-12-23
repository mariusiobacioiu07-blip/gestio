"use client";

/** Asistente de una funcionalidad: las mismas opciones del catálogo, paso a paso. */
import { ArrowLeft, ArrowRight, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, Panel, ProgressBar } from "@/components/demo/ui";
import { AssistantButton } from "@/components/help/Assistant";
import { useHelpGroup, useHelpSteps } from "@/components/help/HelpProvider";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { groupOf } from "@/features/catalog/catalog";
import type { GroupId } from "@/features/catalog/types";
import { templates, type PickupConfig } from "@/features/pickups/config";
import { OptionsProvider } from "./Options";
import { GroupStep } from "./steps";
import { ConfigSummary } from "./Summary";
import { Templates } from "./Templates";

export type WizardStep = { group: GroupId; title: string; tip?: string; note?: string; extra?: React.ReactNode };

export function ModuleWizard({ lead, config, change, steps, onFinish }: { lead: string; config: PickupConfig; change: (next: PickupConfig) => void; steps: WizardStep[]; onFinish: () => void }) {
  const [step, setStep] = useState(0);
  useHelpSteps(setStep);
  useHelpGroup(steps[step - 1]?.group);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const last = steps.length + 1;
  const current = steps[step - 1];
  const templateName = templates.find((t) => t.id === config.template)!.name;
  useEffect(() => {
    if (first.current) first.current = false;
    else top.current?.scrollIntoView({ block: "start" });
  }, [step]);
  return (
    <OptionsProvider config={config} change={change}>
      <div ref={top} className="mx-auto max-w-3xl scroll-mt-4 space-y-4">
        <div>
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-brand-600">{step === 0 ? lead : `Paso ${step} de ${last}`}</p>
              <div className="flex items-center gap-1"><h1 className="text-2xl font-extrabold tracking-tight">{step === 0 ? "Plantilla" : step === last ? "Resumen" : current.title}</h1>{current?.tip && <InfoTip id={current.tip} />}</div>
            </div>
            <Badge tone="blue">{templateName}{config.modified ? " · modificada" : ""}</Badge>
          </div>
          <ProgressBar label="Progreso del asistente" value={step} max={last} />
          {current && <p className="mt-2 text-ink-700">{groupOf(current.group).intro} {current.note}</p>}
        </div>

        {step === 0 && (
          <>
            <Panel>
              <p className="text-lg font-bold">Puedes empezar ya, sin configurar nada.</p>
              <p className="mb-3 text-ink-500">Se usará {config.modified ? "tu configuración actual" : `la plantilla ${templateName}`}. Podrás ajustarla cuando quieras.</p>
              <div className="flex flex-wrap gap-2" data-tour="empezar">
                <button type="button" onClick={onFinish} className={buttonClass("primary", "lg", "w-full px-4 sm:w-auto sm:px-6")}><Play className="size-5" aria-hidden="true" /> Empezar la demostración</button>
                <button type="button" onClick={() => setStep(config.modified ? last : 1)} className={buttonClass("outline", "lg", "w-full px-4 sm:w-auto sm:px-6")}>Configuración avanzada</button>
              </div>
            </Panel>
            <p className="rounded-xl bg-white p-3 text-sm shadow-card">Esto es solo una parte de Gestio. <a href="/primer-acceso" className="inline-flex min-h-11 items-center font-semibold text-brand-600 underline">Prueba el primer acceso de una empresa completa</a></p>
            <AssistantButton />
            <h2 className="pt-2 text-lg font-extrabold">O elige otra plantilla</h2>
            <Templates config={config} onChoose={(next) => { change(next); onFinish(); }} onCustomize={(next) => { change(next); setStep(1); }} />
          </>
        )}
        {current && <GroupStep key={current.group} group={current.group} extra={current.extra} />}
        {step === last && <ConfigSummary config={config} onEdit={(group) => setStep(steps.findIndex((s) => s.group === group) + 1)} />}

        {step > 0 && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setStep(step - 1)} className={buttonClass("outline", "md")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
            {step < last
              ? <button type="button" onClick={() => setStep(step + 1)} className={buttonClass("primary", "md", "ml-auto")}>Siguiente <ArrowRight className="size-5" aria-hidden="true" /></button>
              : <button type="button" onClick={onFinish} className={buttonClass("primary", "md", "ml-auto")}><Play className="size-5" aria-hidden="true" /> Ver la demostración</button>}
          </div>
        )}
      </div>
    </OptionsProvider>
  );
}
