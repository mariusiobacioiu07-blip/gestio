/**
 * Preparar un día con la organización de otro anterior. Solo propone: enseña qué cambiaría y nada se mueve hasta confirmarlo.
 * No crea ni borra visitas, no quita trabajo a nadie y respeta lo que ya se había decidido para ese día.
 */
import { applyPreset, crewChanges, crewConflicts, jornada, reorganize, storedCrew } from "./assign";
import { count } from "../common/text";
import type { DeliveryConfig } from "./config";
import { usualGroups } from "./suggest";
import type { Crew, Data, Stop } from "./types";

export type AgendaItem = { id: string; name: string; shopId: string; date: string; order: number; assigned: Stop["assigned"]; org?: Stop["org"]; /** Falta por hacer. */ open: boolean };
export type DayPlan = {
  /** Día que se copia y día que se prepara. */
  from: string;
  day: string;
  crews: { groupId: string; name: string; crew: Crew; changes: string[] }[];
  /** Jornadas que no se copian, y por qué. */
  kept: { name: string; text: string }[];
  moves: { id: string; name: string; groupId: string; why: "dia" | "habitual" | "zona" }[];
  /** Sin propuesta: siguen sin asignar. */
  left: string[];
  routes: { groupId: string; name: string; ids: string[]; names: string[] }[];
};
export type PlanParts = { crews: boolean; moves: boolean; routes: boolean };
export const dayName = (day: string) => day.split("-").reverse().join("/");
const weekday = (day: string) => new Date(`${day}T12:00:00`).getDay();

/** Días de los que se puede copiar. Primero el mismo día de la semana más reciente, que es el que suele parecerse. */
export function sourceDays(data: Data, config: DeliveryConfig, agenda: AgendaItem[], day: string, limit = 6): string[] {
  const days = new Set(agenda.filter((i) => !i.org && i.assigned[config.assignBy] && i.date < day).map((i) => i.date));
  if (config.planByDate) for (const g of data.groups[config.assignBy]) for (const d of Object.keys(g.byDate ?? {})) if (d < day) days.add(d);
  const recent = [...days].sort().reverse();
  const like = recent.find((d) => weekday(d) === weekday(day));
  return [...(like ? [like] : []), ...recent.filter((d) => d !== like)].slice(0, limit);
}

export function planDay(source: Data, config: DeliveryConfig, agenda: AgendaItem[], from: string, day: string, /** Las rutas cuentan con las visitas que se van a asignar. */ assigning = true): DayPlan {
  const unit = config.assignBy;
  const kept: DayPlan["kept"] = [];
  let crews: DayPlan["crews"] = [];
  if (config.planByDate)
    for (const g of source.groups[unit]) {
      const now = storedCrew(config, g, day);
      const saved = storedCrew(config, g, from);
      // Lo que aquel día no llevaba tampoco se lleva ahora.
      const crew: Crew = { ...Object.fromEntries(Object.keys(now).map((k) => [k, undefined])), ...saved, members: saved.members.map((m) => (source.workers.some((w) => w.id === m) ? m : "")) };
      const changes = crewChanges(source, config, { ...g, ...now }, { ...g, ...crew });
      if (!changes.length) continue;
      if (g.byDate?.[day]) kept.push({ name: g.name, text: "ya tiene un cambio para ese día" });
      else crews.push({ groupId: g.id, name: g.name, crew, changes });
    }
  // Dos jornadas no pueden quedarse con la misma persona o el mismo vehículo: la que choque se deja como estaba.
  let after = source;
  for (;;) {
    after = applyPreset(source, config, asPreset(config, crews, ""), "", day);
    const clash = crews.find((c) => crewConflicts(after, config, c.groupId, c.crew, day).some((p) => p.includes("ya ")));
    if (!clash) break;
    kept.push({ name: clash.name, text: crewConflicts(after, config, clash.groupId, clash.crew, day).filter((p) => p.includes("ya ")).join(" ") });
    crews = crews.filter((c) => c !== clash);
  }

  const past = agenda.filter((i) => i.date === from && !i.org);
  const groups = new Map(source.groups[unit].map((g) => [g.id, g.name]));
  const went = new Map(past.flatMap((i) => (i.assigned[unit] && groups.has(i.assigned[unit]!) ? [[i.shopId, i.assigned[unit]!] as const] : [])));
  const suggest = usualGroups(source, config, agenda.filter((i) => i.date < day));
  const staffed = (id?: string) => Boolean(id && jornada(after, config, id, day)?.members.length);
  const todo = agenda.filter((i) => i.date === day && i.open && !i.org);
  const moves: DayPlan["moves"] = [];
  const left: string[] = [];
  for (const i of todo) {
    if (groups.has(i.assigned[unit] ?? "")) continue;
    const same = went.get(i.shopId);
    const usual = suggest(i.shopId);
    if (staffed(same)) moves.push({ id: i.id, name: i.name, groupId: same!, why: "dia" });
    else if (usual && staffed(usual.groupId)) moves.push({ id: i.id, name: i.name, ...usual });
    else left.push(i.name);
  }

  // Mismo recorrido que aquel día. Las tiendas nuevas van al final, en el orden que tenían.
  const target = new Map(assigning ? moves.map((m) => [m.id, m.groupId]) : []);
  const place = new Map([...past].sort((a, b) => a.order - b.order).map((i, n) => [i.shopId, n]));
  const routes: DayPlan["routes"] = [];
  for (const [groupId, name] of groups) {
    const now = todo.filter((i) => (target.get(i.id) ?? i.assigned[unit]) === groupId).sort((a, b) => a.order - b.order);
    const known = now.filter((i) => place.has(i.shopId)).sort((a, b) => place.get(a.shopId)! - place.get(b.shopId)!);
    if (known.length < 2) continue;
    const next = [...known, ...now.filter((i) => !place.has(i.shopId))];
    if (next.some((i, n) => i !== now[n])) routes.push({ groupId, name, ids: next.map((i) => i.id), names: next.map((i) => i.name) });
  }
  return { from, day, crews, kept, moves, left, routes };
}
export const nothingToPrepare = (p: DayPlan) => !p.crews.length && !p.moves.length && !p.routes.length;

const asPreset = (config: DeliveryConfig, crews: DayPlan["crews"], name: string) => ({ id: "dia", name, unit: config.assignBy, groups: Object.fromEntries(crews.map((c) => [c.groupId, c.crew])), names: {} });
/** Solo quién y con qué, y solo ese día. */
export const prepareCrews = (data: Data, config: DeliveryConfig, plan: DayPlan, at: string) => (plan.crews.length ? applyPreset(data, config, asPreset(config, plan.crews, `Como el ${dayName(plan.from)}`), at, plan.day) : data);

/** Entregas sin recogidas: todo de una vez, con lo que la oficina haya dejado marcado. */
export function prepareDay(source: Data, config: DeliveryConfig, plan: DayPlan, at: string): Data {
  const data = structuredClone(reorganize(prepareCrews(source, config, plan, at), config, plan.moves, at));
  const moved = reorderItems(data.stops, plan.routes, plan.from, at);
  if (!moved.length && !plan.crews.length && !plan.moves.length) return source;
  data.log.unshift({ id: `dia-${plan.day}-${at}-${data.log.length}`, at, text: summaryText(plan) });
  return data;
}
export const summaryText = (p: DayPlan) => `Asignación. La oficina prepara el ${dayName(p.day)} como el ${dayName(p.from)}: ${count(p.crews.length, "jornada cambiada", "jornadas cambiadas")}, ${count(p.moves.length, "visita asignada", "visitas asignadas")} y ${count(p.routes.length, "ruta ordenada", "rutas ordenadas")}.`;

/** Da el orden indicado sin tocar el resto de las paradas. */
export function reorderItems<T extends { id: string; order: number; history: { at: string; text: string }[] }>(items: T[], routes: DayPlan["routes"], from: string, at: string): T[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const touched: T[] = [];
  for (const { ids } of routes) {
    const list = ids.flatMap((id) => byId.get(id) ?? []);
    let last = -Infinity;
    const slots = list.map((i) => i.order).sort((a, b) => a - b).map((n) => (last = Math.max(n, last + 1)));
    list.forEach((item, n) => {
      if (item.order === slots[n]) return;
      item.order = slots[n];
      item.history.push({ at, text: `Orden de la ruta como el ${dayName(from)}` });
      touched.push(item);
    });
  }
  return touched;
}
