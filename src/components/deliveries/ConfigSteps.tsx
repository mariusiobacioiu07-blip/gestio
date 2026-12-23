"use client";

/** Pasos de configuración que comparten las funcionalidades de calle: asignación, destinos y listas propias. */
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Choice, inputClass, Panel } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { destinations, fileKeys, units, type DeliveryConfig } from "@/features/deliveries/config";
import { folderPath } from "@/features/deliveries/logic";

export const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));
export type StepProps = { config: DeliveryConfig; set: (change: Partial<DeliveryConfig>) => void };

export function AssignStep({ config, set, plural = "entregas" }: StepProps & { plural?: string }) {
  return (
    <Panel>
      <fieldset>
        <legend className="mb-2 font-bold">¿A quién se asignan las {plural}?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {units.map((u) => <Choice key={u.id} type="radio" name="unit" label={u.label} hint={u.hint} checked={config.assignBy === u.id} onChange={() => set({ assignBy: u.id })} />)}
        </div>
      </fieldset>
      <fieldset className="mt-5 grid gap-2 sm:grid-cols-2">
        <legend className="mb-2 font-bold">Además</legend>
        <Choice checked={config.planByDate} onChange={(planByDate) => set({ planByDate })} label="Planificar por fecha" hint="El móvil muestra un día cada vez." />
        <Choice checked={config.autoAssign} onChange={(autoAssign) => set({ autoAssign })} label="Asignar automáticamente mediante reglas" hint="Las entregas nuevas se reparten por zona." />
        <Choice checked={config.allowUnassigned} onChange={(allowUnassigned) => set({ allowUnassigned })} label="Permitir coger entregas sin asignar" hint="Aparecen en el móvil." />
        <Choice checked={config.freeOrder} onChange={(freeOrder) => set({ freeOrder })} label="El trabajador puede cambiar el orden de las paradas" hint="Si no, respeta el orden establecido." />
      </fieldset>
      <p className="mt-3 text-sm text-ink-500">Las entregas se pueden reasignar durante la jornada desde el panel.</p>
    </Panel>
  );
}

export function TagEditor({ title, label, placeholder, values, onChange }: { title: string; label: string; placeholder: string; values: string[]; onChange: (values: string[]) => void }) {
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

export function DestinationStep({ config, set }: StepProps) {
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
        <p className="mb-2 text-sm text-ink-500">Las carpetas siguen el orden en que las marcas.</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {fileKeys.map((k) => {
            const position = config.fileBy.indexOf(k.id) + 1;
            return <Choice key={k.id} label={k.label} hint={position ? `Carpeta ${position}` : undefined} checked={position > 0} onChange={(on) => set({ fileBy: toggle(config.fileBy, k.id, on) })} />;
          })}
        </div>
        <p className="mt-2 rounded-xl bg-mist px-3 py-2 text-sm break-words">
          Ejemplo: {folderPath(config, { fecha: "2027-01-15", trabajador: "Laura Vidal", vehiculo: "Furgón 1", cliente: "Muebles Rivera", factura: "F-1007", operacion: "entrega completa" }, "F-1007_firma-receptor.png")}
        </p>
      </fieldset>
    </Panel>
  );
}
