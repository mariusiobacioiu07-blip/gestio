"use client";

import { ArrowLeft, ArrowRight, Check, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { RulesEditor } from "@/components/demo/RulesEditor";
import { Badge, Choice, Panel, ProgressBar, Segmented } from "@/components/demo/ui";
import { AssistantButton } from "@/components/help/Assistant";
import { useHelpSteps } from "@/components/help/HelpProvider";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import {
  actions, actionsFor, conditions, confirmLevels, controlDetails, destinations, fileKeys, introMethods, outcomeGroups,
  requirements, templates, triggers, units, type DeliveryConfig, type OutcomeGroup, type RequirementMode, type Rule, type TemplateId,
} from "@/features/deliveries/config";
import { useDeliveries } from "@/features/deliveries/store";
import { AssignStep, DestinationStep, TagEditor, toggle, type StepProps } from "./ConfigSteps";
import { ImportSimulator } from "./ImportSimulator";

const titles = ["Plantilla", "Introducción de entregas", "Asignación", "Control de mercancía", "Confirmación", "Destino de la información", "Automatizaciones", "Resumen"];
/** Ayuda de cada paso. */
const tips = [undefined, "comun.entrada", "comun.asignacion", "entregas.control", "entregas.requisitos", "entregas.destino", "entregas.reglas"];
const label = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id;
const emptyRule: Rule = { id: "", trigger: "completada", condition: "siempre", value: "", action: "archivar", active: true };

export function SetupWizard({ onFinish }: { onFinish: () => void }) {
  const { config, setConfig } = useDeliveries();
  const [step, setStep] = useState(0);
  useHelpSteps(setStep);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const set = (change: Partial<DeliveryConfig>) => setConfig({ ...config, ...change, modified: true });
  const templateName = templates.find((t) => t.id === config.template)!.name;
  const use = (id: TemplateId) => setConfig(structuredClone(templates.find((t) => t.id === id)!.config));

  useEffect(() => {
    if (first.current) first.current = false;
    else top.current?.scrollIntoView({ block: "start" });
  }, [step]);

  return (
    <div ref={top} className="mx-auto max-w-3xl scroll-mt-4 space-y-4">
      <div>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-brand-600">{step === 0 ? "Configura Entregas como al registrar tu empresa" : `Paso ${step} de 7`}</p>
            <div className="flex items-center gap-1"><h1 className="text-2xl font-extrabold tracking-tight">{titles[step]}</h1>{tips[step] && <InfoTip id={tips[step]} />}</div>
          </div>
          <Badge tone="blue">{templateName}{config.modified ? " · modificada" : ""}</Badge>
        </div>
        <ProgressBar label="Progreso del asistente" value={step} max={7} />
      </div>

      {step === 0 && (
        <>
          <Panel>
            <p className="text-lg font-bold">Puedes empezar ya, sin configurar nada.</p>
            <p className="mb-3 text-ink-500">
              Se usará {config.modified ? "tu configuración actual" : `la plantilla ${templateName}`}. Podrás ajustarla cuando quieras.
            </p>
            <div className="flex flex-wrap gap-2" data-tour="empezar">
              <button type="button" onClick={onFinish} className={buttonClass("primary", "lg", "w-full px-4 sm:w-auto sm:px-6")}><Play className="size-5" aria-hidden="true" /> Empezar la demostración</button>
              <button type="button" onClick={() => setStep(config.modified ? 7 : 1)} className={buttonClass("outline", "lg", "w-full px-4 sm:w-auto sm:px-6")}>Configuración avanzada</button>
            </div>
          </Panel>
          <AssistantButton />
          <h2 className="pt-2 text-lg font-extrabold">O elige otra plantilla</h2>
          <p className="text-ink-700">Son puntos de partida, no planes comerciales.</p>
          <ul className="grid gap-3 sm:grid-cols-3" data-tour="plantillas">
            {templates.map((t) => {
              const active = config.template === t.id;
              return (
                <li key={t.id} className={`flex flex-col rounded-2xl border-2 bg-white p-4 shadow-card ${active ? "border-brand-600" : "border-line"}`}>
                  <span className="flex items-center justify-between text-lg font-extrabold">{t.name}{active && <Check className="size-5 text-brand-600" aria-label="Seleccionada" />}</span>
                  <span className="mt-1 mb-3 block flex-1 text-sm text-ink-500">{t.summary}</span>
                  <button type="button" onClick={() => { use(t.id); onFinish(); }} className={buttonClass("soft", "sm")}>Probar<span className="sr-only"> {t.name}</span></button>
                  <button type="button" onClick={() => { use(t.id); setStep(1); }} className="mt-1 min-h-11 text-sm font-semibold text-brand-600 underline">Ajustar paso a paso<span className="sr-only">: {t.name}</span></button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {step === 1 && (
        <Panel>
          <Choice checked={config.quickOnly} onChange={(quickOnly) => set({ quickOnly })} label="Solo quiero sustituir WhatsApp"
            hint="El trabajador fotografía el documento, confirma y se envía. Sin rutas, clientes ni pedidos previos." />
          <fieldset className="mt-4">
            <legend className="mb-2 font-bold">¿Cómo entran las entregas?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {introMethods.map((m) => <Choice key={m.id} label={m.label} checked={config.intro.includes(m.id)} onChange={(on) => set({ intro: toggle(config.intro, m.id, on) })} />)}
            </div>
          </fieldset>
          <div className="mt-5">
            <h2 className="mb-2 font-bold">Prueba una importación</h2>
            <ImportSimulator methods={config.intro} />
          </div>
        </Panel>
      )}

      {step === 2 && <AssignStep config={config} set={set} />}

      {step === 3 && (
        <Panel>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 font-bold">¿Qué confirma el trabajador?</legend>
            {confirmLevels.map((l) => <Choice key={l.id} type="radio" name="level" label={l.label} hint={"hint" in l ? l.hint : undefined} checked={config.confirmLevel === l.id} onChange={() => set({ confirmLevel: l.id })} />)}
          </fieldset>
          <fieldset className="mt-5 grid gap-2 sm:grid-cols-2" disabled={config.confirmLevel === "general"}>
            <legend className="mb-2 font-bold">Comprobaciones por producto</legend>
            {controlDetails.map((d) => <Choice key={d.id} label={d.label} disabled={config.confirmLevel === "general"} checked={config.control.includes(d.id)} onChange={(on) => set({ control: toggle(config.control, d.id, on) })} />)}
          </fieldset>
          <div className="mt-4"><Choice checked={config.confirmAll} onChange={(confirmAll) => set({ confirmAll })} label="Permitir confirmar todo de una vez" /></div>
        </Panel>
      )}

      {step === 4 && <RequirementsStep config={config} set={set} />}
      {step === 5 && <DestinationStep config={config} set={set} />}
      {step === 6 && <RulesStep config={config} set={set} />}

      {step === 7 && <Summary config={config} onEdit={setStep} />}

      {step > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setStep(step - 1)} className={buttonClass("outline", "md")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
          {step < 7 ? (
            <button type="button" onClick={() => setStep(step + 1)} className={buttonClass("primary", "md", "ml-auto")}>Siguiente <ArrowRight className="size-5" aria-hidden="true" /></button>
          ) : (
            <button type="button" onClick={onFinish} className={buttonClass("primary", "md", "ml-auto")}><Play className="size-5" aria-hidden="true" /> Ver la demostración</button>
          )}
        </div>
      )}
    </div>
  );
}

function RequirementsStep({ config, set }: StepProps) {
  const [group, setGroup] = useState<OutcomeGroup>("completa");
  const modes: { id: RequirementMode; label: string }[] = [{ id: "obligatorio", label: "Obligatorio" }, { id: "opcional", label: "Opcional" }, { id: "no", label: "No" }];
  return (
    <Panel>
      <p className="mb-2 text-sm text-ink-500">Los requisitos pueden ser distintos según el resultado.</p>
      <Segmented label="Resultado de la entrega" value={group} onChange={setGroup} options={[...outcomeGroups]} />
      <ul className="mt-3 divide-y divide-line">
        {requirements.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span className="font-semibold">{r.label}</span>
            <Segmented label={r.label} value={config.requirements[group][r.id]} options={modes}
              onChange={(mode) => set({ requirements: { ...config.requirements, [group]: { ...config.requirements[group], [r.id]: mode } } })} />
          </li>
        ))}
      </ul>
      <TagEditor title="Campos personalizados" values={config.customFields} onChange={(customFields) => set({ customFields })}
        label="Nombre del nuevo campo" placeholder="Ej.: Temperatura de entrega" />
      <TagEditor title="Otros resultados propios (no realizada)" values={config.customOutcomes} onChange={(customOutcomes) => set({ customOutcomes })}
        label="Nombre del nuevo resultado" placeholder="Ej.: Sin sitio para descargar" />
    </Panel>
  );
}

const sectors = [
  { id: "electro", label: "Electrodomésticos" }, { id: "muebles", label: "Muebles" }, { id: "alimentacion", label: "Alimentación" },
  { id: "bebidas", label: "Bebidas" }, { id: "paqueteria", label: "Paquetería" },
];

function RulesStep({ config, set }: StepProps) {
  const signatureForced =
    config.requirements.completa.firma === "obligatorio" && config.requirements.parcial.firma === "obligatorio" ||
    config.rules.some((r) => r.active && r.action === "impedir" && r.condition === "siempre");
  return (
    <RulesEditor rules={config.rules} onChange={(rules) => set({ rules })} empty={emptyRule} triggers={triggers} conditions={conditions} actions={actions} actionsFor={actionsFor}
      fields={{ importe_mayor: { label: "Importe en euros", type: "number" }, sector: { label: "Sector", options: sectors } }}
      // «Superior a un importe» necesita el importe; el fin de jornada no depende de una entrega.
      forced={(trigger, draft) =>
        trigger === "importe" ? { condition: "importe_mayor", value: draft.condition === "importe_mayor" ? draft.value : "2000" }
        : trigger === "fin_jornada" ? { condition: "siempre", value: "" }
        : undefined}
      warning={(rule) => rule.active && rule.trigger === "sin_firma" && rule.action !== "impedir" && signatureForced ? "No llegará a ejecutarse: con esta configuración no se puede confirmar sin firma." : undefined} />
  );
}

function Summary({ config, onEdit }: { config: DeliveryConfig; onEdit: (step: number) => void }) {
  const names = (list: readonly { id: string; label: string }[], ids: string[]) => ids.map((id) => label(list, id)).join(", ") || "Ninguno";
  const sections: [number, string, string[]][] = [
    [1, "Introducción", [config.quickOnly ? "Modalidad rápida: solo fotografiar y enviar" : "Con rutas y entregas previas", names(introMethods, config.intro)]],
    [2, "Asignación", [
      label(units, config.assignBy),
      [config.planByDate && "Planificada por fecha", config.autoAssign && "Reparto automático por zona", config.allowUnassigned && "Se pueden coger sin asignar"].filter(Boolean).join(" · ") || "Sin complementos",
      config.freeOrder ? "Orden de paradas libre" : "Orden de paradas fijo",
    ]],
    [3, "Control", [label(confirmLevels, config.confirmLevel), config.confirmLevel === "general" ? "Sin comprobación por producto" : names(controlDetails, config.control), config.confirmAll ? "Se puede confirmar todo a la vez" : "Confirmación uno a uno"]],
    [4, "Requisitos obligatorios", outcomeGroups.map((g) => `${g.label}: ${names(requirements, requirements.filter((r) => config.requirements[g.id][r.id] === "obligatorio").map((r) => r.id))}`)],
    [5, "Destino", [names(destinations, config.destinations), config.review ? "Con revisión previa" : "Envío directo", `Archivos por: ${names(fileKeys, config.fileBy)}`]],
    [6, "Automatizaciones", config.rules.filter((r) => r.active).map((r) => `${label(triggers, r.trigger)} → ${label(actions, r.action)}`)],
  ];
  return (
    <div className="space-y-3">
      {sections.map(([step, title, lines]) => (
        <Panel key={title} title={title} action={<button type="button" onClick={() => onEdit(step)} className={buttonClass("soft", "sm")}>Modificar<span className="sr-only"> {title}</span></button>}>
          <ul className="space-y-1 text-sm text-ink-700">{lines.length ? lines.map((l) => <li key={l}>{l}</li>) : <li>Ninguna</li>}</ul>
        </Panel>
      ))}
    </div>
  );
}
