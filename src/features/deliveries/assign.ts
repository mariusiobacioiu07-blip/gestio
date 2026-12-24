/**
 * Asignación combinable. La empresa marca todo lo que usa (ruta, vehículo, conductor, ayudante…) y cada
 * jornada lo reúne. Una operación pertenece a una jornada; cambiar quién o con qué se hace no la toca.
 */
import type { Crew, Data, Dim, Group, Preset, Resolution, Shift, Stamp, Stop, Unit } from "./types";
import { count } from "../common/text";
import type { DeliveryConfig } from "./config";

export const dims: Dim[] = ["trabajador", "conductor", "ayudante", "equipo", "vehiculo", "ruta", "zona", "fecha", "turno", "almacen", "delegacion", "transportista"];
/** Lo que una sola persona no necesita. */
export const crowdDims: Dim[] = ["conductor", "ayudante", "equipo", "vehiculo", "ruta", "zona", "delegacion", "transportista"];
export const canBeSolo = (assign: Dim[]) => assign.includes("trabajador") && !assign.some((d) => crowdDims.includes(d));
/** Alguna de estas tiene que estar: sin personas no hay quien haga el trabajo. */
export const peopleDims: Dim[] = ["trabajador", "conductor", "ayudante", "equipo"];
export const shifts: { id: Shift; name: string; hours: string }[] = [
  { id: "manana", name: "Mañana", hours: "7:00 a 14:00" },
  { id: "tarde", name: "Tarde", hours: "14:00 a 21:00" },
];

/** Lo que da nombre a cada jornada: lo más estable de lo elegido. */
export function leadUnit(assign: Dim[]): Unit {
  const has = (d: Dim) => assign.includes(d);
  return has("ruta") ? "ruta" : has("vehiculo") ? "vehiculo" : has("equipo") ? "equipo" : has("conductor") || has("ayudante") ? "pareja" : has("zona") ? "zona" : "trabajador";
}
/** Combinación equivalente a cada criterio único anterior. */
export const dimsOf: Record<Unit, Dim[]> = {
  trabajador: ["trabajador"], pareja: ["conductor", "ayudante"], equipo: ["equipo"], vehiculo: ["vehiculo", "conductor", "ayudante"], ruta: ["ruta", "vehiculo", "conductor", "ayudante"], zona: ["zona", "trabajador"],
};
export const setAssign = <C extends DeliveryConfig>(config: C, assign: Dim[]): C => ({ ...config, assign: dims.filter((d) => assign.includes(d)), assignBy: leadUnit(assign), planByDate: assign.includes("fecha"), solo: config.solo && canBeSolo(assign) });
export const uses = (config: Pick<DeliveryConfig, "assign">, dim: Dim) => config.assign.includes(dim);

const crewKeys = ["members", "vehicleId", "teamId", "zones", "shift", "warehouseId", "branchId", "carrierId"] as const;
const planned = (config: DeliveryConfig, group: Group, date?: string): Group => ({ ...group, ...(config.planByDate && date ? group.byDate?.[date] : undefined) });

/** Personas de una jornada según lo que usa la empresa. El primero es el conductor si hay conductores. */
function crewMembers(data: Data, config: DeliveryConfig, group: Group) {
  const [driver, helper, ...others] = group.members;
  const paired = uses(config, "conductor");
  if (config.assignBy === "equipo") return group.members.filter(Boolean);
  const team = uses(config, "equipo") ? (data.groups.equipo.find((t) => t.id === group.teamId)?.members ?? []) : [];
  const list = paired
    ? [driver, ...(uses(config, "ayudante") ? [helper] : []), ...(uses(config, "trabajador") ? others : []), ...team]
    : [...(uses(config, "trabajador") ? group.members : []), ...team];
  const people = [...new Set(list.filter(Boolean))];
  // Sin equipo elegido todavía, siguen quienes ya estaban.
  return people.length || uses(config, "conductor") || uses(config, "trabajador") ? people : group.members.filter(Boolean);
}

/** Jornada tal como queda un día: personas, vehículo y lo demás que use la empresa. */
export function jornada(data: Data, config: DeliveryConfig, id?: string, date = data.today): Group | undefined {
  const group = data.groups[config.assignBy].find((g) => g.id === id);
  if (!group) return undefined;
  const plan = planned(config, group, date);
  return {
    ...plan,
    members: crewMembers(data, config, plan),
    vehicleId: config.assignBy === "vehiculo" ? group.vehicleId : uses(config, "vehiculo") ? plan.vehicleId : undefined,
    zones: uses(config, "zona") ? plan.zones : undefined,
    shift: uses(config, "turno") ? plan.shift : undefined,
    warehouseId: uses(config, "almacen") ? plan.warehouseId : undefined,
    branchId: uses(config, "delegacion") ? plan.branchId : undefined,
    carrierId: uses(config, "transportista") ? plan.carrierId : undefined,
    byDate: undefined,
  };
}
/** Jornadas que se enseñan. Quien trabaja solo ve la suya y las que aún tengan trabajo: nada queda escondido. */
export const shownGroups = (data: Data, config: DeliveryConfig, busy: (groupId: string) => boolean) =>
  data.groups[config.assignBy].filter((g, i) => !config.solo || i === 0 || busy(g.id));
/** A quién va lo nuevo si nadie lo dice. */
export const soloGroup = (data: Data, config: DeliveryConfig) => (config.solo ? data.groups[config.assignBy][0].id : undefined);
export const jornadas = (data: Data, config: DeliveryConfig, date?: string) => data.groups[config.assignBy].map((g) => jornada(data, config, g.id, date)!);

const nameIn = (list: { id: string; name: string }[], id?: string) => list.find((x) => x.id === id)?.name;
export const vehicleName = (data: Data, id?: string) => nameIn(data.vehicles, id);
export const shiftText = (id?: Shift) => { const s = shifts.find((x) => x.id === id); return s && `${s.name} (${s.hours})`; };

/** Lo que se sabe de una jornada además de las personas, en palabras. */
export function details(data: Data, group: Group): { dim: Dim; label: string; value: string }[] {
  const list: [Dim, string, string | undefined][] = [
    ["vehiculo", "Vehículo", group.vehicleId && `${vehicleName(data, group.vehicleId)} (${data.vehicles.find((v) => v.id === group.vehicleId)?.plate})`],
    ["zona", "Zona", group.zones?.join(", ")],
    ["turno", "Turno", shiftText(group.shift)],
    ["almacen", "Salida", nameIn(data.warehouses, group.warehouseId)],
    ["delegacion", "Delegación", nameIn(data.branches, group.branchId)],
    ["transportista", "Transportista", nameIn(data.carriers, group.carrierId)],
  ];
  return list.flatMap(([dim, label, value]) => (value ? [{ dim, label, value }] : []));
}

/* ---------- Cambios ---------- */

/** Plan guardado de una jornada, sin aplicar lo que la empresa no usa. */
export const storedCrew = (config: DeliveryConfig, group: Group, date?: string): Crew => {
  const plan = planned(config, group, date);
  return Object.fromEntries(crewKeys.filter((k) => plan[k] !== undefined).map((k) => [k, structuredClone(plan[k])])) as Crew;
};

/** Personas o vehículos que ya están en otra jornada a la misma hora. */
export function crewConflicts(data: Data, config: DeliveryConfig, groupId: string, crew: Crew, date = data.today): string[] {
  const group = data.groups[config.assignBy].find((g) => g.id === groupId);
  const mine: Group = { id: groupId, name: "", ...group, ...crew };
  const members = crewMembers(data, config, mine);
  const vehicle = config.assignBy === "vehiculo" || !uses(config, "vehiculo") ? undefined : crew.vehicleId;
  const problems: string[] = [];
  if (!members.length) problems.push("Falta al menos una persona.");
  for (const other of data.groups[config.assignBy].filter((g) => g.id !== groupId)) {
    const plan = jornada(data, config, other.id, date)!;
    // En turnos distintos, la misma persona o el mismo vehículo pueden repetir.
    if (uses(config, "turno") && plan.shift !== crew.shift) continue;
    for (const id of members.filter((m) => plan.members.includes(m))) problems.push(`${nameIn(data.workers, id)} ya está en ${other.name}.`);
    if (vehicle && plan.vehicleId === vehicle) problems.push(`${vehicleName(data, vehicle)} ya lo usa ${other.name}.`);
  }
  return problems;
}

/** Qué ha cambiado entre dos planes de una jornada, para el historial. */
export function crewChanges(data: Data, config: DeliveryConfig, before: Group, after: Group): string[] {
  const person = (id?: string) => nameIn(data.workers, id) ?? "nadie";
  const out: string[] = [];
  const compare = (dim: Dim, label: string, a?: string, b?: string) => { if (uses(config, dim) && a !== b) out.push(`${label}: ${a ?? "ninguno"} → ${b ?? "ninguno"}`); };
  if (uses(config, "conductor")) {
    compare("conductor", "Conductor", person(before.members[0]), person(after.members[0]));
    if (uses(config, "ayudante")) compare("ayudante", "Ayudante", person(before.members[1]), person(after.members[1]));
    if (uses(config, "trabajador")) compare("trabajador", "Otros trabajadores", before.members.slice(2).map(person).join(", ") || undefined, after.members.slice(2).map(person).join(", ") || undefined);
  } else if (uses(config, "trabajador")) compare("trabajador", "Trabajadores", before.members.map(person).join(", ") || undefined, after.members.map(person).join(", ") || undefined);
  if (config.assignBy === "equipo") { if (before.members.join() !== after.members.join() && !uses(config, "conductor") && !uses(config, "trabajador")) out.push(`Equipo: ${after.members.map(person).join(", ")}`); }
  else compare("equipo", "Equipo", nameIn(data.groups.equipo, before.teamId), nameIn(data.groups.equipo, after.teamId));
  if (config.assignBy !== "vehiculo") compare("vehiculo", "Vehículo", vehicleName(data, before.vehicleId), vehicleName(data, after.vehicleId));
  if (config.assignBy !== "zona") compare("zona", "Zona", before.zones?.join(", ") || undefined, after.zones?.join(", ") || undefined);
  compare("turno", "Turno", nameIn(shifts, before.shift), nameIn(shifts, after.shift));
  compare("almacen", "Almacén", nameIn(data.warehouses, before.warehouseId), nameIn(data.warehouses, after.warehouseId));
  compare("delegacion", "Delegación", nameIn(data.branches, before.branchId), nameIn(data.branches, after.branchId));
  compare("transportista", "Transportista", nameIn(data.carriers, before.carrierId) ?? "equipo propio", nameIn(data.carriers, after.carrierId) ?? "equipo propio");
  return out;
}

const isOpen = (stop: Stop) => stop.docs.some((d) => !stop.resolutions[d.id]);
/** Operaciones sin terminar de una jornada, todas o las de un día. Las atrasadas cuentan como de hoy. */
export const openWork = (data: Data, unit: Unit, groupId: string, date?: string) => data.stops.filter((s) => s.assigned[unit] === groupId && isOpen(s) && (!date || isDue(data.today, date, s.date, true)));

function write(data: Data, config: DeliveryConfig, groupId: string, crew: Crew, date: string | undefined, at: string, reason = "") {
  const group = data.groups[config.assignBy].find((g) => g.id === groupId)!;
  const before = planned(config, group, date);
  const changes = crewChanges(data, config, before, { ...before, ...crew });
  if (!changes.length) return changes;
  if (date && config.planByDate) group.byDate = { ...group.byDate, [date]: { ...storedCrew(config, group, date), ...crew } };
  else { Object.assign(group, structuredClone(crew)); group.byDate = undefined; }
  const text = `${reason}${group.name}${date && config.planByDate ? ` el ${date.split("-").reverse().join("/")}` : ""}. ${changes.join(". ")}`;
  // Las operaciones siguen en la misma jornada: solo se anota quién y con qué se harán ahora.
  for (const stop of openWork(data, config.assignBy, groupId, config.planByDate ? date : undefined)) {
    stop.history.push({ at, text: changes.join(". ") });
  }
  (group.history ??= []).unshift({ at, text: changes.join(". ") });
  data.log.unshift({ id: `asig-${groupId}-${at}-${data.log.length}`, at, text: `Asignación. ${text}` });
  return changes;
}

/** Cambia vehículo, conductor, ayudante… de una jornada, para siempre o solo un día. No mueve ni duplica operaciones. */
export function updateCrew(source: Data, config: DeliveryConfig, groupId: string, crew: Crew, at: string, date?: string): Data {
  if (crewConflicts(source, config, groupId, crew, date).length) return source;
  const data = structuredClone(source);
  return write(data, config, groupId, crew, date, at).length ? data : source;
}

/** Pasa las operaciones sin terminar de una jornada a otra: avería, baja o cambio de ruta. */
export function moveWork(source: Data, config: DeliveryConfig, from: string, to: string, at: string, date?: string, only?: string): Data {
  if (from === to) return source;
  const data = structuredClone(source);
  const unit = config.assignBy;
  const name = (id: string) => data.groups[unit].find((g) => g.id === id)?.name;
  // Lo que sigue con la organización anterior solo se mueve al reorganizarlo.
  const list = openWork(data, unit, from, date).filter((s) => !s.org && (!only || s.id === only));
  if (!list.length || !name(to)) return source;
  for (const stop of list) {
    place(stop, unit, to);
    stop.history.push({ at, text: `Pasada de ${name(from)} a ${name(to)}` });
  }
  data.log.unshift({ id: `mov-${from}-${at}-${data.log.length}`, at, text: `Asignación. ${count(list.length, "operación", "operaciones")} de ${name(from)} ${list.length === 1 ? "pasa" : "pasan"} a ${name(to)}.` });
  return data;
}

/** Da jornada a una operación suelta. */
export function placeWork(source: Data, config: DeliveryConfig, stopId: string, groupId: string, at: string): Data {
  const group = source.groups[config.assignBy].find((g) => g.id === groupId);
  if (!group || !source.stops.some((s) => s.id === stopId)) return source;
  const data = structuredClone(source);
  const stop = data.stops.find((s) => s.id === stopId)!;
  place(stop, config.assignBy, groupId);
  stop.history.push({ at, text: `Asignada a ${group.name}` });
  return data;
}

/** Los vehículos son los que tiene la empresa; lo demás se puede ampliar. */
export const canAddGroup = (unit: Unit) => unit === "ruta" || unit === "pareja" || unit === "equipo";
export function addGroup(source: Data, config: DeliveryConfig, name: string, crew: Crew, at: string, id: string): Data {
  if (!name.trim() || !canAddGroup(config.assignBy) || source.groups[config.assignBy].some((g) => g.name.toLowerCase() === name.trim().toLowerCase()) || crewConflicts(source, config, id, crew).length) return source;
  const data = structuredClone(source);
  data.groups[config.assignBy].push({ id, name: name.trim(), ...structuredClone(crew), history: [{ at, text: "Creada en la oficina" }] });
  data.log.unshift({ id: `alta-${id}`, at, text: `Asignación. Nueva: ${name.trim()}.` });
  return data;
}

/* ---------- Asignaciones habituales ---------- */

/** Retrato de un reparto para volver a usarlo. No forma parte de los datos: se guarda aparte. */
export function makePreset(data: Data, config: DeliveryConfig, name: string, id: string, date?: string): Preset {
  const groups = data.groups[config.assignBy];
  return { id, name: name.trim(), unit: config.assignBy, groups: Object.fromEntries(groups.map((g) => [g.id, storedCrew(config, g, date)])), names: Object.fromEntries(groups.map((g) => [g.id, g.name])) };
}
/** Una habitual con el mismo nombre y la misma forma de organizarse sustituye a la anterior. */
export const addPreset = (list: Preset[], preset: Preset) => (preset.name ? [...list.filter((p) => p.unit !== preset.unit || p.name.toLowerCase() !== preset.name.toLowerCase()), preset] : list);
/** Recupera un reparto guardado. Se sustituye entero, así que no puede dejar a nadie en dos sitios. */
export function applyPreset(source: Data, config: DeliveryConfig, preset: Preset, at: string, date?: string): Data {
  if (preset.unit !== config.assignBy) return source;
  const data = structuredClone(source);
  const groups = data.groups[preset.unit];
  let changed = 0;
  for (const [id, saved] of Object.entries(preset.groups)) {
    // Personas o vehículos que ya no existen no se recuperan.
    const crew: Crew = { ...saved, members: saved.members.map((m) => (data.workers.some((w) => w.id === m) ? m : "")) };
    if (crew.vehicleId && !data.vehicles.some((v) => v.id === crew.vehicleId)) delete crew.vehicleId;
    if (!groups.some((g) => g.id === id)) {
      const name = preset.names[id];
      if (!name || !canAddGroup(preset.unit) || groups.some((g) => g.name.toLowerCase() === name.toLowerCase())) continue;
      groups.push({ id, name, members: [], history: [] });
    }
    changed += write(data, config, id, crew, date, at, `«${preset.name}» · `).length;
  }
  return changed ? data : source;
}

/* ---------- Constancia ---------- */

/** Quién, con qué y desde dónde, tal como estaba al registrar. Los cambios posteriores no lo alteran. */
export function stampOf(data: Data, config: DeliveryConfig, stop: Pick<Stop, "assigned" | "date" | "org">, shopId?: string): Stamp {
  const group = itemJornada(data, config, stop);
  return { level: config.confirmLevel, group: group?.name, members: group?.members ?? [], vehicleId: group?.vehicleId, shift: group?.shift, warehouseId: group?.warehouseId, branchId: group?.branchId, carrierId: group?.carrierId, address: data.establishments.find((e) => e.id === shopId)?.address };
}

/* ---------- Cambio de forma de organizarse ---------- */

type Assignable = { assigned: Partial<Record<Unit, string>>; org?: Dim[]; date: string };
/** Asigna a mano o por regla, con la organización de ahora. */
export function place(item: Assignable, unit: Unit, groupId?: string) {
  item.assigned = groupId ? { [unit]: groupId } : {};
  delete item.org;
}
/** Organización con la que se asignó algo: la suya si la empresa ha cambiado después; si no, la actual. */
export const orgOf = (config: DeliveryConfig, item?: { org?: Dim[] }): DeliveryConfig => (item?.org ? setAssign(config, item.org) : config);
/** Jornada de una operación, con las personas y el vehículo que tenía al asignarla. */
export function itemJornada(data: Data, config: DeliveryConfig, item: Assignable, date = item.date): Group | undefined {
  const org = orgOf(config, item);
  return jornada(data, org, item.assigned[org.assignBy], date);
}

const essentials = (g?: Group) => JSON.stringify(g && [g.name, g.members, g.vehicleId, g.shift, g.warehouseId, g.branchId, g.carrierId]);
/**
 * Al cambiar la configuración, lo asignado sigue con su persona, vehículo y ruta: cada operación recuerda
 * con qué organización se repartió. La nueva vale para lo nuevo. Solo la oficina puede reorganizar lo demás.
 */
export function keepAssignments(data: Data, from: DeliveryConfig, to: DeliveryConfig, items: Assignable[]) {
  for (const item of items) {
    if (!Object.keys(item.assigned).length) continue;
    const before = orgOf(from, item);
    const same = before.assignBy === to.assignBy && essentials(itemJornada(data, before, { ...item, org: undefined })) === essentials(itemJornada(data, to, { ...item, org: undefined }));
    if (same) delete item.org;
    else item.org = [...before.assign];
  }
}
export function reconfigure(source: Data, from: DeliveryConfig, to: DeliveryConfig): Data {
  if (from.assign.join() === to.assign.join()) return source;
  const data = structuredClone(source);
  keepAssignments(data, from, to, data.stops);
  return data;
}

/** Con qué criterio se propone reorganizar lo que ya está asignado. */
export type ReorderBy = "personas" | "zona";
/** Jornada actual que se propone para algo ya asignado. Sin una clara, ninguna: se queda como está. */
export function suggestGroup(data: Data, config: DeliveryConfig, item: Assignable, zone: string, by: ReorderBy): string | undefined {
  const now = itemJornada(data, config, item);
  if (!now) return undefined;
  const list = jornadas(data, config, item.date);
  const alike = (g: Group) => (now.vehicleId && g.vehicleId === now.vehicleId ? 4 : 0) + (now.members[0] && g.members[0] === now.members[0] ? 3 : 0) + g.members.filter((m) => now.members.includes(m)).length;
  const best = (groups: Group[]) => [...groups].sort((a, b) => alike(b) - alike(a))[0];
  if (by === "zona") return best(list.filter((g) => g.members.length && g.zones?.includes(zone)))?.id;
  if (!item.org) return undefined;
  if (orgOf(config, item).assignBy === config.assignBy && list.some((g) => g.id === now.id)) return now.id;
  const match = best(list.filter((g) => alike(g) > 0));
  return match?.id;
}
/** Hay algo que cambiar: otra jornada, o la misma con la organización de ahora. */
export const wouldMove = (config: DeliveryConfig, item: Assignable, groupId?: string) => Boolean(groupId) && (Boolean(item.org) || item.assigned[config.assignBy] !== groupId);

export type Reassign = { id: string; groupId: string };
/** Reorganiza solo lo elegido, después de verlo y confirmarlo. Lo terminado no se toca. */
export function reorganize(source: Data, config: DeliveryConfig, moves: Reassign[], at: string): Data {
  const data = structuredClone(source);
  let changed = 0;
  for (const { id, groupId } of moves) {
    const stop = data.stops.find((s) => s.id === id);
    const target = data.groups[config.assignBy].find((g) => g.id === groupId);
    if (!stop || !target || !isOpen(stop) || !wouldMove(config, stop, groupId)) continue;
    const before = itemJornada(data, config, stop)?.name ?? "sin asignar";
    place(stop, config.assignBy, groupId);
    stop.history.push({ at, text: `Reorganizada por la oficina: ${before} → ${target.name}` });
    changed += 1;
  }
  if (!changed) return source;
  data.log.unshift({ id: `reorg-${at}-${data.log.length}`, at, text: `Asignación. La oficina reorganiza ${count(changed, "operación", "operaciones")}.` });
  return data;
}

/** Jornada a la que va algo que un móvil guardó cuando la empresa se organizaba de otra forma. */
export function landing(data: Data, config: DeliveryConfig, unit: Unit, groupId?: string, by?: string): string | undefined {
  if (unit === config.assignBy || !groupId) return groupId;
  const person = by ?? data.groups[unit].find((g) => g.id === groupId)?.members[0];
  return person && memberJornadas(data, config, person)[0]?.id;
}

/** Quién y con qué consta: lo registrado si ya está hecho; si no, lo previsto ahora. */
export function crewOf(data: Data, config: DeliveryConfig, stop: Stop): Pick<Group, "members" | "vehicleId" | "shift" | "warehouseId" | "branchId" | "carrierId"> & { name?: string } {
  const stamp = !isOpen(stop) && stop.docs.length ? stop.resolutions[stop.docs[0].id]?.stamp : undefined;
  return stamp ? { ...stamp, name: stamp.group } : (itemJornada(data, config, stop, stop.date < data.today ? data.today : stop.date) ?? { members: [] });
}

/* ---------- El trabajo de una persona ---------- */

/**
 * El móvil es de una persona, no de una jornada: recibe lo que le toca sea cual sea la forma de
 * organizarse, y conserva lo que ya registró aunque después cambie la configuración o el equipo.
 */
const recordedBy = (list: Resolution[], member: string) => list.some((r) => r.by === member || r.extras?.some((x) => x.by === member));
/** Lo registró alguna vez, también en un intento anterior. */
export const registeredBy = (stop: Stop, member: string) => recordedBy([...Object.values(stop.resolutions), ...(stop.attempts ?? [])], member);
export const worksOn = (data: Data, config: DeliveryConfig, stop: Stop, member: string) => crewOf(data, config, stop).members.includes(member) || recordedBy(Object.values(stop.resolutions), member);
export const memberJornadas = (data: Data, config: DeliveryConfig, member: string, date?: string) => jornadas(data, config, date).filter((g) => g.members.includes(member));
/** Sin jornada que la cubra: la oficina tiene que verla siempre. */
export const isUnassigned = (data: Data, config: DeliveryConfig, stop: Stop) => {
  const unit = orgOf(config, stop).assignBy;
  return !data.groups[unit].some((g) => g.id === stop.assigned[unit]);
};
/** Jornadas de las que forma parte el trabajo de una persona, también las que siguen como antes de cambiar la configuración. */
export function workGroups(config: DeliveryConfig, crews: Group[], items: Assignable[]): { unit: Unit; groupId: string }[] {
  const list = [...crews.map((g) => ({ unit: config.assignBy, groupId: g.id })), ...items.filter((i) => i.org).map((i) => { const unit = orgOf(config, i).assignBy; return { unit, groupId: i.assigned[unit]! }; })];
  return list.filter((x, i) => list.findIndex((y) => y.unit === x.unit && y.groupId === x.groupId) === i);
}
/** Con quién y con qué trabaja hoy una persona: las jornadas de lo que ya tenía y las de la organización actual. */
export function phoneCrews(data: Data, config: DeliveryConfig, crews: Group[], items: Assignable[]): { group: Group; unit: Unit; driver: boolean }[] {
  const before = new Map(items.filter((i) => i.org).flatMap((i) => { const org = orgOf(config, i); const group = itemJornada(data, config, i); return group ? [[`${org.assignBy}-${group.id}`, { group, unit: org.assignBy, driver: uses(org, "conductor") }] as const] : []; }));
  // Con trabajo repartido antes, una jornada nueva todavía vacía solo confundiría.
  const now = crews.filter((g) => !before.size || items.some((i) => !i.org && i.assigned[config.assignBy] === g.id));
  return [...before.values(), ...now.map((group) => ({ group, unit: config.assignBy, driver: uses(config, "conductor") }))];
}
/** Móviles que se enseñan. Quien trabaja solo ve el suyo y los de quien todavía tenga trabajo o historial. */
export const shownWorkers = (data: Data, config: DeliveryConfig, items: Assignable[], registered: (id: string) => boolean) =>
  data.workers.filter((w, i) => !config.solo || i === 0 || registered(w.id) || items.some((x) => itemJornada(data, config, x)?.members.includes(w.id)));
/** Lo atrasado sigue a la vista el día de hoy: planificar por fechas no puede esconderlo. */
export const isDue = (today: string, day: string, date: string, open: boolean) => date === day || (day === today && open && date < today);
/** Días con trabajo a partir de hoy; hoy y mañana aparecen siempre. */
export const dayOptions = (today: string, tomorrow: string, dates: string[]) => [...new Set([today, tomorrow, ...dates.filter((d) => d > today)])].sort().map((id) => ({ id, label: id === today ? "Hoy" : id === tomorrow ? "Mañana" : new Date(`${id}T12:00:00`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }) }));
