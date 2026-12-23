"use client";

import { ArrowLeft, ArrowRight, Check, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, Choice, Field, inputClass, Panel, ProgressBar, Segmented, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import {
  actions, assignModes, conditions, confirmLevels, controlDetails, destinations, fileKeys, introMethods, outcomeGroups,
  requirements, templates, triggers, type DeliveryConfig, type OutcomeGroup, type RequirementMode, type Rule,
} from "@/features/deliveries/config";
import { filePath, uid } from "@/features/deliveries/logic";
import { useDeliveries } from "@/features/deliveries/store";
import { ImportSimulator } from "./ImportSimulator";

const titles = ["Plantilla", "Introducción de entregas", "Asignación", "Control de mercancía", "Confirmación", "Destino de la información", "Automatizaciones", "Resumen"];
const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));
const label = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id;
const emptyRule: Rule = { id: "", trigger: "completada", condition: "siempre", value: "", action: "archivar", active: true };

export function SetupWizard({ onFinish }: { onFinish: () => void }) {
  const { config, setConfig } = useDeliveries();
  const [step, setStep] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const set = (change: Partial<DeliveryConfig>) => setConfig({ ...config, ...change, modified: true });
  const templateName = templates.find((t) => t.id === config.template)!.name;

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
            <h1 className="text-2xl font-extrabold tracking-tight">{titles[step]}</h1>
          </div>
          <Badge tone="blue">{templateName}{config.modified ? " · modificada" : ""}</Badge>
        </div>
        <ProgressBar label="Progreso del asistente" value={step} max={7} />
      </div>

      {step === 0 && (
        <>
          <p className="text-ink-700">Son puntos de partida, no planes comerciales. Todo se puede cambiar después.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {templates.map((t) => {
              const active = config.template === t.id;
              return (
                <button key={t.id} type="button" aria-pressed={active} onClick={() => { setConfig(structuredClone(t.config)); setStep(1); }}
                  className="rounded-2xl border-2 border-line bg-white p-4 text-left shadow-card aria-pressed:border-brand-600">
                  <span className="flex items-center justify-between text-lg font-extrabold">{t.name}{active && <Check className="size-5 text-brand-600" aria-hidden="true" />}</span>
                  <span className="mt-1 block text-sm text-ink-500">{t.summary}</span>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={onFinish} className="min-h-11 font-semibold text-brand-600 underline">Saltar y ver la demostración</button>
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

      {step === 2 && (
        <Panel>
          <fieldset>
            <legend className="mb-2 font-bold">¿Cómo se reparten las entregas?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {assignModes.map((m) => <Choice key={m.id} label={m.label} checked={config.assignment.includes(m.id)} onChange={(on) => set({ assignment: toggle(config.assignment, m.id, on) })} />)}
            </div>
          </fieldset>
          <p className="mt-3 text-sm text-ink-500">Las entregas se pueden reasignar durante la jornada desde el panel.</p>
          <div className="mt-4">
            <Choice checked={config.freeOrder} onChange={(freeOrder) => set({ freeOrder })} label="El trabajador puede cambiar el orden de las paradas"
              hint="Si no, debe respetar el orden establecido." />
          </div>
        </Panel>
      )}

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

type StepProps = { config: DeliveryConfig; set: (change: Partial<DeliveryConfig>) => void };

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

function TagEditor({ title, label, placeholder, values, onChange }: { title: string; label: string; placeholder: string; values: string[]; onChange: (values: string[]) => void }) {
  const [text, setText] = useState("");
  return (
    <div className="mt-4">
      <h2 className="font-bold">{title}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {values.map((value) => (
          <li key={value}>
            <button type="button" onClick={() => onChange(values.filter((v) => v !== value))} aria-label={`Quitar ${value}`} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-mist px-3 text-sm font-semibold">
              {value} <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const value = text.trim(); if (value && !values.includes(value)) onChange([...values, value]); setText(""); }}>
        <input className={inputClass} aria-label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className={buttonClass("soft", "sm")}>Añadir<span className="sr-only">: {title}</span></button>
      </form>
    </div>
  );
}

function DestinationStep({ config, set }: StepProps) {
  const [recipient, setRecipient] = useState<DeliveryConfig["recipients"][number]>({ channel: "correo", department: "", value: "" });
  const channels = config.destinations.includes("correo") || config.destinations.includes("whatsapp");
  return (
    <Panel>
      <p className="mb-2 text-sm text-ink-500">Todas las integraciones son simuladas: no se conecta ni se envía nada.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {destinations.map((d) => <Choice key={d.id} label={d.label} checked={config.destinations.includes(d.id)} onChange={(on) => set({ destinations: toggle(config.destinations, d.id, on) })} />)}
      </div>
      {channels && (
        <div className="mt-5">
          <h2 className="font-bold">Destinatarios y departamentos</h2>
          <ul className="mt-2 space-y-2">
            {config.recipients.map((r, i) => (
              <li key={`${r.value}-${i}`} className="flex items-center justify-between gap-2 rounded-xl bg-mist px-3 py-2 text-sm">
                <span className="min-w-0 break-words"><b>{r.department}</b> · {r.channel === "correo" ? "Correo" : "WhatsApp"} · {r.value}</span>
                <button type="button" aria-label={`Quitar ${r.department}`} onClick={() => set({ recipients: config.recipients.filter((_, n) => n !== i) })} className="grid size-11 shrink-0 place-items-center"><Trash2 className="size-4" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
          <form className="mt-2 grid gap-2 sm:grid-cols-[9rem_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (recipient.department.trim() && recipient.value.trim()) { set({ recipients: [...config.recipients, recipient] }); setRecipient({ ...recipient, department: "", value: "" }); } }}>
            <select className={inputClass} aria-label="Canal" value={recipient.channel} onChange={(e) => setRecipient({ ...recipient, channel: e.target.value as "correo" | "whatsapp" })}>
              <option value="correo">Correo</option>
              <option value="whatsapp">WhatsApp</option>
            </select>
            <input className={inputClass} aria-label="Departamento" placeholder="Departamento" value={recipient.department} onChange={(e) => setRecipient({ ...recipient, department: e.target.value })} />
            <input className={inputClass} aria-label="Dirección o número (ficticio)" placeholder="Dato ficticio" value={recipient.value} onChange={(e) => setRecipient({ ...recipient, value: e.target.value })} />
            <button type="submit" className={buttonClass("soft", "sm")}>Añadir</button>
          </form>
        </div>
      )}
      <fieldset className="mt-5 grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 font-bold">¿Revisión antes de enviar?</legend>
        <Choice type="radio" name="review" label="Revisar en el panel antes" checked={config.review} onChange={() => set({ review: true })} />
        <Choice type="radio" name="review" label="Enviar directamente" checked={!config.review} onChange={() => set({ review: false })} />
      </fieldset>
      <fieldset className="mt-5">
        <legend className="mb-2 font-bold">Organizar archivos por</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {fileKeys.map((k) => <Choice key={k.id} label={k.label} checked={config.fileBy.includes(k.id)} onChange={(on) => set({ fileBy: toggle(config.fileBy, k.id, on) })} />)}
        </div>
        <p className="mt-2 rounded-xl bg-mist px-3 py-2 text-sm break-words">
          Ejemplo: {filePath(config, { fecha: "2027-01-15", trabajador: "Laura Vidal", vehiculo: "Furgón 1", cliente: "Muebles Rivera", factura: "F-1007", operacion: "entrega" })}
        </p>
      </fieldset>
    </Panel>
  );
}

function RulesStep({ config, set }: StepProps) {
  const [draft, setDraft] = useState<Rule | null>(null);
  const save = () => {
    if (!draft) return;
    set({ rules: draft.id ? config.rules.map((r) => (r.id === draft.id ? draft : r)) : [...config.rules, { ...draft, id: uid("rule") }] });
    setDraft(null);
  };
  return (
    <Panel title="Cuando ocurra → condición → acción" action={<button type="button" onClick={() => setDraft(emptyRule)} className={buttonClass("soft", "sm")}><Plus className="size-4" aria-hidden="true" /> Añadir regla</button>}>
      <ul className="space-y-2">
        {config.rules.map((rule) => {
          const name = `${label(triggers, rule.trigger)} → ${label(actions, rule.action)}`;
          return (
            <li key={rule.id} className={`rounded-xl border border-line p-3 ${rule.active ? "bg-white" : "bg-mist"}`}>
              <p className="font-bold">{name}</p>
              <p className="text-sm text-ink-500">{label(conditions, rule.condition)}{rule.value && ` ${rule.value}`}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="size-5 accent-brand-600" checked={rule.active} onChange={(e) => set({ rules: config.rules.map((r) => (r.id === rule.id ? { ...r, active: e.target.checked } : r)) })} />
                  Activa<span className="sr-only">: {name}</span>
                </label>
                <button type="button" onClick={() => setDraft(rule)} className="ml-auto grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600" aria-label={`Editar regla: ${name}`}><Pencil className="size-4" aria-hidden="true" /></button>
                <button type="button" onClick={() => set({ rules: config.rules.filter((r) => r.id !== rule.id) })} className="grid size-11 place-items-center rounded-xl bg-red-50 text-red-800" aria-label={`Eliminar regla: ${name}`}><Trash2 className="size-4" aria-hidden="true" /></button>
              </div>
            </li>
          );
        })}
      </ul>
      <Sheet open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.id ? "Editar regla" : "Nueva regla"}>
        {draft && (
          <div className="space-y-3">
            <Field label="Cuando ocurra">
              <select className={inputClass} value={draft.trigger} onChange={(e) => setDraft({ ...draft, trigger: e.target.value as Rule["trigger"] })}>
                {triggers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
            <Field label="Condición">
              <select className={inputClass} value={draft.condition} onChange={(e) => setDraft({ ...draft, condition: e.target.value as Rule["condition"], value: "" })}>
                {conditions.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
            {draft.condition === "importe_mayor" && <Field label="Importe en euros"><input type="number" min="0" className={inputClass} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></Field>}
            {draft.condition === "sector" && (
              <Field label="Sector">
                <select className={inputClass} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })}>
                  <option value="">Elige un sector</option>
                  <option value="electro">Electrodomésticos</option><option value="muebles">Muebles</option><option value="alimentacion">Alimentación</option><option value="bebidas">Bebidas</option><option value="paqueteria">Paquetería</option>
                </select>
              </Field>
            )}
            <Field label="Ejecutar acción">
              <select className={inputClass} value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value as Rule["action"] })}>
                {actions.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
            <button type="button" onClick={save} disabled={draft.condition !== "siempre" && !draft.value} className={buttonClass("primary", "md", "w-full disabled:opacity-50")}>Guardar regla</button>
          </div>
        )}
      </Sheet>
    </Panel>
  );
}

function Summary({ config, onEdit }: { config: DeliveryConfig; onEdit: (step: number) => void }) {
  const names = (list: readonly { id: string; label: string }[], ids: string[]) => ids.map((id) => label(list, id)).join(", ") || "Ninguno";
  const sections: [number, string, string[]][] = [
    [1, "Introducción", [config.quickOnly ? "Modalidad rápida: solo fotografiar y enviar" : "Con rutas y entregas previas", names(introMethods, config.intro)]],
    [2, "Asignación", [names(assignModes, config.assignment), config.freeOrder ? "Orden de paradas libre" : "Orden de paradas fijo"]],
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
