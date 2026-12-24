/**
 * Mercancía que salió a reparto y no se entregó: dónde está, quién responde de ella y qué se hace después.
 * Hay una sola ficha por documento. Moverla, recibirla o volver a entregarla cambia esa ficha, nunca crea otra.
 */
import { count, listed } from "../common/text";
import { jornadas, place, vehicleName } from "./assign";
import { groupOf, outcomes, type DeliveryConfig } from "./config";
import { isDisputed, openDiscrepancies } from "./discrepancies";
import { groupById, openVisit, shopOf, uid, workerName } from "./logic";
import type { Data, Held, Resolution, ReturnItem, Stop } from "./types";

const short = (date: string) => date.split("-").reverse().join("/");
/** Intentos ya cerrados de un documento. */
export const attemptNo = (stop: Stop, docId: string) => (stop.attempts ?? []).filter((r) => r.docId === docId).length;
export const unitsOf = (item: Held) => item.lines.reduce((n, l) => n + l.qty, 0);
export const heldText = (item: Held) => item.lines.map((l) => `${l.qty} × ${l.product}`).join(", ");

/** Vehículo con el que se hizo un registro. */
export const stampVehicle = (data: Data, r?: Pick<Resolution, "by" | "stamp">) => r?.stamp?.vehicleId ?? data.workers.find((w) => w.id === r?.by)?.vehicleId;
export const vehicleOfReturn = (data: Data, item: ReturnItem) => {
  if (item.vehicleId) return item.vehicleId;
  const stop = data.stops.find((s) => s.id === item.stopId);
  return stampVehicle(data, stop?.resolutions[item.docId]);
};
/** Quién lleva hoy un vehículo. Sin nadie, responde la oficina. */
export function driverOf(data: Data, config: DeliveryConfig, vehicleId?: string) {
  const crew = jornadas(data, config, data.today).find((g) => g.vehicleId === vehicleId && g.members.length) ?? undefined;
  const id = crew?.members[0] ?? data.workers.find((w) => w.vehicleId === vehicleId)?.id;
  return id ? workerName(data, id) : "Oficina";
}
export const placeText = (data: Data, item: Held) =>
  item.place === "almacen" ? "En el almacén" : `En ${vehicleName(data, item.vehicleId) ?? "el vehículo"}`;
const planText = { almacen: "vuelve al almacén", vehiculo: "se queda en el vehículo", reparto: "sale otra vez a reparto" };
export const planOf = (item: Held) => planText[item.plan];

/** Pone al día la ficha de cada documento de una visita según su último resultado. Se puede repetir sin efecto. */
export function syncHeld(data: Data, config: DeliveryConfig, stop: Stop, at: string) {
  for (const doc of stop.docs) {
    const r = stop.resolutions[doc.id];
    if (!r || !doc.lines.length || isDisputed(stop, doc.id)) continue;
    const item = data.held.find((h) => h.docId === doc.id);
    const attempt = attemptNo(stop, doc.id);
    if (groupOf(r.outcome) !== "fallida") {
      if (item?.status !== "abierta") continue;
      const delivered = r.outcome !== "rechazada";
      Object.assign(item, { status: delivered ? "entregada" : "cerrada", stopId: stop.id });
      item.history.push({ at, text: delivered ? `Entregada por ${workerName(data, r.by)}` : "El cliente la rechaza: sigue como mercancía rechazada" });
      continue;
    }
    if (item?.status === "abierta" && item.attempt === attempt) continue;
    const vehicleId = stampVehicle(data, r);
    const next = {
      stopId: stop.id, reason: outcomes[r.outcome] + (r.outcome === "otro" && r.reason ? `: ${r.reason}` : ""), place: "vehiculo" as const, vehicleId, keeper: workerName(data, r.by), plan: config.leftover, status: "abierta" as const, attempt, at: r.at, missing: undefined,
    };
    const entry = { at: r.at, text: `${next.reason}. Sigue en ${vehicleName(data, vehicleId) ?? "el vehículo"}, a cargo de ${next.keeper}: ${planText[config.leftover]}` };
    if (item) {
      Object.assign(item, next);
      item.history.push(entry);
    } else data.held.push({ id: `nd-${doc.id}`, docId: doc.id, invoiceRef: doc.invoiceRef, lines: doc.lines.map((l) => ({ lineId: l.id, product: l.name, qty: l.qty })), ...next, history: [entry] });
  }
}

const blockedDoc = (data: Data, stopId: string, docId: string) => { const stop = data.stops.find((s) => s.id === stopId); return !stop || isDisputed(stop, docId); };
/** Mercancía rechazada que está de camino y no figura ya como no entregada: así no aparece dos veces. */
export const comingReturns = (data: Data) => {
  const held = new Set(data.held.filter((h) => h.status === "abierta").map((h) => h.docId));
  return data.returns.filter((r) => r.status === "transito" && !r.past && !held.has(r.docId));
};
/** Lo no entregado que va en un vehículo. */
export const comingHeld = (data: Data) => data.held.filter((h) => h.status === "abierta" && h.place === "vehiculo");
/** Lo que hay que decidir: no se ha entregado y nadie ha dicho cuándo se vuelve. */
export const undecidedHeld = (data: Data) => data.held.filter((h) => h.status === "abierta" && h.plan !== "reparto" && !blockedDoc(data, h.stopId, h.docId));

export type GoodsMove = { ids: string[]; to: "almacen" | "vehiculo"; vehicleId?: string; by: string };
/** Vuelve, sigue a bordo o cambia de vehículo. No da nada por recibido: eso lo confirma el almacén. */
export function applyMove(data: Data, config: DeliveryConfig, move: GoodsMove, at: string) {
  let changed = 0;
  for (const id of new Set(move.ids)) {
    const held = data.held.find((h) => h.id === id && h.status === "abierta");
    const item = held ?? data.returns.find((r) => r.id === id && r.status === "transito" && !r.past);
    if (!item || blockedDoc(data, item.stopId, item.docId)) continue;
    if (move.vehicleId && !data.vehicles.some((v) => v.id === move.vehicleId)) continue;
    const from = held ? (held.place === "almacen" ? undefined : held.vehicleId) : vehicleOfReturn(data, item as ReturnItem);
    if (held?.place === "almacen" && (move.to === "almacen" || !move.vehicleId)) continue;
    const transfer = move.vehicleId !== undefined && move.vehicleId !== from;
    const stays = move.to === "vehiculo";
    if (!transfer && (held ? held.plan === move.to : Boolean((item as ReturnItem).stays) === stays)) continue;
    const keeper = transfer ? driverOf(data, config, move.vehicleId) : held?.keeper;
    const text = transfer
      ? `${move.by} la pasa de ${from ? vehicleName(data, from) : held?.place === "almacen" ? "almacén" : "su vehículo"} a ${vehicleName(data, move.vehicleId)}. Responde ${keeper}`
      : `${move.by} decide: ${planText[move.to]}`;
    if (held) Object.assign(held, { place: "vehiculo", vehicleId: transfer ? move.vehicleId : held.vehicleId, keeper, ...(held.plan !== "reparto" && { plan: move.to }) });
    else Object.assign(item, { vehicleId: transfer ? move.vehicleId : from, stays });
    (item.history ??= []).push({ at, text });
    data.stops.find((s) => s.id === item.stopId)?.history.push({ at, text: `${held ? held.invoiceRef : (item as ReturnItem).product}: ${text}` });
    changed += 1;
  }
  return changed;
}
export function moveGoods(source: Data, config: DeliveryConfig, move: GoodsMove, at: string): Data {
  const data = structuredClone(source);
  return applyMove(data, config, move, at) ? data : source;
}

/** Unidades que no han aparecido, por ficha y producto. En una devolución, la clave del producto es su propia línea. */
export type Missing = Record<string, Record<string, number>>;
/** El almacén confirma lo que ha llegado, de una en una o todo a la vez. Lo que falta queda como incidencia, no como recibido. */
export function receiveGoods(source: Data, input: { ids: string[]; by: string; missing?: Missing }, at: string): Data {
  const data = structuredClone(source);
  const joint = input.ids.length > 1 ? " en una confirmación conjunta" : "";
  let units = 0;
  let received = 0;
  const lost = (stopId: string, docId: string, ref: string, list: { product: string; qty: number }[]) => {
    const detail = `${ref}: falta${list.reduce((n, l) => n + l.qty, 0) === 1 ? "" : "n"} ${list.map((l) => `${l.qty} × ${l.product}`).join(", ")} al descargar.`;
    data.incidents.unshift({ id: uid("inc"), stopId, docId, title: "Falta mercancía al volver", detail, by: input.by, at, open: true });
  };
  for (const id of new Set(input.ids)) {
    const gap = input.missing?.[id] ?? {};
    const held = data.held.find((h) => h.id === id && h.status === "abierta" && h.place === "vehiculo");
    const item = held ?? data.returns.find((r) => r.id === id && r.status === "transito" && !r.past);
    // Mientras no se sepa qué ocurrió, no se da entrada a la mercancía.
    if (!item || blockedDoc(data, item.stopId, item.docId)) continue;
    const stop = data.stops.find((s) => s.id === item.stopId)!;
    received += 1;
    if (held) {
      const list = held.lines.map((l) => ({ ...l, qty: Math.min(l.qty, Math.max(0, gap[l.lineId] ?? 0)) })).filter((l) => l.qty);
      const back = unitsOf(held) - list.reduce((n, l) => n + l.qty, 0);
      units += back;
      Object.assign(held, { place: "almacen", keeper: input.by, missing: list.length ? list : undefined, ...(held.plan !== "reparto" && { plan: "almacen" }) });
      const text = `${input.by} recibe ${count(back, "unidad", "unidades")} de ${held.invoiceRef}${joint}`;
      held.history.push({ at, text });
      stop.history.push({ at, text });
      // La regla «Cliente ausente» puede haber creado también la devolución: es la misma mercancía.
      for (const r of data.returns.filter((x) => x.docId === held.docId && x.status === "transito" && !x.past)) Object.assign(r, { status: "recibido", receivedAt: at, receivedBy: input.by });
      if (list.length) lost(stop.id, held.docId, held.invoiceRef, list);
    } else {
      const r = item as ReturnItem;
      const missing = Math.min(r.qty, Math.max(0, gap[r.lineId] ?? 0));
      units += r.qty - missing;
      Object.assign(r, { status: "recibido", receivedAt: at, receivedBy: input.by, missing: missing || undefined });
      stop.history.push({ at, text: `Almacén recibe ${r.qty - missing} × ${r.product}${joint}` });
      if (missing) lost(stop.id, r.docId, stop.docs.find((d) => d.id === r.docId)?.invoiceRef ?? "", [{ product: r.product, qty: missing }]);
    }
  }
  if (!received) return source;
  if (received > 1) data.log.unshift({ id: uid("log"), at, text: `Almacén. ${input.by} confirma de una vez ${count(units, "unidad", "unidades")} que volvían del reparto.` });
  return data;
}

export type Redelivery = { ids: string[]; date: string; /** Sin indicarla, va con quien la llevaba. */ groupId?: string; by: string };
export function redeliveryProblem(data: Data, input: Pick<Redelivery, "ids" | "date">): string | undefined {
  if (!input.date) return "Elige una fecha.";
  if (input.date < data.today) return "La fecha ya ha pasado.";
  const items = data.held.filter((h) => input.ids.includes(h.id));
  if (items.some((h) => blockedDoc(data, h.stopId, h.docId))) return "Hay registros distintos de esta entrega. Decide antes cuál vale.";
  if (!items.some((h) => h.status === "abierta" && data.stops.find((s) => s.id === h.stopId)?.resolutions[h.docId])) return "Ya está programada o entregada.";
}

/** Guarda el resultado anterior con sus pruebas y deja el documento listo para otro intento. */
function archive(stop: Stop, docId: string) {
  (stop.attempts ??= []).push({ ...stop.resolutions[docId], attempt: attemptNo(stop, docId) });
  delete stop.resolutions[docId];
  for (const d of stop.discrepancies ?? []) if (d.docId === docId) d.past = true;
}
/** Lleva documentos a otra visita con todo lo suyo: intentos, discrepancias, envíos y mercancía. */
function carry(data: Data, from: Stop, to: Stop, docIds: string[]) {
  const mine = (x: { docId: string }) => docIds.includes(x.docId);
  const batches = new Set((from.attempts ?? []).filter(mine).map((r) => r.batch));
  const kept = new Set([...Object.values(from.resolutions), ...(from.attempts ?? []).filter((r) => !mine(r))].map((r) => r.batch));
  to.docs.push(...from.docs.filter((d) => docIds.includes(d.id)));
  to.attempts = [...(to.attempts ?? []), ...(from.attempts ?? []).filter(mine)];
  to.discrepancies = [...(to.discrepancies ?? []), ...(from.discrepancies ?? []).filter(mine)];
  from.docs = from.docs.filter((d) => !docIds.includes(d.id));
  from.attempts = from.attempts?.filter((r) => !mine(r));
  from.discrepancies = from.discrepancies?.filter((d) => !mine(d));
  const whole = !from.docs.length;
  for (const send of data.sends) if (send.stopId === from.id && (whole || (batches.has(send.batch) && !kept.has(send.batch)))) send.stopId = to.id;
  for (const item of [...data.returns, ...data.held]) if (item.stopId === from.id && (whole || mine(item))) item.stopId = to.id;
  if (!whole) return;
  for (const incident of data.incidents) if (incident.stopId === from.id) incident.stopId = to.id;
  to.history.unshift(...from.history);
  data.stops = data.stops.filter((s) => s.id !== from.id);
}

/** Vuelve a poner en reparto lo que no se entregó. Es la misma factura: no se crea otra ni se cuentan dos veces sus unidades. */
export function redeliver(source: Data, config: DeliveryConfig, input: Redelivery, at: string): Data {
  if (redeliveryProblem(source, input)) return source;
  const unit = config.assignBy;
  const target = input.groupId ? groupById(source, unit, input.groupId) : undefined;
  if (input.groupId && !target) return source;
  const data = structuredClone(source);
  const items = data.held.filter((h) => input.ids.includes(h.id) && h.status === "abierta" && !blockedDoc(data, h.stopId, h.docId) && data.stops.find((s) => s.id === h.stopId)!.resolutions[h.docId]);
  const byStop = new Map<string, Held[]>();
  for (const item of items) byStop.set(item.stopId, [...(byStop.get(item.stopId) ?? []), item]);
  for (const [stopId, list] of byStop) {
    const stop = data.stops.find((s) => s.id === stopId)!;
    const refs = list.map((h) => h.invoiceRef).join(", ");
    const docIds = list.map((h) => h.docId);
    for (const id of docIds) archive(stop, id);
    // Lo que se generó para devolverla deja de tener sentido: vuelve a salir.
    data.returns = data.returns.filter((r) => !(docIds.includes(r.docId) && r.status === "transito"));
    for (const r of data.returns) if (docIds.includes(r.docId)) r.past = true;
    const groupId = input.groupId ?? (stop.org ? undefined : stop.assigned[unit]);
    const open = openVisit(data, unit, stop.establishmentId, input.date, groupId, stop.id);
    let home = stop;
    if (open) {
      home = open;
      if (groupId && !open.org) open.assigned[unit] ??= groupId;
      carry(data, stop, open, docIds);
    } else if (stop.docs.length > docIds.length) {
      home = { ...structuredClone(stop), id: uid("s"), date: input.date, order: data.stops.length, docs: [], resolutions: {}, attempts: [], discrepancies: [], archivedAt: undefined, receivedAt: undefined, history: [] };
      data.stops.push(home);
      carry(data, stop, home, docIds);
      stop.history.push({ at, text: `${refs}: se entregará otra vez el ${short(input.date)}, en otra visita` });
    } else Object.assign(stop, { date: input.date, archivedAt: undefined, receivedAt: undefined });
    home.reopenedAt = at;
    if (target && home === open && home.assigned[unit] === undefined) place(home, unit, target.id);
    else if (target && home !== open) place(home, unit, target.id);
    const who = groupById(data, unit, home.assigned[unit])?.name;
    home.history.push({ at, text: `${input.by} programa otra entrega de ${refs} para el ${short(input.date)}${who ? ` con ${who}` : ""}. El intento anterior se conserva` });
    for (const item of list) Object.assign(item, { plan: "reparto" }), item.history.push({ at, text: `${input.by}: sale otra vez el ${short(input.date)}${who ? ` con ${who}` : ""}` });
  }
  data.log.unshift({ id: uid("log"), at, text: `Mercancía no entregada. ${input.by} programa ${count(items.length, "factura")} para el ${short(input.date)}.` });
  return data;
}

/** El vehículo de quien la va a entregar no es el que la lleva, o está en el almacén: hay que cargarla. */
export function loadNotice(data: Data, config: DeliveryConfig, stop: Stop): string | undefined {
  const items = data.held.filter((h) => h.stopId === stop.id && h.status === "abierta" && h.plan === "reparto" && !stop.resolutions[h.docId]);
  if (!items.length) return;
  const vehicleId = jornadas(data, config, stop.date).find((g) => g.id === stop.assigned[config.assignBy])?.vehicleId;
  const away = items.filter((h) => h.place === "almacen" || (vehicleId && h.vehicleId && h.vehicleId !== vehicleId));
  if (!away.length) return;
  return `Antes de salir, carga ${listed(away.map((h) => h.invoiceRef))}: ${away[0].place === "almacen" ? "está en el almacén" : `la lleva ${vehicleName(data, away[0].vehicleId)}`}.`;
}

/** No se va a entregar más: se queda en el almacén. Exige motivo. */
export function closeHeld(source: Data, input: { id: string; by: string; reason: string }, at: string): Data {
  const known = source.held.find((h) => h.id === input.id);
  if (!known || known.status !== "abierta" || known.place !== "almacen" || known.plan === "reparto" || !input.reason.trim()) return source;
  const data = structuredClone(source);
  const item = data.held.find((h) => h.id === input.id)!;
  item.status = "cerrada";
  const text = `${input.by}: no se vuelve a entregar. ${input.reason.trim()}`;
  item.history.push({ at, text });
  data.stops.find((s) => s.id === item.stopId)?.history.push({ at, text: `${item.invoiceRef}. ${text}` });
  return data;
}
export const hasOpenDispute = (stop: Stop) => openDiscrepancies(stop).length > 0;
export const heldShop = (data: Data, item: Held) => shopOf(data, data.stops.find((s) => s.id === item.stopId)!);
