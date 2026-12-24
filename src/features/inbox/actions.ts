/** Decisiones que valen a la vez para varios asuntos del mismo tipo. Cada una deja constancia en cada registro. */
import { count } from "../common/text";
import { place } from "../deliveries/assign";
import { redeliver, type Redelivery } from "../deliveries/custody";
import { closeIncidents as closeDeliveryIncidents } from "../deliveries/service";
import { usualGroups } from "../deliveries/suggest";
import type { PickupConfig } from "../pickups/config";
import { dayText, edit } from "../pickups/logic";
import { addVisit, linkWaiting, planProblem, withDeliveries, type PlanChoice } from "../pickups/planning";
import { closeIncidents as closePickupIncidents } from "../pickups/service";
import type { PickupData } from "../pickups/types";
import { canPostpone, markOf, type Decision } from "./inbox";

/** Aprueba o reintenta envíos. Solo cambia los que siguen en ese estado: repetirlo no los envía dos veces. */
export const releaseSends = (source: PickupData, ids: string[], from: "revision" | "error", at: string) =>
  edit(source, (data) => {
    const wanted = new Set(ids);
    const sends = [...data.sends, ...data.receipts, ...data.deliveries.sends].filter((s) => wanted.has(s.id) && s.status === from);
    if (!sends.length) return false;
    for (const send of sends) {
      send.status = "en_cola";
      send.history.push({ at, text: from === "revision" ? "Aprobado en el panel; en cola de envío" : "Reintento solicitado" });
    }
    if (from !== "revision") return;
    const approved = new Set(sends.map((s) => s.stopId));
    for (const stop of data.deliveries.stops) if (approved.has(stop.id)) stop.history.push({ at, text: "Documentación aprobada" });
  });

export const validRecipient = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());
/** Pone destinatario a lo que no lo tenía y lo envía. No cambia la configuración: vale solo para esto. */
export const setRecipient = (source: PickupData, ids: string[], recipient: string, at: string) =>
  edit(source, (data) => {
    const wanted = new Set(ids);
    const sends = [...data.sends, ...data.receipts, ...data.deliveries.sends].filter((s) => wanted.has(s.id) && s.status === "sin_destinatario");
    if (!sends.length || !validRecipient(recipient)) return false;
    for (const send of sends) {
      Object.assign(send, { status: "en_cola", recipient: recipient.trim() });
      send.history.push({ at, text: `Destinatario indicado en la oficina: ${recipient.trim()}` });
    }
  });

/** Da otra fecha a entregas que no se hicieron en su día. Son las mismas: no se crean otras. */
export const rescheduleStops = (source: PickupData, config: PickupConfig, input: { ids: string[]; date: string; groupId?: string; by: string }, at: string) => {
  const wanted = new Set(input.ids);
  if (input.date < source.today) return source;
  const deliveries = structuredClone(source.deliveries);
  const list = deliveries.stops.filter((s) => wanted.has(s.id) && s.docs.some((d) => !s.resolutions[d.id]) && s.date !== input.date);
  if (!list.length) return source;
  for (const stop of list) {
    stop.history.push({ at, text: `${input.by} la pasa del ${dayText(stop.date)} al ${dayText(input.date)}` });
    stop.date = input.date;
    if (input.groupId) place(stop, config.shared.assignBy, input.groupId);
  }
  deliveries.log.unshift({ id: `fecha-${at}-${deliveries.log.length}`, at, text: `${count(list.length, "entrega pasada", "entregas pasadas")} al ${dayText(input.date)}.` });
  return withDeliveries(source, config, deliveries, at);
};

export type PlanInput = { ids: string[]; choice: PlanChoice; /** Si ese día no hay visita a la tienda, se crea. */ create?: boolean; groupId?: string; /** Las visitas nuevas van a quien suele ir a esa tienda. Sin eso, programar solo cambiaría de sitio el trabajo de la oficina. */ usual?: boolean };
/** Cuáles no se pueden programar así y por qué. */
export function planBlocks(data: PickupData, input: PlanInput) {
  const wanted = new Set(input.ids);
  return data.orders.filter((o) => wanted.has(o.id)).flatMap((o) => { const text = planProblem(data, o, input.choice); return text ? [{ code: o.code, text }] : []; });
}
export const planOrders = (source: PickupData, config: PickupConfig, input: PlanInput, at: string) =>
  edit(source, (data) => {
    const wanted = new Set(input.ids);
    const list = data.orders.filter((o) => wanted.has(o.id) && !planProblem(data, o, input.choice));
    if (!list.length) return false;
    const suggest = input.usual ? usualGroups(data.deliveries, config.shared, source.visits) : undefined;
    // Si ese día ya va alguien a la tienda, la lleva esa misma visita.
    const going = (shopId: string, date: string) => data.visits.some((v) => v.shopId === shopId && v.date === date && v.status === "prevista" && (v.org || v.assigned[config.shared.assignBy]));
    for (const order of list) {
      order.task = undefined;
      order.wait = structuredClone(input.choice);
      order.history.push({ at, text: input.choice.mode === "fecha" ? `La oficina elige el ${dayText(input.choice.date)}` : input.choice.mode === "confirmacion" ? `A la espera de que la tienda confirme. Revisar el ${dayText(input.choice.review)}` : input.choice.mode === "proxima" ? "La oficina elige: próxima visita a esta tienda" : "La oficina la deja sin fecha" });
      if (input.choice.mode === "fecha" && input.create) addVisit(data, config, { shopId: order.shopId, date: input.choice.date, groupId: suggest ? (going(order.shopId, input.choice.date) ? undefined : suggest(order.shopId)?.groupId) : input.groupId }, at);
    }
    linkWaiting(data, at);
  });

export const redeliverMany = (source: PickupData, config: PickupConfig, input: Redelivery, at: string) => {
  const deliveries = redeliver(source.deliveries, config.shared, input, at);
  return deliveries === source.deliveries ? source : withDeliveries(source, config, deliveries, at);
};

export const reviewProofs = (source: PickupData, attemptIds: string[], by: string, at: string) =>
  edit(source, (data) => {
    const wanted = new Set(attemptIds);
    let changed = 0;
    for (const order of data.orders)
      for (const attempt of order.attempts) {
        if (!wanted.has(attempt.id) || !attempt.evidence.exception || attempt.exceptionReviewed) continue;
        attempt.exceptionReviewed = { by, at };
        order.history.push({ at, text: `${by} revisa la prueba que faltaba` });
        changed += 1;
      }
    return changed > 0;
  });

/** La misma explicación para incidencias de Entregas y de Recogidas. */
export function closeAll(source: PickupData, input: { ids: string[]; by: string; solution: string }, at: string): PickupData {
  const deliveries = closeDeliveryIncidents(source.deliveries, input, at);
  return closePickupIncidents(deliveries === source.deliveries ? source : { ...source, deliveries }, input, at);
}

export const seeClosings = (source: PickupData, ids: string[], by: string, at: string) =>
  edit(source, (data) => {
    const list = data.deliveries.closings.filter((c) => ids.includes(c.id) && !c.seen);
    for (const closing of list) closing.seen = { by, at };
    return list.length > 0;
  });

/** Deja avisos para otro día. Queda escrito quién lo hizo; el asunto sigue abierto y no cambia. */
export const postpone = (source: PickupData, items: Decision[], until: string, by: string, at: string) =>
  edit(source, (data) => {
    const list = items.filter(canPostpone);
    if (!list.length || until <= data.today) return false;
    const ids = new Set(list.map((d) => d.id));
    data.postponed = [...(data.postponed ?? []).filter((p) => !ids.has(p.id)), ...list.map((d) => ({ id: d.id, title: d.title, until, by, at, mark: markOf(d) }))];
    data.log.unshift({ at, text: `${by} deja para el ${dayText(until)} ${count(list.length, "aviso")}: ${list.slice(0, 5).map((d) => d.title).join(", ")}${list.length > 5 ? "…" : ""}.` });
  });
export const recall = (source: PickupData, ids: string[], by: string, at: string) =>
  edit(source, (data) => {
    const back = (data.postponed ?? []).filter((p) => ids.includes(p.id));
    if (!back.length) return false;
    data.postponed = data.postponed!.filter((p) => !ids.includes(p.id));
    data.log.unshift({ at, text: `${by} recupera ${count(back.length, "aviso pospuesto", "avisos pospuestos")}: ${back.map((p) => p.title).slice(0, 5).join(", ")}.` });
  });
