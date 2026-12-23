"use client";

/** Quién hace cada jornada, con qué y desde dónde. Cambiarlo no toca las operaciones ni sus documentos. */
import { CalendarClock, Plus, Save, Trash2, TriangleAlert, Users } from "lucide-react";
import { useState } from "react";
import { InfoTip } from "@/components/help/InfoTip";
import { Badge, Choice, Field, inputClass, Panel, Segmented, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { addGroup, applyPreset, canAddGroup, crewConflicts, details, jornada, removePreset, savePreset, shifts, storedCrew, updateCrew, uses } from "@/features/deliveries/assign";
import { unitName, type DeliveryConfig } from "@/features/deliveries/config";
import { nowIso, time, uid, workerName, zones } from "@/features/deliveries/logic";
import { addDays } from "@/features/deliveries/seed";
import type { Crew, Data, Shift } from "@/features/deliveries/types";

type Props = {
  data: Data;
  config: DeliveryConfig;
  office: (change: (data: Data) => Data) => void;
  /** Cómo se llama lo que se reparte. */
  word: "entrega" | "visita";
  work: (groupId: string, date?: string) => number;
  onMove: (from: string, to: string, date?: string) => void;
};
type Scope = "dia" | "siempre";

export function Assignments({ data, config, office, word, work, onMove }: Props) {
  const unit = config.assignBy;
  const dated = config.planByDate;
  const [day, setDay] = useState(data.today);
  const [open, setOpen] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const date = dated ? day : undefined;
  const groups = data.groups[unit];
  const presets = data.presets.filter((p) => p.unit === unit);
  const editing = groups.find((g) => g.id === open);
  const say = (text: string) => { setMessage(text); setOpen(undefined); setAdding(false); };
  return (
    <div className="space-y-4">
      <Panel title="Asignaciones" action={<InfoTip id="comun.asignaciones" />}>
        <p className="mb-3 text-sm text-ink-500">Cada {unitName[unit].toLowerCase()} reúne a quien trabaja y lo que usa. Si cambias algo, sus {word}s y sus documentos siguen donde estaban.</p>
        {dated && <Segmented label="Día de las asignaciones" value={day} onChange={setDay} options={[{ id: data.today, label: "Hoy" }, { id: addDays(data.today, 1), label: "Mañana" }]} />}
        {message && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">{message}</p>}
        <ul className="mt-3 grid gap-3 lg:grid-cols-2" data-tour="jornadas">
          {groups.map((g) => {
            const plan = jornada(data, config, g.id, day)!;
            const pending = work(g.id, date);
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
        {canAddGroup(unit) && <button type="button" className={buttonClass("outline", "sm", "mt-3")} onClick={() => { setAdding(true); setMessage(""); }}><Plus className="size-4" aria-hidden="true" /> Añadir {unitName[unit].toLowerCase()}</button>}
      </Panel>

      <Panel title="Asignaciones habituales">
        <p className="mb-3 text-sm text-ink-500">Guarda el reparto que ves arriba y recupéralo cuando se repita: verano, sábados, campaña…</p>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; office((d) => savePreset(d, config, name, uid("hab"), date)); setName(""); setMessage(`Guardada: ${name.trim()}.`); }}>
          <input className={`${inputClass} min-w-0 flex-1`} aria-label="Nombre de la asignación habitual" placeholder="Ej.: Sábados" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className={buttonClass("soft", "md")}><Save className="size-4" aria-hidden="true" /> Guardar</button>
        </form>
        <ul className="mt-3 space-y-2">
          {presets.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist p-2 pl-3">
              <b className="min-w-0 break-words">{p.name}</b>
              <span className="flex gap-1">
                <button type="button" className={buttonClass("primary", "sm")} onClick={() => { office((d) => applyPreset(d, config, p.id, nowIso(d.today), date)); setMessage(`Aplicada: ${p.name}${date ? ` el ${date.split("-").reverse().join("/")}` : ""}.`); }}><CalendarClock className="size-4" aria-hidden="true" /> Usar<span className="sr-only"> {p.name}</span></button>
                <button type="button" aria-label={`Eliminar ${p.name}`} className="grid size-11 place-items-center" onClick={() => office((d) => removePreset(d, p.id))}><Trash2 className="size-4" aria-hidden="true" /></button>
              </span>
            </li>
          ))}
        </ul>
        {!presets.length && <p className="mt-2 text-sm text-ink-500">Todavía no hay ninguna.</p>}
      </Panel>

      <Sheet open={Boolean(editing)} onClose={() => setOpen(undefined)} title={editing ? `Cambiar ${editing.name}` : ""}>
        {editing && (
          <div className="space-y-5">
            <CrewForm key={`${editing.id}-${day}`} data={data} config={config} groupId={editing.id} day={day} dated={dated}
              onSave={(crew, scope) => { office((d) => updateCrew(d, config, editing.id, crew, nowIso(d.today), dated && scope === "dia" ? day : undefined)); say(`${editing.name}: cambios guardados. ${work(editing.id, date)} ${word}(s) conservan sus documentos.`); }} />
            {work(editing.id, date) > 0 && groups.length > 1 && <Move data={data} config={config} from={editing.id} count={work(editing.id, date)} word={word} onMove={(to) => { onMove(editing.id, to, date); say(`Pasadas a ${groups.find((g) => g.id === to)!.name}.`); }} />}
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

function Move({ data, config, from, count, word, onMove }: { data: Data; config: DeliveryConfig; from: string; count: number; word: string; onMove: (to: string) => void }) {
  const others = data.groups[config.assignBy].filter((g) => g.id !== from);
  const [to, setTo] = useState(others[0].id);
  return (
    <div className="rounded-2xl border border-line bg-white p-3">
      <h3 className="font-extrabold">Pasar su trabajo a otra jornada</h3>
      <p className="mb-2 text-sm text-ink-500">Para una avería o una baja. Se mueven {count} {word}(s) sin terminar. Lo ya hecho no cambia.</p>
      <div className="flex flex-wrap gap-2">
        <select className={`${inputClass} min-w-0 flex-1`} aria-label="Jornada que recibe el trabajo" value={to} onChange={(e) => setTo(e.target.value)}>{others.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        <button type="button" className={buttonClass("soft", "md")} onClick={() => onMove(to)}>Pasar trabajo</button>
      </div>
    </div>
  );
}
