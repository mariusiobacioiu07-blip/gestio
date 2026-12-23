/**
 * Asignación combinable. La empresa marca todo lo que usa (ruta, vehículo, conductor, ayudante…) y cada
 * jornada lo reúne. Una operación pertenece a una jornada; cambiar quién o con qué se hace no la toca.
 */
import type { Crew, Data, Dim, Group, Shift, Stamp, Stop, Unit } from "./types";
import type { DeliveryConfig } from "./config";

export const dims: Dim[] = ["trabajador", "conductor", "ayudante", "equipo", "vehiculo", "ruta", "zona", "fecha", "turno", "almacen", "delegacion"];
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
export const setAssign = <C extends DeliveryConfig>(config: C, assign: Dim[]): C => ({ ...config, assign: dims.filter((d) => assign.includes(d)), assignBy: leadUnit(assign), planByDate: assign.includes("fecha") });
export const uses = (config: Pick<DeliveryConfig, "assign">, dim: Dim) => config.assign.includes(dim);

const crewKeys = ["members", "vehicleId", "teamId", "zones", "shift", "warehouseId", "branchId"] as const;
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
    byDate: undefined,
  };
}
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
    stop.assigned = { [config.assignBy]: groupId };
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
  const list = openWork(data, unit, from, date).filter((s) => !only || s.id === only);
  if (!list.length || !name(to)) return source;
  for (const stop of list) {
    place(stop, unit, to);
    stop.history.push({ at, text: `Pasada de ${name(from)} a ${name(to)}` });
  }
  data.log.unshift({ id: `mov-${from}-${at}-${data.log.length}`, at, text: `Asignación. ${list.length} operación(es) de ${name(from)} pasan a ${name(to)}.` });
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

export function savePreset(source: Data, config: DeliveryConfig, name: string, id: string, date?: string): Data {
  if (!name.trim()) return source;
  const data = structuredClone(source);
  const groups = Object.fromEntries(data.groups[config.assignBy].map((g) => [g.id, storedCrew(config, g, date)]));
  data.presets = [...data.presets.filter((p) => p.unit !== config.assignBy || p.name.toLowerCase() !== name.trim().toLowerCase()), { id, name: name.trim(), unit: config.assignBy, groups }];
  return data;
}
/** Recupera un reparto guardado. Se sustituye entero, así que no puede dejar a nadie en dos sitios. */
export function applyPreset(source: Data, config: DeliveryConfig, presetId: string, at: string, date?: string): Data {
  const preset = source.presets.find((p) => p.id === presetId);
  if (!preset || preset.unit !== config.assignBy) return source;
  const data = structuredClone(source);
  let changed = 0;
  for (const [id, crew] of Object.entries(preset.groups)) if (data.groups[preset.unit].some((g) => g.id === id)) changed += write(data, config, id, crew, date, at, `«${preset.name}» · `).length;
  return changed ? data : source;
}
export const removePreset = (source: Data, id: string): Data => ({ ...source, presets: source.presets.filter((p) => p.id !== id) });

/* ---------- Constancia ---------- */

/** Quién, con qué y desde dónde, tal como estaba al registrar. Los cambios posteriores no lo alteran. */
export function stampOf(data: Data, config: DeliveryConfig, stop: Pick<Stop, "assigned" | "date">): Stamp {
  const group = jornada(data, config, stop.assigned[config.assignBy], stop.date);
  return { level: config.confirmLevel, group: group?.name, members: group?.members ?? [], vehicleId: group?.vehicleId, shift: group?.shift, warehouseId: group?.warehouseId, branchId: group?.branchId };
}

/* ---------- Cambio de forma de organizarse ---------- */

type Assignable = { assigned: Partial<Record<Unit, string>> };
/**
 * Asigna a mano o por regla. Lo que hubiera en otras formas de organizarse deja de valer; si nadie toca
 * la asignación, se conserva y al volver a esa forma todo queda como estaba.
 */
export function place(item: Assignable, unit: Unit, groupId?: string) {
  if (item.assigned[unit] !== groupId || !groupId) item.assigned = groupId ? { [unit]: groupId } : {};
}

/** Lleva a otra jornada las personas y lo demás que la empresa usaba, sin inventar lo que no usaba. */
function carry(data: Data, from: DeliveryConfig, to: DeliveryConfig, old: Group, target: Group, busy: Set<string>, date?: string): Crew {
  const plan = planned(from, old, date);
  const people = crewMembers(data, from, plan);
  const next = storedCrew(to, target, undefined);
  const seats = uses(from, "conductor") || uses(from, "ayudante");
  if (seats ? next.members.join() !== plan.members.join() : !people.every((m) => next.members.includes(m))) next.members = seats ? [...plan.members] : people;
  // Quien ya tiene su propio trabajo no puede figurar a la vez en la jornada de otro.
  if (next.members.some((m) => busy.has(m) && !people.includes(m))) next.members = next.members.map((m) => (busy.has(m) && !people.includes(m) ? "" : m)).filter((m, i) => m || i < 2);
  if (uses(from, "vehiculo") && to.assignBy !== "vehiculo") next.vehicleId = plan.vehicleId;
  if (uses(from, "equipo") && to.assignBy !== "equipo") next.teamId = from.assignBy === "equipo" ? old.id : plan.teamId;
  if (uses(from, "turno")) next.shift = plan.shift;
  if (uses(from, "almacen")) next.warehouseId = plan.warehouseId;
  if (uses(from, "delegacion")) next.branchId = plan.branchId;
  return structuredClone(next);
}

/** Jornada que recibe el trabajo de otra, con su mismo equipo y vehículo. Sin personas ni vehículo libre, ninguna. */
function matchGroup(data: Data, from: DeliveryConfig, to: DeliveryConfig, old: Group, taken: Set<string>, busy: Set<string>): Group | undefined {
  const target = data.groups[to.assignBy];
  const people = crewMembers(data, from, old);
  const settle = (g?: Group) => { if (g && !taken.has(g.id)) Object.assign(g, carry(data, from, to, old, g, busy), { members: g.members }); return g; };
  if (to.assignBy === "trabajador") return settle(target.find((g) => g.members[0] === people[0]));
  if (to.assignBy === "equipo") {
    const known = target.find((g) => g.id === old.teamId && uses(from, "equipo")) ?? target.find((g) => people.length > 0 && people.every((m) => g.members.includes(m)));
    if (known) return settle(known);
  }
  const free = target.filter((g) => !taken.has(g.id));
  let match = to.assignBy === "equipo" ? undefined : (uses(from, "vehiculo") && old.vehicleId && free.find((g) => g.vehicleId === old.vehicleId)) || free.find((g) => people[0] && g.members[0] === people[0]) || free[0];
  if (!match && to.assignBy !== "vehiculo") target.push((match = { id: `${to.assignBy}-${old.id}`, name: old.name, members: [] }));
  if (!match) return target.find((g) => people[0] && g.members.includes(people[0]));
  return settleCrew(data, from, to, old, match, taken, busy);
}
/** Deja en la jornada nueva a quienes llevan ahora ese trabajo. */
function settleCrew(data: Data, from: DeliveryConfig, to: DeliveryConfig, old: Group, match: Group, taken: Set<string>, busy: Set<string>): Group {
  if (to.assignBy === "trabajador") return match;
  const target = data.groups[to.assignBy];
  const crew = carry(data, from, to, old, match, busy);
  // Quien pasa a esta jornada sale de cualquier otra sin trabajo en la que figurase.
  for (const other of target.filter((g) => g.id !== match.id && !taken.has(g.id) && g.members.some((m) => crew.members.includes(m)))) other.members = to.assignBy === "equipo" ? other.members.filter((m) => !crew.members.includes(m)) : other.members.map((m) => (crew.members.includes(m) ? "" : m));
  Object.assign(match, crew);
  match.byDate = from.planByDate && to.planByDate && old.byDate ? Object.fromEntries(Object.keys(old.byDate).map((d) => [d, carry(data, from, to, old, match, busy, d)])) : undefined;
  return match;
}

/**
 * Al cambiar lo que da nombre a las jornadas, cada operación sigue con las mismas personas y vehículo.
 * Solo «zona» las reparte de nuevo, porque decide la dirección. `extra` son las visitas de Recogidas.
 */
export function regroupIn(data: Data, from: DeliveryConfig, to: DeliveryConfig, extra: (Assignable & { shopId: string })[] = []) {
  if (from.assignBy === to.assignBy) return;
  const target = data.groups[to.assignBy];
  const known = (id?: string) => target.find((g) => g.id === id);
  const items = [...data.stops.map((s) => ({ item: s as Assignable, shopId: s.establishmentId })), ...extra.map((v) => ({ item: v as Assignable, shopId: v.shopId }))];
  // Lo que ya estuvo organizado así y nadie ha tocado vuelve a su sitio.
  const found = new Map<string, string | undefined>();
  for (const { item } of items) if (item.assigned[from.assignBy] && known(item.assigned[to.assignBy])) found.set(item.assigned[from.assignBy]!, item.assigned[to.assignBy]!);
  const settled = new Set<string>();
  const working = new Set(items.filter(({ item }) => ("docs" in item ? isOpen(item as Stop) : (item as { status?: string }).status === "prevista")).map(({ item }) => item.assigned[from.assignBy]));
  const busy = new Set(data.groups[from.assignBy].filter((g) => working.has(g.id)).flatMap((g) => crewMembers(data, from, g)));
  const taken = new Set([...found.values()].filter((id): id is string => Boolean(id)));
  for (const { item, shopId } of items) {
    if (known(item.assigned[to.assignBy])) continue;
    const old = data.groups[from.assignBy].find((g) => g.id === item.assigned[from.assignBy]);
    if (!old) { item.assigned = {}; continue; }
    if (to.assignBy === "zona") {
      const zone = data.establishments.find((e) => e.id === shopId)?.zone ?? "";
      item.assigned.zona = (target.find((g) => g.zones?.includes(zone)) ?? target[0]).id;
      continue;
    }
    if (!found.has(old.id)) {
      const match = matchGroup(data, from, to, old, taken, busy)?.id;
      found.set(old.id, match);
      if (match) taken.add(match);
    } else if (!settled.has(old.id) && known(found.get(old.id))) settleCrew(data, from, to, old, known(found.get(old.id))!, taken, busy);
    settled.add(old.id);
    item.assigned[to.assignBy] = found.get(old.id);
  }
}
export function regroup(source: Data, from: DeliveryConfig, to: DeliveryConfig): Data {
  if (from.assignBy === to.assignBy) return source;
  const data = structuredClone(source);
  regroupIn(data, from, to);
  return data;
}

/** Jornada a la que va algo que un móvil guardó cuando la empresa se organizaba de otra forma. */
export function landing(data: Data, config: DeliveryConfig, unit: Unit, groupId?: string, by?: string): string | undefined {
  if (unit === config.assignBy || !groupId) return groupId;
  const person = by ?? data.groups[unit].find((g) => g.id === groupId)?.members[0];
  return person && memberJornadas(data, config, person)[0]?.id;
}

/** Quién y con qué consta: lo registrado si ya está hecho; si no, lo previsto ahora. */
export function crewOf(data: Data, config: DeliveryConfig, stop: Stop): Pick<Group, "members" | "vehicleId" | "shift" | "warehouseId" | "branchId"> & { name?: string } {
  const stamp = !isOpen(stop) && stop.docs.length ? stop.resolutions[stop.docs[0].id]?.stamp : undefined;
  return stamp ? { ...stamp, name: stamp.group } : (jornada(data, config, stop.assigned[config.assignBy], stop.date < data.today ? data.today : stop.date) ?? { members: [] });
}

/* ---------- El trabajo de una persona ---------- */

/**
 * El móvil es de una persona, no de una jornada: recibe lo que le toca sea cual sea la forma de
 * organizarse, y conserva lo que ya registró aunque después cambie la configuración o el equipo.
 */
export const registeredBy = (stop: Stop, member: string) => Object.values(stop.resolutions).some((r) => r.by === member || r.extras?.some((x) => x.by === member));
export const worksOn = (data: Data, config: DeliveryConfig, stop: Stop, member: string) => crewOf(data, config, stop).members.includes(member) || registeredBy(stop, member);
export const memberJornadas = (data: Data, config: DeliveryConfig, member: string, date?: string) => jornadas(data, config, date).filter((g) => g.members.includes(member));
/** Sin jornada que la cubra: la oficina tiene que verla siempre. */
export const isUnassigned = (data: Data, config: DeliveryConfig, stop: Stop) => !data.groups[config.assignBy].some((g) => g.id === stop.assigned[config.assignBy]);
/** Lo atrasado sigue a la vista el día de hoy: planificar por fechas no puede esconderlo. */
export const isDue = (today: string, day: string, date: string, open: boolean) => date === day || (day === today && open && date < today);
/** Días con trabajo a partir de hoy; hoy y mañana aparecen siempre. */
export const dayOptions = (today: string, tomorrow: string, dates: string[]) => [...new Set([today, tomorrow, ...dates.filter((d) => d > today)])].sort().map((id) => ({ id, label: id === today ? "Hoy" : id === tomorrow ? "Mañana" : new Date(`${id}T12:00:00`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }) }));
