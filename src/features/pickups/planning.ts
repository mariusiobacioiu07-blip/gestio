/** Planificación: a qué visita va cada orden. Una orden tiene como mucho una tarea pendiente. */
import { keepAssignments, itemJornada, moveWork, place, soloGroup, wouldMove, type Reassign } from "../deliveries/assign";
import { prepareCrews, reorderItems, summaryText, type DayPlan } from "../deliveries/prepare";
import { addDays } from "../deliveries/seed";
import { addDeliveries } from "../deliveries/service";
import { ruleGroup } from "../deliveries/logic";
import { count } from "../common/text";
import type { Stop } from "../deliveries/types";
import type { PickupConfig } from "./config";
import { canPlan, dayText, edit, orderById, personName, quantities, shopById, uid, visitById, visitGroup } from "./logic";
import type { Order, PickupData, Visit } from "./types";

/** Visita en la que una orden puede volver a intentarse. Nunca la misma en la que acaba de fallar. */
export function compatible(data: PickupData, order: Order, visit: Visit) {
  return visit.shopId === order.shopId && visit.status === "prevista" && visit.date >= data.today && (!order.earliest || visit.date >= order.earliest) && !order.attempts.some((a) => a.visitId === visit.id);
}
const nextVisit = (data: PickupData, order: Order) => data.visits.filter((v) => compatible(data, order, v)).sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)[0];

function assign(order: Order, visit: Visit, at: string) {
  if (order.task?.visitId === visit.id) return;
  order.task = { id: uid("t"), visitId: visit.id };
  order.history.push({ at, text: `Programada en la visita del ${dayText(visit.date)}` });
}

/** Asigna las órdenes que esperan a las visitas que ya existen. Se puede repetir sin duplicar nada. */
export function linkWaiting(data: PickupData, at: string) {
  for (const order of data.orders) {
    if (order.task || !canPlan(order)) continue;
    const { wait } = order;
    const visit = wait.mode === "proxima" ? nextVisit(data, order) : wait.mode === "fecha" ? data.visits.find((v) => v.date === wait.date && compatible(data, order, v)) : undefined;
    if (visit) assign(order, visit, at);
  }
}

/** Devuelve a la bandeja una orden que se queda sin visita. */
export function release(data: PickupData, config: PickupConfig, order: Order, at: string, text: string) {
  order.task = undefined;
  order.wait = config.reprogram === "automatica" || order.wait.mode === "proxima" ? { mode: "proxima" } : { mode: "oficina" };
  order.history.push({ at, text });
}

export type PlanChoice = { mode: "proxima" } | { mode: "fecha"; date: string } | { mode: "oficina" } | { mode: "confirmacion"; review: string };
/** Por qué no se puede elegir una opción. */
export function planProblem(data: PickupData, order: Order, choice: PlanChoice): string | undefined {
  if (!canPlan(order)) return "Esta orden no se puede programar ahora.";
  const day = choice.mode === "fecha" ? choice.date : choice.mode === "confirmacion" ? choice.review : undefined;
  if (day === "") return "Elige una fecha.";
  if (day && day < data.today) return "La fecha ya ha pasado.";
  if (choice.mode === "fecha" && order.earliest && choice.date < order.earliest) return `El cliente no puede antes del ${dayText(order.earliest)}.`;
}
export const plan = (source: PickupData, orderId: string, choice: PlanChoice, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, orderId)!;
    if (planProblem(data, order, choice)) return false;
    const same = JSON.stringify(order.wait) === JSON.stringify(choice);
    if (same && (order.task || choice.mode !== "oficina")) return false;
    order.task = undefined;
    order.wait = choice;
    order.history.push({ at, text: { proxima: "La oficina elige: próxima visita a esta tienda", fecha: `La oficina elige el ${dayText((choice as { date?: string }).date)}`, oficina: "La oficina la deja sin fecha", confirmacion: `A la espera de que la tienda confirme. Revisar el ${dayText((choice as { review?: string }).review)}` }[choice.mode] });
    linkWaiting(data, at);
  });

/* ---------- Visitas ---------- */

/** La visita va con quien lleva su entrega. */
export function followStop(visit: Visit, stop: Pick<Visit, "assigned" | "org">) {
  visit.assigned = { ...stop.assigned };
  if (stop.org) visit.org = [...stop.org];
  else delete visit.org;
}
/** Visita solo para recoger. La crea la oficina: el sistema no genera viajes por su cuenta. */
export function addVisit(data: PickupData, config: PickupConfig, input: { shopId: string; date: string; groupId?: string; stopId?: string }, at: string): Visit {
  const unit = config.shared.assignBy;
  const groupId = input.groupId ?? soloGroup(data.deliveries, config.shared) ?? (config.shared.autoAssign ? ruleGroup(data.deliveries, unit, shopById(data, input.shopId).zone).id : undefined);
  const existing = data.visits.find((v) => v.shopId === input.shopId && v.date === input.date && v.status === "prevista" && (!input.stopId || !v.stopId || v.stopId === input.stopId) && (!groupId || (!v.org && (!v.assigned[unit] || v.assigned[unit] === groupId))));
  if (existing) {
    if (!existing.org) existing.assigned[unit] ??= groupId;
    existing.stopId ??= input.stopId;
    return existing;
  }
  const visit: Visit = { id: uid("v"), shopId: input.shopId, date: input.date, assigned: groupId ? { [unit]: groupId } : {}, order: data.visits.length, stopId: input.stopId, status: "prevista", history: [{ at, text: "Visita creada" }] };
  data.visits.push(visit);
  return visit;
}
/** Visita de una entrega: una nueva o la que ya había, siempre con la misma asignación que la entrega. */
export function addVisitFor(data: PickupData, config: PickupConfig, stop: Stop, at: string) {
  const visit = addVisit(data, config, { shopId: stop.establishmentId, date: stop.date, groupId: stop.org ? undefined : stop.assigned[config.shared.assignBy], stopId: stop.id }, at);
  if (visit.stopId === stop.id && stop.org) followStop(visit, stop);
}
export const createVisit = (source: PickupData, config: PickupConfig, input: { shopId: string; date: string; groupId?: string }, at: string) =>
  edit(source, (data) => {
    if (input.date < data.today) return false;
    addVisit(data, config, input, at);
    linkWaiting(data, at);
  });

/** Cambia quién va: otra ruta, otro conductor u otro vehículo. Las tareas siguen en la visita. */
export const reassignVisit = (source: PickupData, config: PickupConfig, visitId: string, groupId: string | undefined, at: string) =>
  edit(source, (data) => {
    const visit = visitById(data, visitId)!;
    const unit = config.shared.assignBy;
    if (!visit.org && visit.assigned[unit] === groupId) return false;
    place(visit, unit, groupId);
    const stop = data.deliveries.stops.find((s) => s.id === visit.stopId);
    if (stop) place(stop, unit, groupId);
    visit.history.push({ at, text: `Reasignada a ${visitGroup(data, config, visit)?.name ?? "nadie"}` });
  });

export const cancelVisit = (source: PickupData, config: PickupConfig, visitId: string, at: string) =>
  edit(source, (data) => {
    const visit = visitById(data, visitId)!;
    if (visit.status !== "prevista") return false;
    visit.status = "cancelada";
    visit.history.push({ at, text: "Visita cancelada" });
    for (const order of data.orders.filter((o) => o.task?.visitId === visitId)) release(data, config, order, at, "Visita cancelada: la recogida vuelve a pendientes. No cuenta como intento");
    linkWaiting(data, at);
  });

/** El trabajador se marcha: lo que no ha intentado vuelve a la bandeja sin contar como intento. */
export function finishVisit(data: PickupData, config: PickupConfig, visit: Visit, at: string, by?: string) {
  if (visit.status !== "prevista") return;
  visit.autoClosed = undefined;
  visit.status = "terminada";
  visit.leftAt = at;
  visit.history.push({ at, text: `Visita terminada${by ? ` por ${personName(data, by)}` : ""}` });
  const skipped = data.orders.filter((o) => o.task?.visitId === visit.id);
  if (skipped.length) visit.skipped = skipped.map((o) => o.code);
  for (const order of skipped) release(data, config, order, at, "La visita terminó sin intentar esta recogida. No cuenta como intento");
}

/** Lo que impide cerrar una visita: facturas sin registrar, recogidas sin intentar o permisos sin respuesta. */
export function visitPending(data: PickupData, visit: Visit): string[] {
  const stop = data.deliveries.stops.find((s) => s.id === visit.stopId);
  return [
    ...(stop?.docs.filter((d) => !stop.resolutions[d.id]).map((d) => `Entrega: factura ${d.invoiceRef}`) ?? []),
    ...data.orders.filter((o) => o.task?.visitId === visit.id).map((o) => `Recogida ${o.code}`),
    ...data.requests.filter((r) => r.visitId === visit.id && (r.status === "pendiente" || r.status === "informacion")).map((r) => `Permiso sin respuesta: ${r.product}`),
  ];
}
/** Cierra la visita en la que se acaba de registrar lo último. Nunca con algo pendiente ni si la empresa prefiere cerrarla a mano. */
export function closeIfDone(data: PickupData, config: PickupConfig, visit: Visit | undefined, record: { at: string; by: string }, at: string) {
  if (!config.shared.autoClose || visit?.status !== "prevista" || visit.date !== data.today || visitPending(data, visit).length) return;
  visit.status = "terminada";
  visit.leftAt = record.at;
  visit.autoClosed = true;
  visit.history.push({ at, text: `Visita cerrada sola al registrar ${personName(data, record.by)} lo último: no quedaba nada pendiente` });
}
export function reopenVisit(data: PickupData, visit: Visit | undefined, by: string, at: string) {
  if (visit?.status !== "terminada" || visit.date !== data.today) return;
  visit.status = "prevista";
  visit.leftAt = visit.autoClosed = visit.skipped = undefined;
  visit.history.push({ at, text: `${personName(data, by)} sigue en la tienda: la visita vuelve a estar abierta` });
}

const attended = (data: PickupData, visit: Visit) =>
  data.orders.some((o) => o.attempts.some((a) => a.visitId === visit.id)) || Object.keys(data.deliveries.stops.find((s) => s.id === visit.stopId)?.resolutions ?? {}).length > 0;

/** Pasa a otro día: cierra las visitas anteriores, genera lo periódico y programa lo que esperaba. */
export function moveTo(data: PickupData, config: PickupConfig, date: string, at: string) {
  if (date <= data.today) return;
  for (const visit of data.visits.filter((v) => v.status === "prevista" && v.date < date)) {
    if (attended(data, visit)) finishVisit(data, config, visit, at);
    else {
      visit.status = "no_atendida";
      visit.history.push({ at, text: "Nadie acudió" });
      for (const order of data.orders.filter((o) => o.task?.visitId === visit.id)) release(data, config, order, at, "Nadie acudió a la visita: vuelve a pendientes. No cuenta como intento");
    }
  }
  data.today = date;
  data.deliveries.today = date;
  if (config.recurring) generateRecurring(data, at);
  linkWaiting(data, at);
}

/** Cada periodo de un servicio genera una orden nueva y solo una. Lo que no se recogió sigue en la suya. */
export function generateRecurring(data: PickupData, at: string) {
  for (const service of data.recurring.filter((r) => r.active)) {
    while (service.next <= data.today) {
      const id = `${service.id}-${service.next}`;
      if (!data.orders.some((o) => o.id === id)) {
        const line = { ...service.line, id: `${id}-l0` };
        data.orders.push({
          id, code: `R-${data.nextCode}`, externalRef: `${service.name} · ${dayText(service.next)}`, shopId: service.shopId, destination: { type: "almacen", name: "Lavandería central" }, contact: "Encargado de sala",
          reason: "Servicio periódico", lines: [line], units: Array.from({ length: line.qty }, (_, n) => ({ id: `${line.id}-u${n + 1}`, lineId: line.id, state: "tienda" as const })),
          checks: {}, accessories: { required: [], excluded: [] }, documents: [], origin: "periodica", createdAt: at, wait: { mode: "proxima" }, waived: [], attempts: [], cancellations: [],
          history: [{ at, text: `Generada por el servicio «${service.name}» para el ${dayText(service.next)}` }],
        });
        data.nextCode += 1;
      }
      service.next = addDays(service.next, service.everyDays);
    }
  }
}

/** Control de la demostración: llega el día de la siguiente entrega a esa tienda, quizá con otro equipo. */
export const simulateNextVisit = (source: PickupData, config: PickupConfig, input: { shopId: string; groupId: string; date: string }, at: string) =>
  edit(source, (data) => {
    if (input.date <= data.today) return false;
    const unit = config.shared.assignBy;
    const shop = shopById(data, input.shopId);
    const when = `${input.date}${at.slice(10)}`;
    let visit = data.visits.find((v) => v.shopId === shop.id && v.date === input.date && v.status === "prevista");
    if (visit) {
      place(visit, unit, input.groupId);
      const stop = data.deliveries.stops.find((s) => s.id === visit!.stopId);
      if (stop) place(stop, unit, input.groupId);
    } else {
      const ref = `F-${7000 + data.deliveries.stops.length}`;
      const result = addDeliveries(data.deliveries, config.shared, [{ client: shop.name, address: shop.address, invoiceRef: ref, date: input.date, groupId: input.groupId, lines: [{ name: "Pedido de reposición", qty: 2, price: 40 }] }], when, "Entrega simulada");
      data.deliveries = result.data;
      const stop = data.deliveries.stops.find((s) => s.docs.some((d) => d.invoiceRef === ref))!;
      visit = addVisit(data, config, { shopId: shop.id, date: input.date, groupId: input.groupId, stopId: stop.id }, when);
    }
    moveTo(data, config, input.date, when);
    data.log.unshift({ at: when, text: `Demostración: nueva visita a ${shop.name} con ${visitGroup(data, config, visit)?.name}.` });
  });
export const skipDays = (source: PickupData, config: PickupConfig, days: number, at: string) =>
  edit(source, (data) => {
    const date = addDays(data.today, days);
    moveTo(data, config, date, `${date}${at.slice(10)}`);
  });

export const visitOrders = (data: PickupData, visitId: string) => data.orders.filter((o) => o.task?.visitId === visitId || o.attempts.some((a) => a.visitId === visitId));
export const pendingUnits = (order: Order) => quantities(order).shop;

/* ---------- Asignaciones ---------- */

/** Cambia quién y con qué se trabaja. Las visitas siguen en su jornada. */
export function changeCrews(source: PickupData, change: (data: PickupData["deliveries"]) => PickupData["deliveries"]): PickupData {
  const deliveries = change(source.deliveries);
  return deliveries === source.deliveries ? source : { ...source, deliveries };
}
/** Queda algo por hacer. Una visita con todo registrado sigue «prevista» hasta que se cierra, pero ya no es trabajo pendiente. */
export const hasWork = (data: PickupData, visit: Visit) => workIndex(data)(visit);
/** Lo mismo para muchas visitas: recorre los datos una sola vez, no una por visita. */
export function workIndex(data: PickupData): (visit: Visit) => boolean {
  const stops = new Map(data.deliveries.stops.map((s) => [s.id, s]));
  const planned = new Set(data.orders.map((o) => o.task?.visitId));
  const tried = new Set(data.orders.flatMap((o) => o.attempts.map((a) => a.visitId)));
  return (visit) => {
    if (visit.status !== "prevista") return false;
    const stop = visit.stopId ? stops.get(visit.stopId) : undefined;
    if (stop?.docs.some((d) => !stop.resolutions[d.id]) || planned.has(visit.id)) return true;
    return !stop && !tried.has(visit.id);
  };
}
/** Pasa el trabajo pendiente de una jornada a otra: las entregas y también las visitas que solo recogen. */
export function moveVisits(source: PickupData, config: PickupConfig, from: string, to: string, at: string, date?: string, only?: string): PickupData {
  const unit = config.shared.assignBy;
  const busy = workIndex(source);
  return edit({ ...source, deliveries: moveWork(source.deliveries, config.shared, from, to, at, date, only ? (visitById(source, only)?.stopId ?? "-") : undefined) }, (data) => {
    const list = data.visits.filter((v) => (!only || v.id === only) && !v.org && v.assigned[unit] === from && busy(v) && (date ? v.date === date : v.date >= data.today));
    for (const visit of list) {
      place(visit, unit, to);
      const stop = data.deliveries.stops.find((s) => s.id === visit.stopId);
      if (stop) place(stop, unit, to);
      visit.history.push({ at, text: `Reasignada a ${visitGroup(data, config, visit)?.name}` });
    }
  });
}
/** Visitas por hacer de una jornada, o las que no tienen ninguna. */
export function openVisits(data: PickupData, config: PickupConfig, groupId?: string, date?: string, busy = workIndex(data)) {
  return data.visits.filter((v) => (date ? v.date === date : v.date >= data.today) && busy(v) && (groupId ? !v.org && v.assigned[config.shared.assignBy] === groupId : !visitGroup(data, config, v)));
}

/** Las visitas siguen a sus entregas cuando la oficina crea, mueve o reasigna una. */
export const withDeliveries = (source: PickupData, config: PickupConfig, deliveries: PickupData["deliveries"], at: string) =>
  edit({ ...source, deliveries }, (data) => {
    const byStop = new Map<string, Visit[]>();
    for (const v of data.visits) if (v.stopId) byStop.set(v.stopId, [...(byStop.get(v.stopId) ?? []), v]);
    const known = new Set(data.deliveries.stops.map((s) => s.id));
    // La entrega se ha unido a otra visita: la suya solo sigue si queda algo que recoger.
    for (const v of data.visits.filter((x) => x.stopId && !known.has(x.stopId))) {
      v.stopId = undefined;
      if (v.status !== "prevista" || visitOrders(data, v.id).length) continue;
      v.status = "cancelada";
      v.history.push({ at, text: "Sus entregas van ahora en otra visita" });
    }
    for (const stop of data.deliveries.stops) {
      const own = byStop.get(stop.id) ?? [];
      const visit = own.find((v) => v.status === "prevista");
      if (visit) {
        // Quien ya hizo la visita la conserva; el nuevo intento estrena la suya.
        if (visit.date !== stop.date && stop.reopenedAt && data.orders.some((o) => o.attempts.some((a) => a.visitId === visit.id))) {
          finishVisit(data, config, visit, at);
          addVisitFor(data, config, stop, at);
          continue;
        }
        visit.date = stop.date;
        followStop(visit, stop);
        continue;
      }
      const open = stop.date >= data.today && stop.docs.some((d) => !stop.resolutions[d.id]);
      const covered = own.some((v) => v.date === stop.date && !(stop.reopenedAt && v.leftAt && v.leftAt <= stop.reopenedAt));
      if (!own.length || (open && !covered)) addVisitFor(data, config, stop, at);
    }
    linkWaiting(data, at);
  });

/** Todo lo pendiente que ya tiene quien lo haga, de hoy en adelante. */
export function assignedVisits(data: PickupData, config: PickupConfig) {
  const busy = workIndex(data);
  return data.visits.filter((v) => v.date >= data.today && busy(v) && visitGroup(data, config, v));
}

/** Cambiar la configuración no reasigna nada: las visitas y sus entregas conservan persona, vehículo y ruta. */
export function reconfigure(source: PickupData, from: PickupConfig, to: PickupConfig): PickupData {
  if (from.shared.assign.join() === to.shared.assign.join()) return source;
  return edit(source, (data) => { keepAssignments(data.deliveries, from.shared, to.shared, [...data.deliveries.stops, ...data.visits]); });
}

/** Reorganiza solo las visitas elegidas, después de verlo y confirmarlo. */
export const reorganizeVisits = (source: PickupData, config: PickupConfig, moves: Reassign[], at: string) =>
  edit(source, (data) => {
    const unit = config.shared.assignBy;
    const busy = workIndex(data);
    const visits = new Map(data.visits.map((v) => [v.id, v]));
    const stops = new Map(data.deliveries.stops.map((s) => [s.id, s]));
    let changed = 0;
    for (const { id, groupId } of moves) {
      const visit = visits.get(id);
      const target = data.deliveries.groups[unit].find((g) => g.id === groupId);
      if (!visit || !target || !busy(visit) || !wouldMove(config.shared, visit, groupId)) continue;
      const text = `Reorganizada por la oficina: ${itemJornada(data.deliveries, config.shared, visit)?.name ?? "sin asignar"} → ${target.name}`;
      place(visit, unit, groupId);
      visit.history.push({ at, text });
      const stop = visit.stopId ? stops.get(visit.stopId) : undefined;
      if (stop) { place(stop, unit, groupId); stop.history.push({ at, text }); }
      changed += 1;
    }
    if (!changed) return false;
    data.log.unshift({ at, text: `Asignación. La oficina reorganiza ${count(changed, "visita")}.` });
  });

/** Prepara un día como otro anterior: equipos, visitas sin asignar y orden de las rutas, en un solo cambio. */
export function prepareVisits(source: PickupData, config: PickupConfig, plan: DayPlan, at: string): PickupData {
  const crewed = changeCrews(source, (d) => prepareCrews(d, config.shared, plan, at));
  const assigned = reorganizeVisits(crewed, config, plan.moves, at);
  return edit(assigned, (data) => {
    const stops = new Map(data.deliveries.stops.map((s) => [s.id, s]));
    const moved = reorderItems(data.visits, plan.routes, plan.from, at);
    for (const visit of moved) { const stop = visit.stopId && stops.get(visit.stopId); if (stop) stop.order = visit.order; }
    if (!moved.length && assigned === source) return false;
    data.log.unshift({ at, text: summaryText(plan) });
  });
}
