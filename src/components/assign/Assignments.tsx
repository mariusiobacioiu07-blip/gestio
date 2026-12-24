"use client";

/** Quién hace cada jornada, con qué y desde dónde. Cambiarlo no toca las operaciones ni sus documentos. */
import { CalendarClock, Plus, Save, Trash2, TriangleAlert, Users } from "lucide-react";
import { useState } from "react";
import { InfoTip } from "@/components/help/InfoTip";
import { Badge, Choice, Field, inputClass, Panel, Segmented, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { addGroup, applyPreset, canAddGroup, crewConflicts, dayOptions, details, jornada, makePreset, addPreset, shifts, shownGroups, storedCrew, updateCrew, uses, type Reassign } from "@/features/deliveries/assign";
import { unitName, type DeliveryConfig } from "@/features/deliveries/config";
import { nowIso, time, uid, workerName, zones } from "@/features/deliveries/logic";
import { savePresets, usePresets } from "@/features/deliveries/presets";
import { count } from "@/features/common/text";
import { addDays } from "@/features/deliveries/seed";
import type { Crew, Data, Shift } from "@/features/deliveries/types";

import { usePager } from "@/components/demo/Pager";
import type { AgendaItem, DayPlan } from "@/features/deliveries/prepare";
import { AssignMany } from "./AssignMany";
import { PrepareDay } from "./PrepareDay";
import { Reorganize, type AssignedItem } from "./Reorganize";

type Props = {
  data: Data;
  config: DeliveryConfig;
  office: (change: (data: Data) => Data) => void;
  /** Cómo se llama lo que se reparte. */
  word: "entrega" | "visita";
  /** Lo que falta por hacer en una jornada, o lo que no tiene ninguna. */
  work: (groupId?: string, date?: string) => WorkItem[];
  onMove: (from: string, to: string, date?: string, only?: string) => void;
  /** Da jornada a una operación que no la tiene. */
  onPlace: (id: string, groupId: string) => void;
  /** Todo lo pendiente que ya tiene quien lo haga. */
  assigned: AssignedItem[];
  /** Visitas anteriores, para proponer quién suele ir. */
  past?: React.ComponentProps<typeof AssignMany>["past"];
  onReorganize: (moves: Reassign[]) => void;
  /** Todas las visitas, pasadas y futuras, con su orden. */
  agenda: AgendaItem[];
  onPrepare: (plan: DayPlan) => void;
};
export type WorkItem = { id: string; name: string; date: string; shopId: string };
type Scope = "dia" | "siempre";
const dayText = (day: string) => day.split("-").reverse().join("/");

export function Assignments({ data, config, office, word, work, onMove, onPlace, assigned, past, onReorganize, agenda, onPrepare }: Props) {
  const unit = config.assignBy;
  const dated = config.planByDate;
  const [day, setDay] = useState(data.today);
  const [open, setOpen] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [lacking, setLacking] = useState(false);
  const date = dated ? day : undefined;
  const groups = shownGroups(data, config, (id) => work(id).length > 0);
  const all = usePresets();
  const presets = all.filter((p) => p.unit === unit);
  const kept = all.filter((p) => p.unit !== unit);
  const loose = work(undefined, date);
  const days = dayOptions(data.today, addDays(data.today, 1), data.stops.map((s) => s.date));
  const editing = groups.find((g) => g.id === open);
  const loads = new Map(groups.map((g) => [g.id, work(g.id, date).length]));
  const load = (id: string) => loads.get(id) ?? 0;
  const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const plans = new Map(groups.map((g) => [g.id, jornada(data, config, g.id, day)!]));
  const empty = groups.filter((g) => !plans.get(g.id)!.members.length);
  const found = groups.filter((g) => (!lacking || !plans.get(g.id)!.members.length) && (!search.trim() || plain([g.name, ...plans.get(g.id)!.members.map((m) => workerName(data, m)), ...details(data, plans.get(g.id)!).map((d) => d.value)].join(" ")).includes(plain(search.trim()))));
  const loosePage = usePager(loose, 10);
  const groupPage = usePager(found, 12);
  const say = (text: string) => { setMessage(text); setOpen(undefined); setAdding(false); };
  return (
    <div className="space-y-4">
      <Panel title="Asignaciones de cada día" action={<InfoTip id="comun.asignaciones" />}>
        <p className="mb-3 text-sm text-ink-500">Aquí decides quién trabaja y con qué. La forma de organizarse no se toca a diario: es permanente y se cambia en Configuración. Si cambias a alguien, sus {word}s y sus documentos siguen donde estaban.</p>
        {dated && <Segmented label="Día de las asignaciones" value={day} onChange={setDay} options={days} />}
        {message && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">{message}</p>}
        <PrepareDay key={day} data={data} config={config} day={dated ? day : data.today} agenda={agenda} noun={word} onConfirm={(plan, text) => { onPrepare(plan); say(text); }} />
        {loose.length > 0 && (
          <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-amber-900" data-tour="sin-asignar">
            <h3 className="flex items-center gap-2 font-extrabold"><TriangleAlert className="size-5 shrink-0" aria-hidden="true" /> {loose.length} {word}{loose.length === 1 ? "" : "s"} sin asignar</h3>
            <p className="mb-2 text-sm">Nadie {loose.length === 1 ? "la" : "las"} tiene en su móvil. Elige quién se encarga.</p>
            {loose.length > 1 && <details className="mb-2 rounded-xl bg-white p-3" open={loose.length > 10}><summary className="min-h-8 cursor-pointer font-bold text-brand-600">Asignar varias a la vez</summary>
              <AssignMany key={`${day}-${loose.length}`} data={data} config={config} items={loose} noun={word} past={past} load={load} onConfirm={(moves, text) => { onReorganize(moves); setMessage(text); }} /></details>}
            <ul className="space-y-2">
              {loosePage.shown.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 pl-3 text-ink-900">
                  <span className="min-w-0"><b>{w.name}</b> <span className="text-sm text-ink-500">{dayText(w.date)}</span></span>
                  <select className={`${inputClass} max-w-48`} aria-label={`Asignar ${w.name}`} value="" onChange={(e) => { if (!e.target.value) return; onPlace(w.id, e.target.value); setMessage(`${w.name}: asignada a ${groups.find((g) => g.id === e.target.value)!.name}.`); }}>
                    <option value="">Elegir…</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </li>
              ))}
            </ul>
            {loosePage.pager}
          </div>
        )}
        <Reorganize data={data} config={config} noun={word} items={assigned} onReorganize={onReorganize} onDone={say} />
        {(groups.length > 12 || search) && (
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
            <input type="search" className={inputClass} aria-label="Buscar jornada, persona o vehículo" placeholder="Jornada, persona o vehículo" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button type="button" aria-pressed={lacking} className={buttonClass(lacking ? "primary" : "soft", "sm")} onClick={() => setLacking(!lacking)}>Sin personas ({empty.length})</button>
          </div>
        )}
        <ul className="mt-3 grid gap-3 lg:grid-cols-2" data-tour="jornadas">
          {groupPage.shown.map((g) => {
            const plan = plans.get(g.id)!;
            const pending = load(g.id);
            const only = Boolean(date && g.byDate?.[date]);
            return (
              <li key={g.id} aria-label={g.name} className="flex flex-col gap-2 rounded-2xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-lg">{g.name}</b><Badge tone={pending ? "blue" : "neutral"}>{pending} {word}{pending === 1 ? "" : "s"} por hacer</Badge></div>
                <dl className="flex-1 space-y-1 text-sm">
                  {unit !== "trabajador" && plan.members.map((m, i) => <Row key={m} label={uses(config, "conductor") && i === 0 ? "Conductor" : uses(config, "ayudante") && i === 1 ? "Ayudante" : "Trabajador"} value={workerName(data, m)} />)}
                  {uses(config, "equipo") && unit !== "equipo" && g.teamId && <Row label="Equipo" value={data.groups.equipo.find((t) => t.id === g.teamId)?.name ?? "—"} />}
                  {details(data, plan).filter((d) => !(d.dim === "vehiculo" && unit === "vehiculo") && !(d.dim === "zona" && unit === "zona")).map((d) => <Row key={d.dim} label={d.label} value={d.value} />)}
                </dl>
                {!plan.members.length && <p className="flex items-center gap-2 rounded-xl bg-amber-50 p-2 text-sm font-semibold text-amber-900"><TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> Sin personas: nadie verá este trabajo en su móvil.</p>}
                {only && <p className="text-sm text-ink-500">Cambio solo para este día.</p>}
                <button type="button" className={buttonClass("soft", "sm", "self-start")} onClick={() => { setOpen(g.id); setMessage(""); }}><Users className="size-4" aria-hidden="true" /> Cambiar<span className="sr-only"> {g.name}</span></button>
              </li>
            );
          })}
        </ul>
        {groupPage.pager}
        {canAddGroup(unit) && <button type="button" className={buttonClass("outline", "sm", "mt-3")} onClick={() => { setAdding(true); setMessage(""); }}><Plus className="size-4" aria-hidden="true" /> Añadir {unitName[unit].toLowerCase()}</button>}
      </Panel>

      <Panel title="Asignaciones habituales">
        <p className="mb-3 text-sm text-ink-500">Guarda el reparto que ves arriba y recupéralo cuando se repita: verano, sábados, campaña… Se conservan en este navegador aunque recargues la página. Usa nombres ficticios.</p>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; savePresets(addPreset(all, makePreset(data, config, name, uid("hab"), date))); setName(""); setMessage(`Guardada: ${name.trim()}.`); }}>
          <input className={`${inputClass} min-w-0 flex-1`} maxLength={60} aria-label="Nombre de la asignación habitual" placeholder="Ej.: Sábados" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className={buttonClass("soft", "md")}><Save className="size-4" aria-hidden="true" /> Guardar</button>
        </form>
        <ul className="mt-3 space-y-2">
          {presets.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist p-2 pl-3">
              <b className="min-w-0 break-words">{p.name}</b>
              <span className="flex gap-1">
                <button type="button" className={buttonClass("primary", "sm")} onClick={() => { office((d) => applyPreset(d, config, p, nowIso(d.today), date)); setMessage(`Aplicada: ${p.name}${date ? ` el ${date.split("-").reverse().join("/")}` : ""}.`); }}><CalendarClock className="size-4" aria-hidden="true" /> Usar<span className="sr-only"> {p.name}</span></button>
                <button type="button" aria-label={`Eliminar ${p.name}`} className="grid size-11 place-items-center" onClick={() => { savePresets(all.filter((x) => x.id !== p.id)); setMessage(`Eliminada: ${p.name}.`); }}><Trash2 className="size-4" aria-hidden="true" /></button>
              </span>
            </li>
          ))}
        </ul>
        {!presets.length && <p className="mt-2 text-sm text-ink-500">Todavía no hay ninguna.</p>}
        {kept.length > 0 && (
          <div className="mt-3 text-sm text-ink-500">
            <p>Guardadas con otra organización. Se podrán usar si vuelves a organizarte así.</p>
            <ul>{kept.map((p) => <li key={p.id} className="flex items-center justify-between gap-2"><span className="min-w-0 break-words"><b>{p.name}</b>, por {unitName[p.unit].toLowerCase()}</span><button type="button" aria-label={`Eliminar ${p.name}`} className="grid size-11 shrink-0 place-items-center" onClick={() => { savePresets(all.filter((x) => x.id !== p.id)); setMessage(`Eliminada: ${p.name}.`); }}><Trash2 className="size-4" aria-hidden="true" /></button></li>)}</ul>
          </div>
        )}
        {all.length > 1 && <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-brand-600 underline" onClick={() => { savePresets([]); setMessage("Asignaciones habituales eliminadas."); }}>Eliminar todas las habituales</button>}
      </Panel>

      <Sheet open={Boolean(editing)} onClose={() => setOpen(undefined)} title={editing ? `Cambiar ${editing.name}` : ""}>
        {editing && (
          <div className="space-y-5">
            <CrewForm key={`${editing.id}-${day}`} data={data} config={config} groupId={editing.id} day={day} dated={dated}
              onSave={(crew, scope) => { office((d) => updateCrew(d, config, editing.id, crew, nowIso(d.today), dated && scope === "dia" ? day : undefined)); { const n = work(editing.id, date).length; say(`${editing.name}: cambios guardados.${n ? ` ${count(n, word)} ${n === 1 ? "conserva" : "conservan"} sus documentos.` : ""}`); }; }} />
            {work(editing.id, date).length > 0 && groups.length > 1 && <Move data={data} config={config} from={editing.id} items={work(editing.id, date)} word={word} onMove={(to, only) => { if (Array.isArray(only)) onReorganize(only.map((id) => ({ id, groupId: to }))); else onMove(editing.id, to, date, only); say(`Pasadas a ${groups.find((g) => g.id === to)!.name}.`); }} />}
            {work(editing.id, date).length > 1 && groups.length > 2 && (
              <details className="rounded-2xl border border-line bg-white p-3"><summary className="flex min-h-11 cursor-pointer items-center font-extrabold">Repartir su trabajo entre varias jornadas</summary>
                <p className="mb-2 text-sm text-ink-500">Para una baja o una avería. Ves cómo queda antes de confirmar.</p>
                <AssignMany data={data} config={config} items={work(editing.id, date)} noun={word} past={past} load={load} from={editing.id} onConfirm={(moves, text) => { onReorganize(moves); say(text); }} /></details>
            )}
            {editing.history?.length ? <details><summary className="min-h-11 cursor-pointer py-2 font-semibold">Historial de cambios</summary><ol className="space-y-1 text-sm">{editing.history.map((h, i) => <li key={i}><span className="text-ink-500">{time(h.at)}</span> · {h.text}</li>)}</ol></details> : null}
          </div>
        )}
      </Sheet>
      <Sheet open={adding} onClose={() => setAdding(false)} title={`Añadir ${unitName[unit].toLowerCase()}`}>
        {adding && <CrewForm data={data} config={config} day={data.today} dated={false} onSave={(crew, _, title) => { office((d) => addGroup(d, config, title, crew, nowIso(d.today), uid("jor"))); say(`Añadida: ${title}.`); }} />}
      </Sheet>
    </div>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => <div className="flex justify-between gap-3"><dt className="text-ink-500">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>;

function CrewForm({ data, config, groupId, day, dated, onSave }: { data: Data; config: DeliveryConfig; groupId?: string; day: string; dated: boolean; onSave: (crew: Crew, scope: Scope, name: string) => void }) {
  const unit = config.assignBy;
  const group = data.groups[unit].find((g) => g.id === groupId);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<Scope>(dated ? "dia" : "siempre");
  const [crew, setCrew] = useState<Crew>(() => (group ? storedCrew(config, group, dated ? day : undefined) : { members: [], shift: "manana" }));
  const set = (change: Partial<Crew>) => setCrew({ ...crew, ...change });
  const seat = (index: number, id: string) => { const members = [crew.members[0] ?? "", crew.members[1] ?? "", ...crew.members.slice(2)]; members[index] = id; set({ members: index === 0 && id && id === members[1] ? [id, "", ...members.slice(2)] : members }); };
  const conflicts = crewConflicts(data, config, groupId ?? "nueva", crew, day);
  const repeated = !group && data.groups[unit].some((g) => g.name.toLowerCase() === name.trim().toLowerCase());
  const people = data.workers;
  const paired = uses(config, "conductor");
  const loose = unit === "equipo" || uses(config, "trabajador");
  const picker = (label: string, value: string | undefined, options: { id: string; name: string }[], onChange: (id?: string) => void, none = "Sin asignar") => (
    <Field label={label}><select className={inputClass} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}><option value="">{none}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!conflicts.length && !repeated) onSave(crew, scope, name.trim()); }}>
      {!group && <Field label="Nombre"><input required className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={`Ej.: ${unitName[unit]} Oeste`} /></Field>}
      <div className="grid gap-3 sm:grid-cols-2">
        {paired && picker("Conductor", crew.members[0], people, (id) => seat(0, id ?? ""))}
        {uses(config, "ayudante") && unit !== "equipo" && picker("Ayudante", crew.members[1], people.filter((w) => w.id !== crew.members[0]), (id) => seat(1, id ?? ""), "Sin ayudante")}
        {uses(config, "equipo") && unit !== "equipo" && picker("Equipo", crew.teamId, data.groups.equipo, (teamId) => set({ teamId }))}
        {uses(config, "vehiculo") && unit !== "vehiculo" && picker("Vehículo", crew.vehicleId, data.vehicles.map((v) => ({ id: v.id, name: `${v.name} (${v.plate})` })), (vehicleId) => set({ vehicleId }))}
        {uses(config, "turno") && <Field label="Turno"><select className={inputClass} value={crew.shift ?? "manana"} onChange={(e) => set({ shift: e.target.value as Shift })}>{shifts.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.hours}</option>)}</select></Field>}
        {uses(config, "almacen") && picker("Almacén de salida", crew.warehouseId, data.warehouses, (warehouseId) => set({ warehouseId }))}
        {uses(config, "delegacion") && picker("Delegación", crew.branchId, data.branches, (branchId) => set({ branchId }))}
        {uses(config, "transportista") && picker("Quién hace la jornada", crew.carrierId, data.carriers, (carrierId) => set({ carrierId }), "Equipo propio")}
      </div>
      {loose && unit !== "trabajador" && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink-700">{paired ? "Otras personas" : "Personas"}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {people.filter((w) => !paired || (w.id !== crew.members[0] && (unit === "equipo" || !uses(config, "ayudante") || w.id !== crew.members[1]))).map((w) => {
              // Con conductores, las dos primeras posiciones están reservadas.
              const fixed = !paired ? 0 : unit !== "equipo" && uses(config, "ayudante") ? 2 : 1;
              const rest = crew.members.slice(fixed).filter(Boolean);
              const head = Array.from({ length: fixed }, (_, i) => crew.members[i] ?? "");
              return <Choice key={w.id} label={w.name} checked={rest.includes(w.id)} onChange={(on) => set({ members: [...head, ...(on ? [...rest, w.id] : rest.filter((m) => m !== w.id))] })} />;
            })}
          </div>
        </fieldset>
      )}
      {uses(config, "zona") && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink-700">Zonas que cubre</legend>
          <div className="grid grid-cols-2 gap-2">{zones.map((z) => <Choice key={z} label={z} checked={Boolean(crew.zones?.includes(z))} onChange={(on) => set({ zones: on ? [...(crew.zones ?? []), z] : crew.zones?.filter((x) => x !== z) })} />)}</div>
        </fieldset>
      )}
      {dated && (
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-semibold text-ink-700">¿Hasta cuándo?</legend>
          <Choice type="radio" name="alcance" label={`Solo el ${day.split("-").reverse().join("/")}`} hint="El resto de los días sigue como estaba." checked={scope === "dia"} onChange={() => setScope("dia")} />
          <Choice type="radio" name="alcance" label="A partir de ahora" hint="Vale para todos los días." checked={scope === "siempre"} onChange={() => setScope("siempre")} />
        </fieldset>
      )}
      {(conflicts.length > 0 || repeated) && <ul role="alert" className="space-y-1 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">{conflicts.map((c) => <li key={c}>{c}</li>)}{repeated && <li>Ya existe una con ese nombre.</li>}{conflicts.some((c) => c.includes("ya ")) && <li className="font-normal">{uses(config, "turno") ? "Elige a otra persona u otro vehículo, o un turno distinto." : "Cámbialo antes en la otra jornada. Con turnos activados podría repetir en otro horario."}</li>}</ul>}
      <button type="submit" disabled={conflicts.length > 0 || repeated} className={buttonClass("primary", "md", "w-full disabled:opacity-40")}>{group ? "Guardar cambios" : "Añadir"}</button>
    </form>
  );
}

function Move({ data, config, from, items, word, onMove }: { data: Data; config: DeliveryConfig; from: string; items: WorkItem[]; word: string; onMove: (to: string, only?: string | string[]) => void }) {
  const [only, setOnly] = useState("");
  const [some, setSome] = useState<string[]>([]);
  const several = only === "varias";
  const others = data.groups[config.assignBy].filter((g) => g.id !== from);
  const [to, setTo] = useState(others[0].id);
  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <h3 className="font-extrabold">Pasar su trabajo a otra jornada</h3>
      <p className="mb-2 text-sm text-ink-500">Para una avería, una baja o para repartir mejor. Solo se mueve lo que falta por hacer.</p>
      <select className={`${inputClass} mb-2`} aria-label="Qué trabajo se pasa" value={only} onChange={(e) => setOnly(e.target.value)}><option value="">Todo: {count(items.length, word)}</option>{items.map((w) => <option key={w.id} value={w.id}>Solo {w.name}</option>)}{items.length > 2 && <option value="varias">Elegir varias…</option>}</select>
      {several && <fieldset className="mb-2 max-h-72 overflow-y-auto"><legend className="sr-only">Cuáles se pasan</legend>{items.map((w) => <Choice key={w.id} label={w.name} checked={some.includes(w.id)} onChange={(on) => setSome(on ? [...some, w.id] : some.filter((id) => id !== w.id))} />)}</fieldset>}
      <div className="flex flex-wrap gap-2">
        <select className={`${inputClass} min-w-0 flex-1`} aria-label="Jornada que recibe el trabajo" value={to} onChange={(e) => setTo(e.target.value)}>{others.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <button type="button" className={buttonClass("soft", "md", "disabled:opacity-50")} disabled={several && !some.length} onClick={() => onMove(to, several ? some : only || undefined)}>{several && some.length ? `Pasar ${count(some.length, word)}` : "Pasar trabajo"}</button>
      </div>
    </div>
  );
}
