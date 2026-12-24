"use client";

/** «Preparar el día»: reutiliza la organización de otro día. Enseña qué cambiaría y la oficina confirma. */
import { CopyCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { Choice, inputClass } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { count, listed } from "@/features/common/text";
import type { DeliveryConfig } from "@/features/deliveries/config";
import { nothingToPrepare, planDay, sourceDays, type AgendaItem, type DayPlan, type PlanParts } from "@/features/deliveries/prepare";
import type { Data } from "@/features/deliveries/types";

const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
type Props = { data: Data; config: DeliveryConfig; day: string; agenda: AgendaItem[]; noun: string; onConfirm: (plan: DayPlan, text: string) => void };

export function PrepareDay({ data, config, day, agenda, noun, onConfirm }: Props) {
  const [open, setOpen] = useState(false);
  const days = useMemo(() => sourceDays(data, config, agenda, day), [data, config, agenda, day]);
  const same = useMemo(() => days.length > 0 && nothingToPrepare(planDay(data, config, agenda, days[0], day)), [data, config, agenda, days, day]);
  if (config.solo || !days.length) return null;
  return (
    <section aria-label="Preparar el día" data-tour="preparar-dia" className="mt-3 rounded-2xl bg-brand-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 font-extrabold"><CopyCheck className="size-5 shrink-0 text-brand-600" aria-hidden="true" /> Preparar el {longDay(day)}</h3>
        <InfoTip id="comun.preparar" />
      </div>
      <p className="text-sm">{same ? `Ya está organizado como el ${longDay(days[0])}.` : `Aprovecha la organización de otro día: equipos, ${noun}s sin asignar y orden de las rutas.`}</p>
      {open ? <Preview data={data} config={config} day={day} agenda={agenda} noun={noun} days={days} onConfirm={(plan, text) => { setOpen(false); onConfirm(plan, text); }} onClose={() => setOpen(false)} />
        : <button type="button" className={buttonClass(same ? "soft" : "primary", "sm", "mt-2 max-sm:whitespace-normal")} onClick={() => setOpen(true)}>{same ? "Comparar con otro día" : `Hacerlo como el ${longDay(days[0])}`}</button>}
    </section>
  );
}

const why = { dia: "", habitual: " (suele ir)", zona: " (su zona)" };
function Preview({ data, config, day, agenda, noun, days, onConfirm, onClose }: Props & { days: string[]; onClose: () => void }) {
  const [from, setFrom] = useState(days[0]);
  const [parts, setParts] = useState<PlanParts>({ crews: true, moves: true, routes: true });
  const full = useMemo(() => planDay(data, config, agenda, from, day), [data, config, agenda, from, day]);
  const routes = useMemo(() => (parts.moves ? full : planDay(data, config, agenda, from, day, false)).routes, [parts.moves, full, data, config, agenda, from, day]);
  const plan: DayPlan = { ...full, crews: parts.crews ? full.crews : [], moves: parts.moves ? full.moves : [], routes: parts.routes ? routes : [] };
  const group = (id: string) => data.groups[config.assignBy].find((g) => g.id === id)?.name;
  const block = (id: keyof PlanParts, title: string, n: number, none: string, detail: React.ReactNode) => (
    <div className="rounded-xl bg-white p-3">
      {n ? <Choice label={`${title} (${n})`} checked={parts[id]} onChange={(on) => setParts({ ...parts, [id]: on })} /> : <p className="text-sm"><b>{title}:</b> {none}</p>}
      {n > 0 && <details open={n <= 4}><summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-brand-600">Ver qué cambia</summary><ul className="max-h-72 space-y-1 overflow-y-auto text-sm">{detail}</ul></details>}
    </div>
  );
  const total = plan.crews.length + plan.moves.length + plan.routes.length;
  return (
    <div className="mt-2 space-y-2">
      <label className="block text-sm font-semibold">Como el
        <select className={`${inputClass} mt-1`} value={from} onChange={(e) => setFrom(e.target.value)}>{days.map((d) => <option key={d} value={d}>{longDay(d)}</option>)}</select>
      </label>
      {config.planByDate && block("crews", "Personas y vehículos", full.crews.length, "ya son los mismos.", full.crews.map((c) => <li key={c.groupId}><b>{c.name}:</b> {c.changes.join(". ")}.</li>))}
      {full.kept.length > 0 && <ul className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{full.kept.map((k) => <li key={k.name}><b>{k.name}</b> se queda como está: {k.text}{k.text.endsWith(".") ? "" : "."}</li>)}</ul>}
      {block("moves", `${noun === "visita" ? "Visitas" : "Entregas"} sin asignar`, full.moves.length, full.left.length ? "nadie ha ido antes." : "no hay ninguna.", full.moves.map((m) => <li key={m.id}><b>{m.name}:</b> {group(m.groupId)}{why[m.why]}</li>))}
      {full.left.length > 0 && <p className="text-sm font-semibold text-amber-900">Seguirán sin asignar: {full.left.length > 5 ? `${full.left.slice(0, 5).join(", ")} y ${full.left.length - 5} más` : listed(full.left)}.</p>}
      {block("routes", "Orden de las rutas", routes.length, "no hay nada que cambiar.", routes.map((r) => <li key={r.groupId}><b>{r.name}:</b> {r.names.join(" → ")}</li>))}
      <p className="text-sm text-ink-700">No se crea ni se borra ninguna {noun}, y no se le quita trabajo a nadie.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!total || nothingToPrepare(plan)} className={buttonClass("primary", "md", "disabled:opacity-50 max-sm:whitespace-normal")}
          onClick={() => onConfirm(plan, `Día preparado como el ${longDay(from)}: ${listed([plan.crews.length && count(plan.crews.length, "jornada cambiada", "jornadas cambiadas"), plan.moves.length && `${count(plan.moves.length, noun)} ${plan.moves.length === 1 ? "asignada" : "asignadas"}`, plan.routes.length && count(plan.routes.length, "ruta ordenada", "rutas ordenadas")].filter((x): x is string => Boolean(x)))}.`)}>
          {total ? "Preparar así" : "No hay nada que preparar"}</button>
        <button type="button" className={buttonClass("outline", "md")} onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
}
