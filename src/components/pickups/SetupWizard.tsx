"use client";

import { ArrowLeft, ArrowRight, Check, Play, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AssignStep, DestinationStep, TagEditor, toggle } from "@/components/deliveries/ConfigSteps";
import { RulesEditor } from "@/components/demo/RulesEditor";
import { Badge, Choice, Field, inputClass, Panel, ProgressBar, Segmented } from "@/components/demo/ui";
import { AssistantButton } from "@/components/help/Assistant";
import { useHelpSteps } from "@/components/help/HelpProvider";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { destinations, introMethods, units, type DeliveryConfig } from "@/features/deliveries/config";
import { uid } from "@/features/deliveries/logic";
import {
  actions, actionsFor, applyProfile, baseChecks, breachModes, checkLabel, checkModes, conditions, profiles, proofGroups, proofs, receiptChannels, templates, triggers, unplannedModes,
  type PickupConfig, type ProofGroup, type ProofMode, type Rule, type TemplateId,
} from "@/features/pickups/config";
import type { CheckMode } from "@/features/pickups/types";
import { usePickups } from "@/features/pickups/store";
import { ImportOrders } from "./NewOrder";

const titles = ["Plantilla", "Entrada de órdenes", "Asignación", "Condiciones de recogida", "Móvil y justificantes", "Reprogramación y almacén", "Destino de la información", "Automatizaciones", "Resumen"];
const last = titles.length - 1;
const label = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id;
const emptyRule: Rule = { id: "", trigger: "recogida", condition: "siempre", value: "", action: "archivar", active: true };
type StepProps = { config: PickupConfig; set: (change: Partial<PickupConfig>) => void };

export function SetupWizard({ onFinish }: { onFinish: () => void }) {
  const { config, setConfig } = usePickups();
  const [step, setStep] = useState(0);
  useHelpSteps(setStep);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const set = (change: Partial<PickupConfig>) => setConfig({ ...config, ...change, modified: true });
  const setShared = (change: Partial<DeliveryConfig>) => set({ shared: { ...config.shared, ...change } });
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
            <p className="text-sm font-bold text-brand-600">{step === 0 ? "Configura Recogidas a tu manera" : `Paso ${step} de ${last}`}</p>
            <h1 className="text-2xl font-extrabold tracking-tight">{titles[step]}</h1>
          </div>
          <Badge tone="blue">{templateName}{config.modified ? " · modificada" : ""}</Badge>
        </div>
        <ProgressBar label="Progreso del asistente" value={step} max={last} />
      </div>

      {step === 0 && (
        <>
          <Panel>
            <p className="text-lg font-bold">Puedes empezar ya, sin configurar nada.</p>
            <p className="mb-3 text-ink-500">Se usará {config.modified ? "tu configuración actual" : `la plantilla ${templateName}, pensada para reparto`}.</p>
            <div className="flex flex-wrap gap-2" data-tour="empezar">
              <button type="button" onClick={onFinish} className={buttonClass("primary", "lg", "w-full px-4 sm:w-auto sm:px-6")}><Play className="size-5" aria-hidden="true" /> Empezar la demostración</button>
              <button type="button" onClick={() => setStep(config.modified ? last : 1)} className={buttonClass("outline", "lg", "w-full px-4 sm:w-auto sm:px-6")}>Configuración avanzada</button>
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
        <Panel title="¿Cómo entran las órdenes?" action={<InfoTip id="comun.entrada" />}>
          <div className="grid gap-2 sm:grid-cols-2">
            {introMethods.filter((m) => m.id !== "movil").map((m) => <Choice key={m.id} label={m.label} checked={config.shared.intro.includes(m.id)} onChange={(on) => setShared({ intro: toggle(config.shared.intro, m.id, on) })} />)}
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Choice checked={config.multiLine} onChange={(multiLine) => set({ multiLine })} label="Permitir varios productos en una orden" hint="Si no, cada producto distinto tiene la suya." />
            <Choice checked={config.recurring} onChange={(recurring) => set({ recurring })} label="Servicios periódicos" hint="Cada periodo genera una orden nueva." />
          </div>
          <h3 className="mt-5 mb-2 font-bold">Prueba una importación</h3>
          <ImportOrders methods={config.shared.intro} />
        </Panel>
      )}
      {step === 2 && <><HelpLine id="comun.asignacion">Entregas y recogidas de una tienda van en la misma visita.</HelpLine><AssignStep config={config.shared} set={setShared} plural="visitas" /></>}
      {step === 3 && <ChecksStep config={config} set={set} />}
      {step === 4 && <PhoneStep config={config} set={set} />}
      {step === 5 && <FollowStep config={config} set={set} />}
      {step === 6 && <><HelpLine id="recogidas.envios">Aquí va el expediente interno. La copia de la tienda se elige en el paso 4.</HelpLine><DestinationStep config={config.shared} set={setShared} /></>}
      {step === 7 && (
        <>
          <HelpLine id="recogidas.reglas">Las reglas se ejecutan al llegar los datos a la empresa.</HelpLine>
          <RulesEditor rules={config.rules} onChange={(rules) => set({ rules })} empty={emptyRule} triggers={triggers} conditions={conditions} actions={actions} actionsFor={actionsFor}
            fields={{ intentos: { label: "Número de intentos fallidos", type: "number" }, producto: { label: "Texto del producto" } }} />
        </>
      )}
      {step === last && <Summary config={config} onEdit={setStep} />}

      {step > 0 && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setStep(step - 1)} className={buttonClass("outline", "md")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
          {step < last
            ? <button type="button" onClick={() => setStep(step + 1)} className={buttonClass("primary", "md", "ml-auto")}>Siguiente <ArrowRight className="size-5" aria-hidden="true" /></button>
            : <button type="button" onClick={onFinish} className={buttonClass("primary", "md", "ml-auto")}><Play className="size-5" aria-hidden="true" /> Ver la demostración</button>}
        </div>
      )}
    </div>
  );
}

function HelpLine({ id, children }: { id: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-2"><p className="text-sm text-ink-700">{children}</p><InfoTip id={id} /></div>;
}

function ChecksStep({ config, set }: StepProps) {
  const { setConfig } = usePickups();
  const [rule, setRule] = useState({ product: "", check: "embalaje", mode: "obligatorio" as CheckMode });
  const all = [...baseChecks.map((c) => ({ id: c.id as string, label: c.label, hint: c.hint as string | undefined })), ...config.customChecks.map((c) => ({ id: c, label: c, hint: undefined }))];
  return (
    <>
      <Panel title="¿Qué recoges?" action={<InfoTip id="recogidas.perfil" />}>
        <div className="grid gap-2 sm:grid-cols-2">{profiles.map((p) => <Choice key={p.id} type="radio" name="perfil" label={p.label} hint={p.hint} checked={config.profile === p.id} onChange={() => setConfig(applyProfile(config, p.id))} />)}</div>
        <p className="mt-2 text-sm text-ink-500">Al elegir una actividad se cambian solo las condiciones de este paso.</p>
      </Panel>
      <Panel title="Condiciones de la empresa" action={<InfoTip id="recogidas.condiciones" />}>
        <ul className="divide-y divide-line">
          {all.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><span className="font-semibold">{c.label}</span>{c.hint && <span className="block text-sm text-ink-500">{c.hint}</span>}</span>
              <Segmented label={c.label} value={config.checks[c.id] ?? "no"} options={checkModes} onChange={(mode) => set({ checks: { ...config.checks, [c.id]: mode } })} />
            </li>
          ))}
        </ul>
        <TagEditor title="Condiciones propias" values={config.customChecks} label="Nombre de la condición" placeholder="Ej.: Vaciado de agua"
          onChange={(customChecks) => set({ customChecks, checks: Object.fromEntries([...Object.entries(config.checks).filter(([id]) => baseChecks.some((c) => c.id === id) || customChecks.includes(id)), ...customChecks.filter((c) => !config.checks[c]).map((c) => [c, "obligatorio"])]) })} />
      </Panel>
      <Panel title="Excepciones por producto">
        <p className="mb-2 text-sm text-ink-500">Se aplican por encima de la empresa. Lo que diga cada orden manda sobre las dos.</p>
        <ul className="space-y-2">{config.productRules.map((r) => <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-mist px-3 py-2 text-sm"><span>Si contiene «{r.product}»: <b>{checkLabel(r.check)}</b>, {label(checkModes, r.mode).toLowerCase()}</span><button type="button" aria-label={`Quitar excepción de ${r.product}`} className="grid size-11 place-items-center" onClick={() => set({ productRules: config.productRules.filter((x) => x.id !== r.id) })}><Trash2 className="size-4" aria-hidden="true" /></button></li>)}</ul>
        <form className="mt-2 grid items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (rule.product.trim()) { set({ productRules: [...config.productRules, { ...rule, product: rule.product.trim(), id: uid("prd") }] }); setRule({ ...rule, product: "" }); } }}>
          <Field label="El producto contiene"><input className={inputClass} placeholder="Ej.: televisor" value={rule.product} onChange={(e) => setRule({ ...rule, product: e.target.value })} /></Field>
          <Field label="Condición"><select className={inputClass} value={rule.check} onChange={(e) => setRule({ ...rule, check: e.target.value })}>{all.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
          <Field label="Se exige"><select className={inputClass} value={rule.mode} onChange={(e) => setRule({ ...rule, mode: e.target.value as CheckMode })}>{checkModes.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
          <button type="submit" className={buttonClass("soft", "md")}><Plus className="size-4" aria-hidden="true" /> Añadir<span className="sr-only"> excepción</span></button>
        </form>
      </Panel>
      <Panel title="Si no se cumple algo obligatorio" action={<InfoTip id="recogidas.incumplimiento" />}>
        <div className="grid gap-2 sm:grid-cols-3">{breachModes.map((m) => <Choice key={m.id} type="radio" name="incumplimiento" label={m.label} hint={m.hint} checked={config.onBreach === m.id} onChange={() => set({ onBreach: m.id })} />)}</div>
      </Panel>
    </>
  );
}

function PhoneStep({ config, set }: StepProps) {
  const [group, setGroup] = useState<ProofGroup>("retirada");
  const modes: { id: ProofMode; label: string }[] = [{ id: "obligatorio", label: "Obligatorio" }, { id: "opcional", label: "Opcional" }, { id: "no", label: "No" }];
  return (
    <>
      <Panel title="Firmas y pruebas" action={<InfoTip id="recogidas.pruebas" />}>
        <Segmented label="Resultado de la visita" value={group} onChange={setGroup} options={[...proofGroups]} />
        <ul className="mt-3 divide-y divide-line">
          {proofs.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="font-semibold">{p.label}</span>
              <Segmented label={p.label} value={config.proofs[group][p.id]} options={modes} onChange={(mode) => set({ proofs: { ...config.proofs, [group]: { ...config.proofs[group], [p.id]: mode } } })} /></li>
          ))}
        </ul>
      </Panel>
      <Panel title="Cómo recibe la tienda su copia" action={<InfoTip id="recogidas.copia" />}>
        <div className="grid gap-2 sm:grid-cols-2">{receiptChannels.map((c) => <Choice key={c.id} label={c.label} checked={config.receipts.includes(c.id)} onChange={(on) => set({ receipts: toggle(config.receipts, c.id, on) })} />)}</div>
      </Panel>
      <Panel title="Recogidas imprevistas" action={<InfoTip id="recogidas.imprevistas" />}>
        <div className="grid gap-2 sm:grid-cols-3">{unplannedModes.map((m) => <Choice key={m.id} type="radio" name="imprevistas" label={m.label} hint={m.hint} checked={config.unplanned === m.id} onChange={() => set({ unplanned: m.id })} />)}</div>
        {config.unplanned === "autorizacion" && <div className="mt-2"><Choice checked={config.warehouseApproves} onChange={(warehouseApproves) => set({ warehouseApproves })} label="El almacén también puede autorizar" hint="Si no, solo la oficina." /></div>}
      </Panel>
    </>
  );
}

function NumberField({ label: text, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <Field label={text}><input type="number" min="0" max="365" className={inputClass} value={value} onChange={(e) => onChange(Math.max(0, Math.min(365, Math.round(Number(e.target.value) || 0))))} /></Field>;
}

function FollowStep({ config, set }: StepProps) {
  return (
    <>
      <Panel title="Después de un intento fallido" action={<InfoTip id="recogidas.reprogramar" />}>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice type="radio" name="reprogramar" checked={config.reprogram === "oficina"} onChange={() => set({ reprogram: "oficina" })} label="Decide la oficina" hint="Queda en Pendientes hasta que alguien elija." />
          <Choice type="radio" name="reprogramar" checked={config.reprogram === "automatica"} onChange={() => set({ reprogram: "automatica" })} label="Próxima visita automática" hint="Se añade sola a la siguiente visita compatible." />
        </div>
      </Panel>
      <Panel title="Avisos" action={<InfoTip id="recogidas.avisos" />}>
        <p className="mb-2 text-sm text-ink-500">Con 0 se desactiva. Ningún aviso cancela ni pausa una orden.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <NumberField label="Días abierta" value={config.warnDays} onChange={(warnDays) => set({ warnDays })} />
          <NumberField label="Intentos fallidos" value={config.warnAttempts} onChange={(warnAttempts) => set({ warnAttempts })} />
          <NumberField label="Mismo motivo seguido" value={config.warnSame} onChange={(warnSame) => set({ warnSame })} />
        </div>
      </Panel>
      <Panel title="Recepción en destino" action={<InfoTip id="recogidas.recepcion" />}>
        <div className="grid gap-2 sm:grid-cols-2">
          <Choice type="radio" name="control" checked={config.control === "simple"} onChange={() => set({ control: "simple" })} label="Control simple" hint="Quien recibe también verifica." />
          <Choice type="radio" name="control" checked={config.control === "doble"} onChange={() => set({ control: "doble" })} label="Doble control" hint="Verifica otra persona." />
          <Choice checked={config.verifySerial} onChange={(verifySerial) => set({ verifySerial })} label="Exigir la serie al recibir" hint="Solo en productos con número de serie." />
        </div>
        <div className="mt-3 max-w-60"><NumberField label="Avisar si lleva en tránsito (días)" value={config.transitDays} onChange={(transitDays) => set({ transitDays })} /></div>
      </Panel>
    </>
  );
}

function Summary({ config, onEdit }: { config: PickupConfig; onEdit: (step: number) => void }) {
  const names = (list: readonly { id: string; label: string }[], ids: string[]) => ids.map((id) => label(list, id)).join(", ") || "Ninguno";
  const needed = Object.entries(config.checks).filter(([, m]) => m === "obligatorio").map(([id]) => checkLabel(id));
  const sections: [number, string, string[]][] = [
    [1, "Entrada", [names(introMethods, config.shared.intro.filter((m) => m !== "movil")), config.multiLine ? "Varios productos por orden" : "Una orden por producto", config.recurring ? "Con servicios periódicos" : "Sin servicios periódicos"]],
    [2, "Asignación", [label(units, config.shared.assignBy), config.shared.freeOrder ? "Orden de paradas libre" : "Orden de paradas fijo"]],
    [3, "Condiciones", [label(profiles, config.profile), `Obligatorio: ${needed.join(", ") || "nada"}`, label(breachModes, config.onBreach), ...(config.productRules.length ? [`${config.productRules.length} excepción(es) por producto`] : [])]],
    [4, "Móvil", [...proofGroups.map((g) => `${g.label}: ${names(proofs, proofs.filter((p) => config.proofs[g.id][p.id] === "obligatorio").map((p) => p.id))}`), `Copia de la tienda: ${names(receiptChannels, config.receipts)}`, `Imprevistas: ${label(unplannedModes, config.unplanned).toLowerCase()}`]],
    [5, "Reprogramación y almacén", [config.reprogram === "oficina" ? "Decide la oficina" : "Próxima visita automática", `Avisos: ${config.warnDays || "—"} días, ${config.warnAttempts || "—"} intentos, ${config.warnSame || "—"} veces el mismo motivo`, config.control === "doble" ? "Doble control" : "Control simple"]],
    [6, "Destino", [names(destinations, config.shared.destinations), config.shared.review ? "Con revisión previa" : "Envío directo"]],
    [7, "Automatizaciones", config.rules.filter((r) => r.active).map((r) => `${label(triggers, r.trigger)} → ${label(actions, r.action)}`)],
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
