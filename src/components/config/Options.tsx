"use client";

/**
 * Opciones de configuración. Cualquier pantalla que deje elegir algo usa estas piezas, así que ninguna
 * opción puede aparecer sin su explicación, su estado simulado o el motivo por el que no se puede tocar.
 */
import { ChevronDown, Info, Lock } from "lucide-react";
import { Children, createContext, useContext, useId, useState } from "react";
import { InfoTip } from "@/components/help/InfoTip";
import { useHelp } from "@/components/help/HelpProvider";
import { Badge, inputClass, Panel, Segmented } from "@/components/demo/ui";
import { activeModules, isOn, optionsIn } from "@/features/catalog/catalog";
import { sideEffects } from "@/features/catalog/changes";
import type { Advice } from "@/features/catalog/recommend";
import type { GroupId, Option, Value } from "@/features/catalog/types";
import type { PickupConfig } from "@/features/pickups/config";

type OptionsValue = {
  config: PickupConfig;
  change: (next: PickupConfig) => void;
  advice?: Record<string, Advice>;
  /** Pliega lo menos frecuente. */
  compact?: boolean;
};
const Context = createContext<OptionsValue | null>(null);
export const OptionsProvider = ({ children, ...value }: OptionsValue & { children: React.ReactNode }) => <Context.Provider value={value}>{children}</Context.Provider>;
export function useOptions() {
  const value = useContext(Context);
  if (!value) throw new Error("Las opciones requieren <OptionsProvider>");
  return value;
}

const adviceText = { recomendado: "Recomendado para tu empresa", general: "Sugerencia general", opcional: "Opcional", despues: "Configurable más adelante" } as const;
export const AdviceBadge = ({ status }: { status: Advice["status"] }) => <span className={`inline-block rounded-xl px-2.5 py-1 text-xs font-bold ${status === "recomendado" ? "bg-green-100 text-green-900" : status === "general" ? "bg-amber-50 text-amber-900" : status === "opcional" ? "bg-brand-50 text-brand-700" : "bg-mist text-ink-700"}`}>{adviceText[status]}</span>;

/** Abre la explicación ampliada. */
export function MoreInfo({ id, name }: { id: string; name: string }) {
  const { setActive } = useHelp();
  return (
    <button type="button" data-info={id} aria-haspopup="dialog" aria-label={`Más información: ${name}`} onClick={() => setActive({ kind: "opcion", id })} className="grid size-11 shrink-0 place-items-center rounded-full text-brand-600 hover:bg-brand-50">
      <Info className="size-5" aria-hidden="true" />
    </button>
  );
}

export function OptionRow({ option, scope, onEffects }: { option: Option; scope?: string; onEffects?: (text: string[]) => void }) {
  const { config, change, advice } = useOptions();
  const id = useId();
  const value = option.read(config, scope);
  const reason = option.blocked?.(config);
  const locked = Boolean(reason);
  const on = option.kind === "nivel" ? value !== "no" : Boolean(value);
  const tip = advice?.[option.id];
  const write = (next: Value) => {
    const to = option.write(config, next, scope);
    onEffects?.(sideEffects(option, config, to).map((c) => `${c.name}${c.scope ? ` (${c.scope})` : ""}: ${c.after}`));
    change(to);
  };
  const text = (
    <>
      <span id={`${id}-texto`} className="block text-sm text-ink-700">{option.text.short}</span>
      {tip && <span className="mt-1 block text-sm text-ink-500"><AdviceBadge status={tip.status} /> {tip.why}</span>}
      {option.simulated && <span className="mt-1 block text-xs font-semibold text-ink-500">Simulado: {option.simulated}</span>}
      {reason && <span id={`${id}-motivo`} className="mt-1 flex items-start gap-1 text-sm font-semibold text-amber-900"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {reason}</span>}
    </>
  );
  const describedBy = `${id}-texto${reason ? ` ${id}-motivo` : ""}`;
  const frame = `flex items-start gap-1 rounded-xl border p-1 pl-3 transition-colors ${on ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : locked ? "border-dashed border-ink-500/40 bg-white" : "border-line bg-white"}`;

  if (option.kind === "nivel" || option.kind === "numero") {
    return (
      <li className={frame} data-opcion={option.id}>
        <div className="min-w-0 flex-1 space-y-2 py-2">
          <div><span id={`${id}-nombre`} className="block text-base font-extrabold">{option.name}</span>{text}</div>
          {option.kind === "nivel"
            ? <Segmented label={option.name} value={String(value)} options={[...option.levels!]} onChange={write} />
            : <input type="number" min="0" max="365" aria-labelledby={`${id}-nombre`} aria-describedby={describedBy} className={`${inputClass} max-w-32`} value={Number(value)} onChange={(e) => write(Number(e.target.value))} />}
        </div>
        <MoreInfo id={option.id} name={option.name} />
      </li>
    );
  }
  return (
    <li className={frame} data-opcion={option.id}>
      <label className={`flex min-w-0 flex-1 items-start gap-3 py-2 ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}>
        <input type={option.kind === "una" ? "radio" : "checkbox"} name={option.kind === "una" ? `${option.group}-${option.question}` : undefined} checked={Boolean(value)} disabled={locked}
          aria-labelledby={`${id}-nombre`} aria-describedby={describedBy} onChange={(e) => write(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand-600" />
        <span className="min-w-0"><span id={`${id}-nombre`} className="block text-base font-extrabold">{option.name}</span>{text}</span>
      </label>
      <MoreInfo id={option.id} name={option.name} />
    </li>
  );
}

/** Ayudas con recorrido propio de algunas preguntas. */
const tipOf: Record<string, string> = {
  "¿Qué recoges?": "recogidas.perfil", "¿Qué debe cumplir la mercancía?": "recogidas.condiciones", "Si no se cumple algo obligatorio, ¿qué debe pasar?": "recogidas.incumplimiento",
  "¿Qué prueba queda de cada visita?": "recogidas.pruebas", "¿Cómo recibe la tienda su copia?": "recogidas.copia", "Si en la tienda aparece algo más, ¿qué se hace?": "recogidas.imprevistas",
  "Si no se puede recoger, ¿quién decide cuándo volver?": "recogidas.reprogramar", "¿Qué quieres que te avise?": "recogidas.avisos", "¿Cómo se comprueba lo que llega?": "recogidas.recepcion",
  "Si algo no se puede entregar, ¿qué se hace con la mercancía?": "entregas.vuelta", "¿Qué debe cumplir para salir sin revisión?": "comun.envio-automatico",
};
const hintOf: Record<string, string> = {
  "¿Qué debe cumplir para salir sin revisión?": "Solo se usa con «Enviar solo lo que cumpla mis condiciones». Se exigen todas las marcadas a la vez",
  "¿Qué quieres que te avise?": "Con 0 se desactiva. Ningún aviso cancela ni pausa una orden.",
  "¿Cómo se ordenan las carpetas?": "Las carpetas siguen el orden en que las marcas.",
  "¿Qué debe aportar el trabajador?": "Elige primero cómo termina la entrega: cada caso puede pedir pruebas distintas.",
};
const how = (list: Option[]) => (list.every((o) => o.kind === "una") ? "Elige una" : list.every((o) => o.kind === "varias") ? "Puedes elegir varias" : list.some((o) => o.kind === "una") ? "Elige una y, si quieres, añade lo demás" : undefined);

/** Con la configuración actual no hace falta: se enseña aparte. */
const waits = (o: Option, config: PickupConfig) => Boolean(o.later?.(config)) && !isOn(o, config);
/** Lo que ahora no hace falta de un apartado, junto y plegado, con el motivo de cada opción. */
export function LaterOptions({ group }: { group: GroupId }) {
  const { config } = useOptions();
  const list = optionsIn(group, activeModules(config)).filter((o) => waits(o, config));
  if (!list.length) return null;
  return (
    <details className="group rounded-2xl bg-white shadow-card" data-tour="mas-gente">
      <summary className="flex min-h-14 cursor-pointer items-center gap-2 px-4 font-extrabold">Para cuando trabaje más gente ({list.length})<ChevronDown className="ml-auto size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
      <ul className="grid gap-2 p-3 pt-0 sm:grid-cols-2">{list.map((o) => <OptionRow key={o.id} option={o} />)}</ul>
    </details>
  );
}

/** Una pregunta con todas sus opciones. */
export function Question({ group, question, children, only }: { group: GroupId; question: string; children?: React.ReactNode; only?: Option["kind"][] }) {
  const { config, compact } = useOptions();
  const list = optionsIn(group, activeModules(config)).filter((o) => o.question === question && o.kind !== "lista" && (!only || only.includes(o.kind)));
  const scopes = list.find((o) => o.scopes)?.scopes;
  const [scope, setScope] = useState(scopes?.[0].id);
  const [effects, setEffects] = useState<string[]>([]);
  const now = list.filter((o) => !waits(o, config));
  if (!now.length && !Children.toArray(children).length) return null;
  const main = compact ? now.filter((o) => !o.advanced) : now;
  const rest = compact ? now.filter((o) => o.advanced) : [];
  const rows = (items: Option[]) => <ul className={`grid gap-2 ${items.some((o) => o.kind === "nivel") ? "" : "sm:grid-cols-2"}`}>{items.map((o) => <OptionRow key={o.id} option={o} scope={o.scopes ? scope : undefined} onEffects={setEffects} />)}</ul>;
  const tip = tipOf[question];
  return (
    <Panel>
      <fieldset className="min-w-0">
        <legend className="mb-1"><h2 className="text-lg font-extrabold tracking-tight">{question}</h2></legend>
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-sm text-ink-500">{[list.length ? how(list) : undefined, hintOf[question]].filter(Boolean).join(". ")}</p>
          {tip && <InfoTip id={tip} />}
        </div>
        {scopes && <div className="mb-3"><Segmented label="¿Cómo termina?" value={scope!} onChange={setScope} options={[...scopes]} /></div>}
        {rows(main)}
        {rest.length > 0 && (
          <details className="group mt-2 rounded-xl border border-line">
            <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-3 font-semibold">Más opciones ({rest.length}){rest.some((o) => isOn(o, config)) && <Badge tone="blue">{rest.filter((o) => isOn(o, config)).length} en uso</Badge>}<ChevronDown className="ml-auto size-5 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
            <div className="p-2 pt-0">{rows(rest)}</div>
          </details>
        )}
        <p role="status" className={effects.length ? "mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900" : "sr-only"}>{effects.length > 0 && `Con esta elección también ha cambiado: ${effects.join("; ")}. Puedes ajustarlo aquí mismo.`}</p>
      </fieldset>
      {children}
    </Panel>
  );
}
