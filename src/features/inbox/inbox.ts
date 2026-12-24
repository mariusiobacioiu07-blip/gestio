/**
 * «Necesita tu decisión»: todo lo que está parado hasta que decide una persona, en una sola lista.
 * No guarda nada: lee lo que ya existe en Entregas y Recogidas. Resolverlo aquí o en su apartado es lo mismo.
 */
import { count, listed } from "../common/text";
import { undecidedHeld, heldText, placeText } from "../deliveries/custody";
import { openDiscrepancies } from "../deliveries/discrepancies";
import { destinationName } from "../deliveries/logic";
import type { Send, Stop } from "../deliveries/types";
import type { PickupConfig } from "../pickups/config";
import { amount, canPlan, dayText, openDispute, openExceptions, openRequests, pendingCancellation, proofNames, quantities, visitGroup, warnings } from "../pickups/logic";
import { workIndex } from "../pickups/planning";
import type { Order, PickupData, Postponed } from "../pickups/types";

export type Kind =
  | "permiso" | "sin_asignar" | "atrasada" | "discrepancia" | "disputa" | "diferencia" | "anulacion" | "no_entregado"
  | "recogida" | "envio_error" | "envio_destinatario" | "envio_revision" | "devolver" | "prueba" | "incidencia" | "aviso" | "cierre";
/** Lo que se puede resolver a la vez, siempre con la misma decisión para todos. */
export type Joint = "asignar" | "reprogramar" | "volver" | "programar" | "reintentar" | "destinatario" | "aprobar" | "revisadas" | "incidencias" | "vistos";
export type Priority = 1 | 2 | 3;
export const priorities: Record<Priority, string> = { 1: "Urgente", 2: "Hoy", 3: "Puede esperar" };

export const kinds: Record<Kind, { label: string; joint?: Joint; /** Informa, pero no detiene nada: no suma en el contador. */ notice?: boolean; /** Qué ocurre si nadie decide. */ effect: string }> = {
  permiso: { label: "Permiso pedido desde la calle", effect: "Quien lo pide no puede llevárselo hasta que respondas." },
  sin_asignar: { label: "Visita sin asignar", joint: "asignar", effect: "Nadie la tiene en su móvil." },
  atrasada: { label: "Entrega de un día anterior", joint: "reprogramar", effect: "No está en ninguna jornada: nadie la hará." },
  discrepancia: { label: "Registros distintos de una entrega", effect: "No se envía nada ni se cuentan sus unidades." },
  disputa: { label: "Registros distintos de una recogida", effect: "Sus unidades quedan en espera." },
  diferencia: { label: "Diferencia al recibir", effect: "La orden no se puede cerrar." },
  anulacion: { label: "Piden anular una recogida", effect: "No se programan más visitas." },
  no_entregado: { label: "Mercancía no entregada", joint: "volver", effect: "Se queda donde está, sin fecha para volver a entregarla." },
  recogida: { label: "Recogida sin visita", joint: "programar", effect: "Nadie irá a buscarla." },
  envio_error: { label: "Envío con error", joint: "reintentar", effect: "No le ha llegado a nadie." },
  envio_destinatario: { label: "Envío sin destinatario", joint: "destinatario", effect: "No se envía." },
  envio_revision: { label: "Envío por aprobar", joint: "aprobar", effect: "Espera tu visto bueno." },
  devolver: { label: "Por devolver a la tienda", effect: "Sigue en el almacén aunque la recogida no valga." },
  prueba: { label: "Falta una prueba", joint: "revisadas", notice: true, effect: "La recogida cuenta igual, con la excepción escrita." },
  incidencia: { label: "Incidencia abierta", joint: "incidencias", notice: true, effect: "Sigue abierta." },
  aviso: { label: "Conviene revisarlo", notice: true, effect: "La orden sigue su curso." },
  cierre: { label: "Jornada cerrada con pendientes", joint: "vistos", notice: true, effect: "Lo pendiente sigue en su jornada." },
};
/** Solo se juntan si la decisión vale igual para todos. Lo demás se mira uno a uno. */
export const jointOf = (kind: Kind): Joint | undefined => kinds[kind].joint;

export type Decision = {
  id: string;
  kind: Kind;
  priority: Priority;
  title: string;
  detail: string;
  /** Quién lo tiene ahora: jornada, almacén u oficina. */
  who: string;
  /** Desde cuándo espera. */
  since?: string;
  date?: string;
  /** A qué registros se aplica la decisión. */
  ids: string[];
  stopId?: string;
  orderId?: string;
};

const office = "Oficina";
/** Termina la frase una sola vez, la escriba quien la escriba. */
const end = (text: string) => `${text.trim().replace(/[.\s]+$/, "")}.`;
export function decisions(data: PickupData, config: PickupConfig): Decision[] {
  const { deliveries, today } = data;
  const shops = new Map(deliveries.establishments.map((e) => [e.id, e.name]));
  const people = new Map(deliveries.workers.map((w) => [w.id, w.name]));
  const stops = new Map(deliveries.stops.map((s) => [s.id, s]));
  const orders = new Map(data.orders.map((o) => [o.id, o]));
  const visits = new Map(data.visits.map((v) => [v.id, v]));
  const busy = workIndex(data);
  const list: Decision[] = [];
  const add = (kind: Kind, id: string, priority: Priority, title: string, detail: string, rest: Partial<Decision> = {}) => list.push({ id: `${kind}-${id}`, kind, priority, title, detail, who: office, ids: [id], ...rest });
  const crew = new Map<string, string>();
  const teamOf = (item: Parameters<typeof visitGroup>[2]) => visitGroup(data, config, item)?.name;
  const stopTeam = (stop?: Stop) => {
    if (!stop) return office;
    if (!crew.has(stop.id)) crew.set(stop.id, teamOf(stop as never) ?? "Sin asignar");
    return crew.get(stop.id)!;
  };
  const shopOfStop = (stop?: Stop) => shops.get(stop?.establishmentId ?? "") ?? "—";
  const orderText = (o: Order) => o.lines.map((l) => `${amount(l.qty, l.measure)} de ${l.product}`).join(", ");
  const refs = (s: Stop) => s.docs.filter((d) => !s.resolutions[d.id]).map((d) => d.invoiceRef);

  for (const r of openRequests(data)) {
    const waiting = r.status === "pendiente";
    add("permiso", r.id, waiting ? 1 : 3, `${amount(r.qty, r.measure)} de ${r.product} · ${shops.get(r.shopId)}`, `${people.get(r.by) ?? r.by} espera respuesta. ${end(waiting ? r.reason : "Le has pedido más información")}`, { who: teamOf(visits.get(r.visitId)) ?? office, since: r.at });
  }
  for (const v of data.visits) {
    if (v.date < today || !busy(v) || visitGroup(data, config, v)) continue;
    const stop = stops.get(v.stopId ?? "");
    add("sin_asignar", v.id, v.date === today ? 1 : 2, shops.get(v.shopId) ?? "—", `${stop && refs(stop).length ? `Entregar ${listed(refs(stop))}. ` : ""}Para el ${dayText(v.date)}.`, { who: "Sin asignar", date: v.date, stopId: stop?.id });
  }
  for (const s of deliveries.stops) {
    if (s.date < today && s.docs.length && refs(s).length) add("atrasada", s.id, 1, shopOfStop(s), `Era del ${dayText(s.date)}: ${listed(refs(s))}.`, { who: stopTeam(s), date: s.date, stopId: s.id });
    for (const d of openDiscrepancies(s)) add("discrepancia", d.id, 2, `${s.docs.find((x) => x.id === d.docId)?.invoiceRef} · ${shopOfStop(s)}`, "Dos personas han registrado cosas distintas.", { who: stopTeam(s), since: d.openedAt, stopId: s.id });
  }
  for (const h of undecidedHeld(deliveries)) {
    const stop = stops.get(h.stopId);
    add("no_entregado", h.id, 2, `${h.invoiceRef} · ${shopOfStop(stop)}`, `${heldText(h)}. ${end(h.reason)} Está: ${end(placeText(deliveries, h))}`, { who: h.keeper, since: h.at, stopId: h.stopId });
  }
  for (const o of data.orders) {
    if (o.closedAt) continue;
    const shop = shops.get(o.shopId);
    const cancel = pendingCancellation(o);
    const dispute = openDispute(o);
    if (dispute) add("disputa", o.id, 2, `${o.code} · ${shop}`, `${orderText(o)}. Dos personas han registrado cosas distintas.`, { since: dispute.dispute!.openedAt, orderId: o.id });
    if (cancel) add("anulacion", o.id, 2, `${o.code} · ${shop}`, `La pide ${cancel.requester}: ${end(cancel.reason)}`, { since: cancel.at, orderId: o.id });
    if (quantities(o).returning) add("devolver", o.id, 3, `${o.code} · ${shop}`, orderText(o), { who: "Almacén", orderId: o.id });
    const { wait } = o;
    if (!o.task && canPlan(o) && !dispute && (wait.mode === "oficina" || wait.mode === "fecha" || (wait.mode === "confirmacion" && wait.review <= today)))
      add("recogida", o.id, 2, `${o.code} · ${shop}`, `${orderText(o)}. ${wait.mode === "fecha" ? `Pedida para el ${dayText(wait.date)}: falta una visita ese día` : wait.mode === "confirmacion" ? "Hoy toca preguntar si la tienda ha confirmado" : o.attempts.length ? `${count(o.attempts.length, "intento")} sin poder recogerla` : "Todavía sin visita"}.`, { since: o.attempts.at(-1)?.at ?? o.createdAt, orderId: o.id, ...(wait.mode === "fecha" && { date: wait.date }) });
    const notes = warnings(data, config, o).filter((w) => w.kind !== "revision");
    if (notes.length) add("aviso", o.id, 3, `${o.code} · ${shop}`, notes.map((w) => w.text).join(" "), { orderId: o.id });
  }
  for (const d of data.differences) if (d.status === "abierta") add("diferencia", d.id, 2, `${orders.get(d.orderId)?.code} · ${d.product}`, end(d.detail), { who: "Almacén", since: d.at, orderId: d.orderId });

  // Un registro puede tener varios envíos: se decide una vez por registro.
  const groups = new Map<string, Send[]>();
  for (const send of [...data.sends, ...data.receipts, ...deliveries.sends]) {
    const kind = send.status === "error" ? "envio_error" : send.status === "sin_destinatario" ? "envio_destinatario" : send.status === "revision" ? "envio_revision" : undefined;
    if (!kind) continue;
    const key = `${kind}|${send.stopId ?? ""}|${send.batch}`;
    const own = groups.get(key);
    if (own) own.push(send);
    else groups.set(key, [send]);
  }
  for (const [key, sends] of groups) {
    const kind = key.split("|")[0] as Kind;
    const [first] = sends;
    const why = kind === "envio_revision" ? first.history.at(-1)?.text : undefined;
    add(kind, first.id, kind === "envio_revision" ? 3 : 2, first.subject, `${listed([...new Set(sends.map((s) => (kind === "envio_destinatario" ? destinationName(s.destination) : `${destinationName(s.destination)}: ${s.recipient}`)))])}.${why ? ` ${end(why)}` : ""}`, { ids: sends.map((s) => s.id), since: first.at, stopId: stops.has(first.stopId ?? "") ? first.stopId : undefined });
  }
  for (const { order, attempt } of openExceptions(data)) add("prueba", attempt.id, 3, `${order.code} · ${shops.get(order.shopId)}`, `Falta ${proofNames(attempt.evidence.exception!.missing)}. ${end(attempt.evidence.exception!.reason)}`, { since: attempt.at, orderId: order.id });
  for (const i of deliveries.incidents) if (i.open) add("incidencia", i.id, 3, `${i.title} · ${shopOfStop(stops.get(i.stopId))}`, i.detail, { who: stopTeam(stops.get(i.stopId)), since: i.at, stopId: i.stopId });
  for (const i of data.incidents) if (i.open) add("incidencia", i.id, 3, `${i.title} · ${orders.get(i.orderId)?.code}`, i.detail, { since: i.at, orderId: i.orderId });
  for (const c of deliveries.closings) if (c.left.length && !c.seen) add("cierre", c.id, 3, `${deliveries.groups[c.unit].find((g) => g.id === c.groupId)?.name ?? "Jornada"} · ${dayText(c.date)}`, `${people.get(c.by) ?? c.by} terminó con ${count(c.left.length, "cosa", "cosas")} sin registrar: ${listed(c.left.slice(0, 5))}${c.left.length > 5 ? "…" : ""}.`, { who: deliveries.groups[c.unit].find((g) => g.id === c.groupId)?.name ?? office, since: c.at });

  // Lo más urgente primero y, a igualdad, lo que lleva más tiempo esperando.
  return list.sort((a, b) => a.priority - b.priority || (a.since ?? a.date ?? "").localeCompare(b.since ?? b.date ?? ""));
}
export const isNotice = (d: Decision) => Boolean(kinds[d.kind].notice);
/** Solo lo que puede esperar. Lo urgente, lo de hoy y lo que alguien aguarda en la calle no se pospone. */
export const canPostpone = (d: Decision) => d.priority === 3 && d.kind !== "permiso";
export const markOf = (d: Decision) => `${d.priority}|${d.title}|${d.detail}`;
/** Aparta lo pospuesto. Vuelve solo al llegar su día o si lo que decía ha cambiado. */
export function splitPostponed(data: PickupData, list: Decision[]): { now: Decision[]; later: (Decision & { postponed: Postponed })[] } {
  const saved = new Map((data.postponed ?? []).filter((p) => p.until > data.today).map((p) => [p.id, p]));
  const now: Decision[] = [];
  const later: (Decision & { postponed: Postponed })[] = [];
  for (const d of list) {
    const postponed = saved.get(d.id);
    if (postponed && canPostpone(d) && postponed.mark === markOf(d)) later.push({ ...d, postponed });
    else now.push(d);
  }
  return { now, later };
}
export const pendingDecisions = (list: Decision[]) => list.filter((d) => !isNotice(d)).length;

export type Filters = { text: string; kind: "" | Kind; priority: "" | `${Priority}`; who: string };
export const noFilters: Filters = { text: "", kind: "", priority: "", who: "" };
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function filterDecisions(list: Decision[], f: Filters) {
  const words = plain(f.text).split(/\s+/).filter(Boolean);
  return list.filter((d) => (!f.kind || d.kind === f.kind) && (!f.priority || String(d.priority) === f.priority) && (!f.who || d.who === f.who) && (!words.length || words.every((w) => plain(`${d.title} ${d.detail} ${kinds[d.kind].label}`).includes(w))));
}
