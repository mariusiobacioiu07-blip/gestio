/** Cálculos de Recogidas: cantidades, estados, condiciones, pruebas y avisos. No modifican nada. */
import { count } from "../common/text";
import { itemJornada, registeredBy } from "../deliveries/assign";
import { baseChecks, checkLabel, failReasons, proofLabel, proofs, type PickupConfig, type ProofGroup } from "./config";
import type { Attempt, AttemptEvidence, AttemptLine, CheckId, CheckMode, Order, PickupData, ProofId, UnitState, Visit } from "./types";

export { nowIso, time, uid, slug } from "../deliveries/logic";

/** Modifica una copia. Si `change` devuelve `false`, no ha cambiado nada y se conserva el original. */
export function edit(source: PickupData, change: (data: PickupData) => boolean | void): PickupData {
  const data = structuredClone(source);
  return change(data) === false ? source : data;
}

export const dayText = (day?: string) => (day ? day.slice(0, 10).split("-").reverse().join("/") : "—");
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to.slice(0, 10)}T12:00:00Z`) - Date.parse(`${from.slice(0, 10)}T12:00:00Z`)) / 86400000);

export const shopById = (data: PickupData, id: string) => data.deliveries.establishments.find((e) => e.id === id)!;
export const orderById = (data: PickupData, id: string) => data.orders.find((o) => o.id === id);
export const visitById = (data: PickupData, id?: string) => data.visits.find((v) => v.id === id);
export const personName = (data: PickupData, id?: string) => data.deliveries.workers.find((w) => w.id === id)?.name ?? id ?? "—";
export const visitGroup = (data: PickupData, config: PickupConfig, visit?: Visit) =>
  visit && itemJornada(data.deliveries, config.shared, visit);

/** Quién hizo la visita, si ya consta; si no, quién la tiene ahora. */
export function visitMembers(data: PickupData, config: PickupConfig, visit: Visit): string[] {
  const stop = data.deliveries.stops.find((s) => s.id === visit.stopId);
  const stamps = [...data.orders.flatMap((o) => allRecords(o).filter((a) => a.visitId === visit.id).map((a) => a.stamp)), ...Object.values(stop?.resolutions ?? {}).map((r) => r.stamp)];
  const known = stamps.flatMap((s) => s?.members ?? []);
  return visit.status !== "prevista" && known.length ? [...new Set(known)] : (visitGroup(data, config, visit)?.members ?? []);
}
/** El trabajo es de la persona: le llega lo asignado y conserva lo que registró, cambie lo que cambie después. */
export const worksOnVisit = (data: PickupData, config: PickupConfig, visit: Visit, member: string) =>
  visitMembers(data, config, visit).includes(member) || data.orders.some((o) => allRecords(o).some((a) => a.visitId === visit.id && a.by === member)) || data.deliveries.stops.some((s) => s.id === visit.stopId && registeredBy(s, member));

/* ---------- Cantidades ---------- */

/** Unidades de una orden según dónde están. La suma de todas es siempre el total. */
export function quantities(order: Order) {
  const count = (state: UnitState) => order.units.filter((u) => u.state === state).length;
  return {
    total: order.units.length,
    shop: count("tienda"), transit: count("transito"), received: count("recibido"), verified: count("verificado"),
    disputed: count("disputa"), returning: count("devolver"), cancelled: count("anulado"), lost: count("baja"),
  };
}
const collected: UnitState[] = ["transito", "recibido", "verificado"];

export const plural: Record<string, [string, string]> = { ud: ["unidad", "unidades"], "palé": ["palé", "palés"], saco: ["saco", "sacos"], bulto: ["bulto", "bultos"] };
export const amount = (qty: number, measure: string) => `${qty} ${plural[measure][qty === 1 ? 0 : 1]}`;

/** Suma por tipo de unidad: nunca se mezclan palés con sacos ni con unidades. */
export function totals(orders: Order[], states: UnitState[]) {
  const sum = new Map<string, number>();
  for (const order of orders)
    for (const line of order.lines) {
      const qty = order.units.filter((u) => u.lineId === line.id && states.includes(u.state)).length;
      if (qty) sum.set(line.measure, (sum.get(line.measure) ?? 0) + qty);
    }
  return [...sum].map(([measure, qty]) => amount(qty, measure));
}

/** Órdenes, visitas, intentos y unidades se cuentan por separado. */
export function stats(data: PickupData) {
  const attempts = data.orders.flatMap((o) => o.attempts);
  return {
    orders: data.orders.length,
    open: data.orders.filter((o) => !o.closedAt).length,
    visits: data.visits.filter((v) => v.status === "prevista").length,
    visited: new Set(attempts.map((a) => a.visitId)).size,
    attempts: attempts.length,
    failed: attempts.filter((a) => a.outcome === "no_recogida").length,
    collected: totals(data.orders, collected),
    pending: totals(data.orders, ["tienda"]),
  };
}

/* ---------- Estado ---------- */

export const openDispute = (order: Order) => order.attempts.find((a) => a.dispute?.status === "abierta");
export const openRequests = (data: PickupData) => data.requests.filter((r) => r.status === "pendiente" || r.status === "informacion");
/** Registros a los que les faltó una prueba y nadie ha revisado. */
export const openExceptions = (data: PickupData) => data.orders.flatMap((order) => order.attempts.filter((a) => a.evidence.exception && !a.exceptionReviewed).map((attempt) => ({ order, attempt })));
export const pendingCancellation = (order: Order) => order.cancellations.find((c) => c.status === "pendiente");
export const openDifferences = (data: PickupData, orderId: string) => data.differences.filter((d) => d.orderId === orderId && d.status === "abierta");
export const failedAttempts = (order: Order) => order.attempts.filter((a) => a.outcome === "no_recogida");
/** Se puede programar otra visita: queda saldo en la tienda y no hay una anulación por decidir. Lo discutido no es saldo. */
export const canPlan = (order: Order) => !order.closedAt && quantities(order).shop > 0 && !pendingCancellation(order);

export type OrderStatus = "pendiente" | "programada" | "discrepancia" | "anulacion" | "diferencia" | "transito" | "recibida" | "verificada" | "cerrada" | "anulada";
export const statusLabels: Record<OrderStatus, string> = {
  pendiente: "Pendiente de programar",
  programada: "Programada",
  discrepancia: "Registros distintos",
  anulacion: "Anulación por decidir",
  diferencia: "Diferencia por resolver",
  transito: "En tránsito",
  recibida: "Recibida",
  verificada: "Verificada",
  cerrada: "Cerrada",
  anulada: "Anulada",
};
export function orderStatus(data: PickupData, order: Order): OrderStatus {
  const q = quantities(order);
  if (order.closedAt) return q.cancelled === q.total ? "anulada" : "cerrada";
  if (openDispute(order)) return "discrepancia";
  if (openDifferences(data, order.id).length) return "diferencia";
  if (pendingCancellation(order)) return "anulacion";
  if (q.shop) return order.task ? "programada" : "pendiente";
  if (q.transit || q.returning) return "transito";
  return q.received ? "recibida" : "verificada";
}

/** Qué falta para poder cerrar la orden. Vacío si ya se puede. */
export function closingBlocks(data: PickupData, order: Order): string[] {
  const q = quantities(order);
  return [
    q.shop && `${q.shop} por recoger`,
    q.transit && `${q.transit} en tránsito`,
    q.received && `${q.received} sin verificar`,
    q.returning && `${q.returning} por devolver a la tienda`,
    (q.disputed || openDispute(order)) && "registros distintos sin decidir",
    openDifferences(data, order.id).length && "diferencias de recepción abiertas",
    pendingCancellation(order) && "petición de anulación sin decidir",
    order.lines.some((l) => l.weighed) && order.weight === undefined && q.cancelled < q.total && "peso sin confirmar",
  ].filter(Boolean) as string[];
}

/** Qué pasa ahora con el saldo de una orden, en una frase. */
export function nextAction(data: PickupData, config: PickupConfig, order: Order): string {
  if (openDispute(order)) return "Decidir qué registro es correcto";
  if (pendingCancellation(order)) return "Decidir la petición de anulación";
  if (order.task) {
    const visit = visitById(data, order.task.visitId);
    return `Programada para el ${dayText(visit?.date)} · ${visitGroup(data, config, visit)?.name ?? "sin asignar"}`;
  }
  // Sin nada en la tienda, lo siguiente ocurre en el destino.
  const left = quantities(order);
  if (!left.shop) {
    if (left.transit) return `Recibir en ${order.destination.name}`;
    return openDifferences(data, order.id).length ? "Resolver las diferencias" : left.received ? "Falta la segunda comprobación" : "Falta el cierre";
  }
  if (order.wait.mode === "proxima") return `Espera la próxima visita a esta tienda${order.earliest && order.earliest > data.today ? `, desde el ${dayText(order.earliest)}` : ""}`;
  if (order.wait.mode === "fecha") return `Para el ${dayText(order.wait.date)}: falta una visita ese día`;
  if (order.wait.mode === "confirmacion") return `Espera confirmación de la tienda. Revisar el ${dayText(order.wait.review)}`;
  return "La oficina debe elegir";
}

/** Órdenes con saldo en la tienda: las que hay que volver a recoger y las que aún no se han intentado. */
export const tray = (data: PickupData) => data.orders.filter((o) => !o.closedAt && quantities(o).shop > 0);

/* ---------- Avisos ---------- */

export type Warning = { kind: "motivo" | "intentos" | "antiguedad" | "revision" | "transito"; text: string };
/** Avisos calculados. Informan: ninguno cancela, pausa ni cambia la orden. */
export function warnings(data: PickupData, config: PickupConfig, order: Order): Warning[] {
  if (order.closedAt) return [];
  const list: Warning[] = [];
  const failed = failedAttempts(order);
  if (quantities(order).shop) {
    const last = failed.at(-1);
    let same = 0;
    for (const attempt of [...order.attempts].reverse()) {
      if (attempt.outcome !== "no_recogida" || attempt.reason !== last?.reason) break;
      same += 1;
    }
    if (last && config.warnSame && same >= config.warnSame)
      list.push({
        kind: "motivo",
        text: last.reason === "embalaje"
          ? `${count(same, "intento seguido", "intentos seguidos")} sin el embalaje. Confirma con la tienda que ya lo tiene antes de volver.`
          : `${count(same, "intento seguido", "intentos seguidos")} por el mismo motivo: ${failReasons[last.reason!].toLowerCase()}. Habla con la tienda antes de volver.`,
      });
    if (config.warnAttempts && failed.length >= config.warnAttempts) list.push({ kind: "intentos", text: `${count(failed.length, "intento")} sin recoger.` });
    const age = daysBetween(order.createdAt, data.today);
    if (config.warnDays && age >= config.warnDays) list.push({ kind: "antiguedad", text: `Abierta desde hace ${count(age, "día")}.` });
    if (order.wait.mode === "confirmacion" && !order.task && order.wait.review <= data.today) list.push({ kind: "revision", text: "Hoy toca revisar si la tienda ha confirmado." });
  }
  const oldest = order.units.filter((u) => u.state === "transito" && u.pickedAt).map((u) => u.pickedAt!).sort()[0];
  if (oldest && config.transitDays && daysBetween(oldest, data.today) >= config.transitDays)
    list.push({ kind: "transito", text: `Lleva ${count(daysBetween(oldest, data.today), "día")} en tránsito sin llegar a destino.` });
  return list;
}

/* ---------- Condiciones y pruebas ---------- */

export type Condition = { id: CheckId; label: string; mode: CheckMode; source: "empresa" | "producto" | "orden"; detail?: string };

/** Condiciones que se aplican a una orden: manda la orden, después el producto y después la empresa. */
export function conditionsFor(config: PickupConfig, order: Order): Condition[] {
  const ids = [...new Set([...baseChecks.map((c) => c.id as string), ...config.customChecks, ...Object.keys(order.checks)])];
  return ids.flatMap((id): Condition[] => {
    const rule = config.productRules.find((r) => r.check === id && order.lines.some((l) => l.product.toLowerCase().includes(r.product.trim().toLowerCase())));
    const mode = order.checks[id] ?? rule?.mode ?? config.checks[id] ?? "no";
    if (mode === "no") return [];
    if (id === "serie" && !order.lines.some((l) => l.serial)) return [];
    const { required, excluded } = order.accessories;
    if (id === "accesorios" && !required.length && !excluded.length) return [];
    const detail =
      id === "accesorios" ? [required.length && `Debe incluir: ${required.join(", ")}`, excluded.length && `No recoger: ${excluded.join(", ")}`].filter(Boolean).join(". ")
      : id === "modelo" ? order.lines.map((l) => l.model).join(", ")
      : id === "codigo" && order.returnCode ? "La tienda debe presentar el código de la orden"
      : undefined;
    return [{ id, label: checkLabel(id), mode, source: order.checks[id] ? "orden" : rule ? "producto" : "empresa", detail }];
  });
}

const yesNo = (id: string) => !["serie", "codigo", "foto"].includes(id);
export { yesNo as isQuestion };

/** Comprueba lo registrado: qué condiciones se incumplen y qué falta por rellenar. */
export function evaluate(config: PickupConfig, order: Order, lines: AttemptLine[], checks: Record<string, string>, evidence: AttemptEvidence, typing = false) {
  const breaches: Condition[] = [];
  const missing: string[] = [];
  for (const condition of conditionsFor(config, order)) {
    if (condition.mode === "informativo") continue;
    const must = condition.mode === "obligatorio" && !order.waived.includes(condition.id);
    const value = checks[condition.id]?.trim() ?? "";
    if (yesNo(condition.id)) {
      if (must && !value) missing.push(`Comprobar: ${condition.label.toLowerCase()}`);
      if (must && value === "no") breaches.push(condition);
    } else if (condition.id === "codigo") {
      if (must && !value) missing.push("Código de devolución");
      else if (must && order.returnCode && value.toUpperCase() !== order.returnCode.toUpperCase()) breaches.push(condition);
    } else if (condition.id === "foto") {
      if (must && !evidence.photos.includes("mercancia")) missing.push("Foto de la mercancía");
    } else {
      for (const line of order.lines.filter((l) => l.serial)) {
        const picked = lines.find((l) => l.lineId === line.id);
        if (!picked?.qty) continue;
        const known = order.units.filter((u) => u.lineId === line.id && u.serial).map((u) => u.serial!.toUpperCase());
        const read = picked.serials.map((s) => s.trim().toUpperCase()).filter(Boolean);
        if (must && read.length < picked.qty) missing.push(`Número de serie: ${line.product}`);
        if (new Set(read).size < read.length) missing.push(`Hay una serie repetida: ${line.product}`);
        else if (must && known.length && read.some((s) => !known.includes(s))) {
          // A medio escribir todavía no es una serie equivocada.
          const short = Math.min(...known.map((k) => k.length));
          if (typing && read.every((s) => known.includes(s) || s.length < short)) missing.push(`Termina el número de serie: ${line.product}`);
          else breaches.push(condition);
        }
      }
    }
  }
  return { breaches, missing };
}

export function hasProof(evidence: AttemptEvidence, id: ProofId): boolean {
  return {
    firma_repartidor: Boolean(evidence.driverSignature),
    firma_comercio: Boolean(evidence.shopSignature),
    receptor: Boolean(evidence.receiver?.trim()),
    foto_mercancia: evidence.photos.includes("mercancia"),
    foto_sello: evidence.photos.includes("sello"),
    observaciones: Boolean(evidence.shopNotes?.trim()),
  }[id];
}
/** Pruebas obligatorias que faltan. Con una excepción razonada se puede terminar: quedan para revisión. */
export const missingProofs = (config: PickupConfig, group: ProofGroup, evidence: AttemptEvidence): ProofId[] =>
  proofs.map((p) => p.id).filter((id) => config.proofs[group][id] === "obligatorio" && !hasProof(evidence, id));
export const proofNames = (ids: ProofId[]) => ids.map((id) => proofLabel(id).toLowerCase()).join(", ");

/** Unidades de esta tienda que ya vuelven por un rechazo de Entregas. No deben recogerse otra vez. */
export function returningFromDelivery(data: PickupData, shopId: string, product: string, ref?: string) {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  return data.deliveries.returns.filter((r) => {
    const stop = data.deliveries.stops.find((s) => s.id === r.stopId);
    if (stop?.establishmentId !== shopId || !same(r.product, product)) return false;
    const invoice = stop.docs.find((d) => d.id === r.docId)?.invoiceRef ?? "";
    return !ref || same(invoice, ref);
  });
}

/** Todos los registros de una orden, también los adicionales y las versiones no vigentes. */
export const allRecords = (order: Order): Attempt[] =>
  order.attempts.flatMap((a) => (a.dispute?.versions ?? [a]).flatMap((v) => [v, ...(v.extras ?? [])])).concat(order.attempts.filter((a) => a.dispute).flatMap((a) => a.extras ?? []));
