/**
 * Resumen del final de la jornada. No se guarda ni se rellena: se calcula con lo que hay registrado, así que nunca dice
 * más de lo que se hizo. Lo que llega tarde lo actualiza solo.
 */
import { count } from "../common/text";
import { worksOn } from "../deliveries/assign";
import { groupOf, rejectReasons, type DeliveryConfig } from "../deliveries/config";
import { heldText, placeText } from "../deliveries/custody";
import { isDisputed } from "../deliveries/discrepancies";
import type { Data, Resolution, Stop } from "../deliveries/types";
import { compose } from "../goods/paper";
import type { Page } from "../goods/types";
import type { PickupConfig } from "./config";
import { picksGoods } from "./files";
import { amount, dayText, proofNames, time, visitGroup, worksOnVisit } from "./logic";
import type { Attempt, Order, PickupData, Visit } from "./types";

export type DayScope = { date: string; /** Solo una jornada. */ groupId?: string; /** Solo una persona. */ member?: string };
export type DaySummary = {
  date: string;
  deliveries: { completas: number; parciales: number; rechazadas: number; fallidas: number; disputadas: number; units: number };
  pickups: { completas: number; parciales: number; fallidas: number; disputadas: number; units: string[] };
  /** Mercancía que el cliente no ha aceptado. */
  rejected: string[];
  /** Mercancía que todavía no está donde tiene que estar. */
  goods: string[];
  /** Lo que nadie ha registrado. */
  pending: string[];
  incidents: string[];
  proofs: { receipts: number; signatures: number; /** De ellas, las que cubren varios documentos. */ joint: number; photos: number; missing: string[] };
  closings: { name: string; by: string; at: string }[];
};

export function daySummary(data: Data, config: DeliveryConfig, scope: DayScope, pickups?: { data: PickupData; config: PickupConfig }): DaySummary {
  const { date, groupId, member } = scope;
  const unit = config.assignBy;
  const shops = new Map(data.establishments.map((e) => [e.id, e.name]));
  const people = new Map(data.workers.map((w) => [w.id, w.name]));
  const on = (at: string) => at.slice(0, 10) === date;
  const stopIn = (s: Stop) => (!groupId || (!s.org && s.assigned[unit] === groupId)) && (!member || worksOn(data, config, s, member));
  const visitIn = (v: Visit) => (!groupId || visitGroup(pickups!.data, pickups!.config, v)?.id === groupId) && (!member || worksOnVisit(pickups!.data, pickups!.config, v, member));

  const s: DaySummary = {
    date, deliveries: { completas: 0, parciales: 0, rechazadas: 0, fallidas: 0, disputadas: 0, units: 0 }, pickups: { completas: 0, parciales: 0, fallidas: 0, disputadas: 0, units: [] },
    rejected: [], goods: [], pending: [], incidents: [], proofs: { receipts: 0, signatures: 0, joint: 0, photos: 0, missing: [] }, closings: [],
  };
  // Una firma o una foto que acompaña a varios documentos se hizo una sola vez.
  const seen = new Set<string>();
  const sign = (key: string, value: string | undefined, covers?: string[]) => {
    if (!value || seen.has(key)) return;
    seen.add(key);
    s.proofs.signatures += 1;
    if ((covers?.length ?? 0) > 1) s.proofs.joint += 1;
  };

  const stops = data.stops.filter(stopIn);
  const mine = new Set(stops.map((x) => x.id));
  for (const stop of stops) {
    const shop = shops.get(stop.establishmentId) ?? "—";
    for (const doc of stop.docs) {
      const now = stop.resolutions[doc.id];
      const r: Resolution | undefined = now ? (on(now.at) ? now : undefined) : stop.attempts?.filter((a) => a.docId === doc.id && on(a.at)).at(-1);
      if (!now && stop.date === date) s.pending.push(`Entregar ${doc.invoiceRef} · ${shop}`);
      if (!r) continue;
      s.proofs.receipts += 1;
      const batch = `${r.batch}|${r.evidence.covers?.join() ?? ""}`;
      sign(batch, r.evidence.signature, r.evidence.covers);
      if (!seen.has(`foto|${r.batch}`)) { seen.add(`foto|${r.batch}`); s.proofs.photos += r.evidence.photos.length; }
      s.proofs.photos += r.lines.filter((l) => l.photo).length;
      if (isDisputed(stop, doc.id)) { s.deliveries.disputadas += 1; continue; }
      if (r.outcome === "completa") s.deliveries.completas += 1;
      else if (r.outcome === "parcial") s.deliveries.parciales += 1;
      else if (r.outcome === "rechazada") s.deliveries.rechazadas += 1;
      else if (groupOf(r.outcome) === "fallida") s.deliveries.fallidas += 1;
      for (const l of r.lines) {
        s.deliveries.units += l.delivered;
        if (l.rejected) s.rejected.push(`${l.rejected} × ${doc.lines.find((x) => x.id === l.lineId)?.name} · ${doc.invoiceRef}, ${shop}${l.reason ? `: ${rejectReasons[l.reason].toLowerCase()}` : ""}`);
      }
    }
  }
  for (const h of data.held) if (h.status === "abierta" && mine.has(h.stopId) && h.at.slice(0, 10) <= date) s.goods.push(`${heldText(h)} · ${h.invoiceRef}, sin entregar. ${placeText(data, h)}`);
  for (const r of data.returns) if (r.status === "transito" && mine.has(r.stopId) && !isDisputed(data.stops.find((x) => x.id === r.stopId)!, r.docId)) s.goods.push(`${r.qty} × ${r.product}, rechazado. Falta recibirlo en el almacén`);
  for (const i of data.incidents) if (on(i.at) && mine.has(i.stopId)) s.incidents.push(`${i.title} · ${shops.get(data.stops.find((x) => x.id === i.stopId)!.establishmentId)}${i.open ? "" : " (resuelta)"}`);

  if (pickups) collect(pickups.data, s, visitIn, on, sign, shops);

  for (const c of data.closings) if (c.date === date && (!groupId || c.groupId === groupId) && (!member || c.by === member)) s.closings.push({ name: data.groups[c.unit].find((g) => g.id === c.groupId)?.name ?? "Jornada", by: people.get(c.by) ?? c.by, at: c.at });
  return s;
}

function collect(data: PickupData, s: DaySummary, visitIn: (v: Visit) => boolean, on: (at: string) => boolean, sign: (key: string, value: string | undefined, covers?: string[]) => void, shops: Map<string, string>) {
  const visits = new Map(data.visits.filter(visitIn).map((v) => [v.id, v]));
  const units = new Map<string, number>();
  const orders = new Set<string>();
  const sum = (order: Order, attempt: Attempt) => { for (const l of attempt.lines) { const { measure } = order.lines.find((x) => x.id === l.lineId)!; units.set(measure, (units.get(measure) ?? 0) + l.qty); } };
  for (const order of data.orders) {
    const shop = shops.get(order.shopId);
    const visit = visits.get(order.task?.visitId ?? "");
    if (visit?.date === s.date) s.pending.push(`Recoger ${order.code} · ${shop}`);
    const attempts = order.attempts.filter((a) => on(a.at) && visits.has(a.visitId));
    for (const a of attempts) {
      orders.add(order.id);
      const { evidence } = a;
      s.proofs.receipts += 1;
      const key = evidence.covers ? `${a.visitId}|${a.by}|${a.at}|${evidence.covers.join()}` : a.id;
      sign(`${key}|reparto`, evidence.driverSignature, evidence.covers);
      sign(`${key}|tienda`, evidence.shopSignature, evidence.covers);
      s.proofs.photos += evidence.photos.length;
      if (evidence.exception && !a.exceptionReviewed) s.proofs.missing.push(`${order.code}: ${proofNames(evidence.exception.missing)}. ${evidence.exception.reason}`);
      if (a.dispute?.status === "abierta") { s.pickups.disputadas += 1; continue; }
      if (a.outcome === "completa") s.pickups.completas += 1;
      else if (a.outcome === "parcial") s.pickups.parciales += 1;
      else s.pickups.fallidas += 1;
      if (picksGoods(a)) sum(order, a);
      for (const line of order.lines) {
        const way = order.units.filter((u) => u.lineId === line.id && u.attemptId === a.id && u.state === "transito").length;
        if (way) s.goods.push(`${amount(way, line.measure)} · ${line.product} (${order.code}), recogido. Falta recibirlo en destino`);
      }
    }
    if (attempts.length)
      for (const line of order.lines) {
        const left = order.units.filter((u) => u.lineId === line.id && u.state === "tienda").length;
        if (left) s.goods.push(`${amount(left, line.measure)} · ${line.product} (${order.code}), ${left === 1 ? "sigue" : "siguen"} en ${shop}`);
      }
  }
  for (const v of visits.values()) if (v.date === s.date) for (const code of v.skipped ?? []) s.pending.push(`Recoger ${code} · ${shops.get(v.shopId)}: sin intentar, vuelve a la oficina`);
  for (const i of data.incidents) if (on(i.at) && orders.has(i.orderId)) s.incidents.push(`${i.title} · ${data.orders.find((o) => o.id === i.orderId)?.code}${i.open ? "" : " (resuelta)"}`);
  s.pickups.units = [...units].filter(([, n]) => n).map(([m, n]) => amount(n, m));
}

const total = (list: Record<string, unknown>) => Object.values(list).reduce<number>((n, v) => n + (typeof v === "number" ? v : 0), 0);
export const deliveriesDone = ({ deliveries: d }: DaySummary) => total({ ...d, units: 0 });
export const pickupsDone = ({ pickups: p }: DaySummary) => total(p);
export const nothingYet = (s: DaySummary) => !deliveriesDone(s) && !pickupsDone(s) && !s.incidents.length && !s.closings.length;

/** Un resultado por línea, solo los que existen. */
export function resultLines(s: DaySummary): { entregas: string[]; recogidas: string[] } {
  const { deliveries: d, pickups: p } = s;
  const some = (list: [number, string][]) => list.filter(([n]) => n).map(([n, text]) => `${n} ${text}`);
  return {
    entregas: some([[d.completas, d.completas === 1 ? "completa" : "completas"], [d.parciales, d.parciales === 1 ? "parcial" : "parciales"], [d.rechazadas, d.rechazadas === 1 ? "rechazada" : "rechazadas"], [d.fallidas, "sin entregar"], [d.disputadas, "con registros distintos"]]),
    recogidas: some([[p.completas, p.completas === 1 ? "completa" : "completas"], [p.parciales, p.parciales === 1 ? "parcial" : "parciales"], [p.fallidas, "sin recoger"], [p.disputadas, "con registros distintos"]]),
  };
}
export function proofLines({ proofs: p }: DaySummary) {
  return [count(p.receipts, "justificante"), p.signatures && `${count(p.signatures, "firma")}${p.joint ? ` (${p.joint} para varios documentos)` : ""}`, p.photos && count(p.photos, "foto")].filter((x): x is string => Boolean(x));
}

/** El mismo resumen en páginas, para descargarlo. */
export function dayPages(s: DaySummary, title: string): Page[] {
  const r = resultLines(s);
  const none = (list: string[]) => (list.length ? list : ["Nada."]);
  return compose({
    issuer: "Empresa de ejemplo · Gestio", title: "Resumen de jornada", number: dayText(s.date), kindNote: "Generado por Gestio con lo registrado",
    meta: [["Jornada", title], ["Entregas", r.entregas.join(", ") || "Ninguna"], ["Recogidas", r.recogidas.join(", ") || "Ninguna"], ["Justificantes", proofLines(s).join(", ")], ["Cerrada", s.closings.map((c) => `${c.name}, ${time(c.at)}, ${c.by}`).join(". ") || "Todavía abierta"]],
    items: [], empty: s.pending.length ? `Quedan ${s.pending.length} operaciones sin registrar.` : "No queda ninguna operación sin registrar.",
    sections: [{ title: "Sin registrar", lines: none(s.pending) }, { title: "Rechazos", lines: none(s.rejected) }, { title: "Mercancía pendiente", lines: none(s.goods) }, { title: "Incidencias", lines: none(s.incidents) }, { title: "Pruebas que faltan", lines: none(s.proofs.missing) }],
  });
}
