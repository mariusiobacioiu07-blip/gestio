"use client";

import { count } from "@/features/common/text";
import { Check, Columns3, ListChecks } from "lucide-react";
import { useState } from "react";
import { Badge, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { templateText } from "@/content/catalog/es/plantillas";
import { activeModules, groupsFor, optionsIn, valueText } from "@/features/catalog/catalog";
import { summary, templateSheet } from "@/features/catalog/summary";
import type { Module } from "@/features/catalog/types";
import { templates, type PickupConfig, type TemplateId } from "@/features/pickups/config";

/** Una plantilla limitada a las funcionalidades que usa la empresa. */
export const templateConfig = (id: TemplateId, modules: PickupConfig["modules"]): PickupConfig => ({ ...structuredClone(templates.find((t) => t.id === id)!.config), modules: { ...modules } });

export function Templates({ config, onChoose, onCustomize }: { config: PickupConfig; onChoose: (next: PickupConfig) => void; onCustomize: (next: PickupConfig) => void }) {
  const [detail, setDetail] = useState<TemplateId>();
  const [comparing, setComparing] = useState(false);
  const all = templates.map((t) => ({ ...t, config: templateConfig(t.id, config.modules) }));
  const shown = all.find((t) => t.id === detail);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-ink-700">Son puntos de partida que puedes cambiar por completo. No son planes comerciales ni tienen precio.</p>
        <button type="button" onClick={() => setComparing(true)} className={buttonClass("outline", "sm", "max-sm:whitespace-normal")}><Columns3 className="size-4" aria-hidden="true" /> Comparar configuraciones</button>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15.5rem),1fr))] gap-3" data-tour="plantillas">
        {all.map((t) => {
          const active = config.template === t.id;
          return (
            <li key={t.id} aria-label={`Plantilla ${t.name}`} className={`flex flex-col gap-2 rounded-2xl border-2 bg-white p-4 shadow-card ${active ? "border-brand-600" : "border-line"}`}>
              <h3 className="flex flex-wrap items-center justify-between gap-x-2 text-xl font-extrabold">{t.name}{active && <Badge tone="blue"><Check className="size-3.5" aria-hidden="true" /> {config.modified ? "Punto de partida" : "Elegida"}</Badge>}</h3>
              <p className="text-sm text-ink-700">{templateText[t.id].audience}</p>
              <p className="flex-1 text-sm text-ink-700"><b>Permite:</b> {templateText[t.id].allows[0].toLowerCase() + templateText[t.id].allows.slice(1)}</p>
              <button type="button" onClick={() => setDetail(t.id)} className="min-h-11 self-start text-sm font-semibold text-brand-600 underline">Ver qué incluye<span className="sr-only"> {t.name}</span></button>
              <button type="button" onClick={() => onChoose(t.config)} className={buttonClass("primary", "sm", "px-2 max-sm:whitespace-normal")}>Elegir esta configuración<span className="sr-only"> {t.name}</span></button>
              <button type="button" onClick={() => onCustomize(t.config)} className={buttonClass("soft", "sm")}>Personalizar<span className="sr-only"> {t.name}</span></button>
            </li>
          );
        })}
      </ul>
      <Sheet open={Boolean(shown)} onClose={() => setDetail(undefined)} title={shown ? `Qué incluye ${shown.name}` : ""}>{shown && <TemplateDetail id={shown.id} config={shown.config} />}</Sheet>
      <Sheet open={comparing} onClose={() => setComparing(false)} title="Comparar configuraciones">{comparing && <Compare modules={activeModules(config)} configs={all} />}</Sheet>
    </div>
  );
}

function TemplateDetail({ id, config }: { id: TemplateId; config: PickupConfig }) {
  const sheet = templateSheet(config);
  const part = (title: string, items: string[]) => <section><h3 className="mb-1 font-extrabold">{title}</h3>{items.length ? <ul className="space-y-1 text-sm">{items.map((l) => <li key={l} className="flex items-start gap-2"><ListChecks className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" /><span className="min-w-0 break-words">{l}</span></li>)}</ul> : <p className="text-sm text-ink-500">Ninguna. Puedes añadir las que quieras.</p>}</section>;
  return (
    <div className="space-y-4">
      <p>{templateText[id].audience}</p>
      {part("Funcionalidades que incluye", sheet.functions)}{part("Controles que activa", sheet.controls)}{part("Automatizaciones", sheet.automations)}{part("Qué podrán hacer los trabajadores", sheet.workers)}
    </div>
  );
}

/** Solo lo que cambia entre plantillas: lo igual se dice en una frase. */
function Compare({ configs, modules }: { configs: { id: TemplateId; name: string; config: PickupConfig }[]; modules: Module[] }) {
  const rows = groupsFor(modules).flatMap((group) => optionsIn(group.id, modules).filter((o) => o.kind !== "lista").flatMap((o) => (o.scopes ?? [undefined]).map((s) => ({ group: group.title, name: s ? `${o.name} · ${s.label}` : o.name, question: o.question, kind: o.kind, values: configs.map((c) => (o.kind === "varias" || o.kind === "una" ? (o.read(c.config, s?.id) ? "Sí" : "—") : valueText(o, o.read(c.config, s?.id)))) }))));
  const different = rows.filter((r) => new Set(r.values).size > 1);
  const rules = configs.map((c) => summary(c.config).filter((s) => s.group.id.startsWith("reglas")).reduce((n, s) => n + s.lines.length, 0));
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-700">Se diferencian en {count(different.length, "opción", "opciones")}. El resto, {rows.length - different.length}, coincide.</p>
      <div className="relative overflow-x-auto rounded-xl bg-white" tabIndex={0} role="region" aria-label="Tabla comparativa">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead><tr className="border-b border-line"><th scope="col" className="p-2">Opción</th>{configs.map((c) => <th key={c.id} scope="col" className="p-2">{c.name}</th>)}</tr></thead>
          <tbody>
            {different.map((r) => <tr key={`${r.group}-${r.question}-${r.name}`} className="border-b border-line"><th scope="row" className="p-2 font-semibold"><span className="block text-xs font-normal text-ink-500">{r.group}</span>{r.name}</th>{r.values.map((v, i) => <td key={configs[i].id} className={`p-2 ${v === "—" || v === "No" ? "text-ink-500" : "font-bold"}`}>{v === "—" ? <><span aria-hidden="true">—</span><span className="sr-only">No</span></> : v}</td>)}</tr>)}
            <tr><th scope="row" className="p-2 font-semibold">Automatizaciones activas</th>{rules.map((n, i) => <td key={configs[i].id} className="p-2 font-bold">{n}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
