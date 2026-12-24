/**
 * Acciones de la oficina y entrada de operaciones del móvil. Para pasar a servicios reales
 * se sustituye este archivo (y la sincronización común) por llamadas a la API.
 */
import { count } from "../common/text";
import { landing, place } from "../deliveries/assign";
import type { IntroMethod } from "../deliveries/config";
import { applyOperation, duplicateNotice } from "../deliveries/logic";
import { deliverSends as deliverList, retrySend as retryList } from "../deliveries/service";
import type { FileFormat, ProductInfo, Send } from "../deliveries/types";
import { catalogLine } from "../deliveries/seed";
import { productInfo } from "../deliveries/products";
import { decideDispute, openCancellation, recordAttempt } from "./attempts";
import type { PickupConfig } from "./config";
import { allRecords, edit, orderById, personName, quantities, returningFromDelivery, shopById, visitById, visitGroup } from "./logic";
import { addVisitFor, closeIfDone, finishVisit, linkWaiting, reopenVisit } from "./planning";
import type { CheckId, CheckMode, Destination, GoodsUnit, Measure, Order, PickupData, PickupOperation, PickupRequest } from "./types";
import { close } from "./warehouse";

/* ---------- Órdenes ---------- */

export type DraftLine = { product: string; model: string; qty: number; measure: Measure; serials: string[]; serial: boolean; weighed?: boolean; ref?: string; barcode?: string } & ProductInfo;
export type OrderDraft = {
  shopId: string;
  externalRef: string;
  reason: string;
  contact: string;
  destination: Destination;
  lines: DraftLine[];
  checks?: Partial<Record<CheckId, CheckMode>>;
  required?: string[];
  excluded?: string[];
  returnCode?: string;
  instructions?: string;
  documents?: string[];
  note?: string;
  /** Formato en el que llegó la orden del cliente. */
  original?: FileFormat;
  exchangeRef?: string;
  earliest?: string;
};
export type DraftProblem = { kind: "duplicada" | "vuelve"; text: string };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/**
 * Repetida: misma tienda, misma referencia y mismo producto (y serie, si la hay).
 * Dos pedidos distintos del mismo producto son legítimos.
 */
export function draftProblem(data: PickupData, draft: OrderDraft): DraftProblem | undefined {
  for (const line of draft.lines) {
    const twin = data.orders.find(
      (o) => o.shopId === draft.shopId && draft.externalRef.trim() && same(o.externalRef, draft.externalRef) &&
        o.lines.some((l) => same(l.product, line.product) && (!line.serials.length || o.units.every((u) => !u.serial) || o.units.some((u) => u.lineId === l.id && line.serials.some((s) => same(s, u.serial ?? ""))))),
    );
    if (twin) return { kind: "duplicada", text: `Ya existe como ${twin.code}.` };
    const back = returningFromDelivery(data, draft.shopId, line.product, draft.exchangeRef || draft.externalRef);
    if (back.length) return { kind: "vuelve", text: `${line.product} ya vuelve al almacén por un rechazo en la entrega: no hace falta recogerlo.` };
  }
}

/** Lo que se sabe del producto. El modelo de la orden manda: es el que hay que buscar en la tienda. */
function known(l: DraftLine) {
  const { ref, barcode, description, brand, model, note, photo } = { ...catalogLine(l.product), ...productInfo(l.product), ...Object.fromEntries(Object.entries(l).filter(([, v]) => v)) };
  const other = l.model.trim() && model !== productInfo(l.product).model;
  return { ref, barcode, description: other ? undefined : description, brand: other ? undefined : brand, note, photo };
}

export function buildOrder(id: string, code: string, draft: OrderDraft, origin: Order["origin"], at: string): Order {
  const lines = draft.lines.map((l, i) => ({ ...known(l), id: `${id}-l${i}`, product: l.product.trim(), model: l.model.trim(), qty: l.qty, measure: l.measure, serial: l.serial, weighed: l.weighed }));
  const units: GoodsUnit[] = lines.flatMap((line, i) => Array.from({ length: line.qty }, (_, n) => ({ id: `${line.id}-u${n + 1}`, lineId: line.id, state: "tienda" as const, serial: draft.lines[i].serials[n]?.trim() || undefined })));
  return {
    id, code, externalRef: draft.externalRef.trim(), shopId: draft.shopId, destination: draft.destination, contact: draft.contact.trim(), reason: draft.reason.trim(), lines, units,
    checks: draft.checks ?? {}, accessories: { required: draft.required ?? [], excluded: draft.excluded ?? [] }, returnCode: draft.returnCode?.trim() || undefined, instructions: draft.instructions?.trim() || undefined,
    note: draft.note?.trim() || undefined, original: draft.original, documents: draft.documents ?? [], origin, exchangeRef: draft.exchangeRef?.trim() || undefined, earliest: draft.earliest || undefined, createdAt: at, wait: { mode: "proxima" }, waived: [], attempts: [], cancellations: [],
    history: [{ at, text: { manual: "Alta en la oficina", importada: "Importada (simulado)", imprevista: "Recogida imprevista autorizada", periodica: "Generada por un servicio periódico" }[origin] }],
  };
}

/** Crea órdenes. Sin varias líneas por orden, cada producto distinto recibe la suya. */
export function addOrders(source: PickupData, config: PickupConfig, drafts: OrderDraft[], at: string, origin: "manual" | "importada") {
  const created: string[] = [];
  const skipped: string[] = [];
  const data = edit(source, (next) => {
    for (const draft of drafts) {
      const parts = config.multiLine ? [draft] : draft.lines.map((line) => ({ ...draft, lines: [line] }));
      for (const part of parts) {
        const problem = draftProblem(next, part);
        if (problem) {
          skipped.push(problem.text);
          continue;
        }
        const code = `R-${next.nextCode}`;
        next.orders.push(buildOrder(`o${next.nextCode}`, code, part, origin, at));
        next.nextCode += 1;
        created.push(code);
      }
    }
    if (!created.length) return false;
    linkWaiting(next, at);
    next.log.unshift({ at, text: `${count(created.length, "orden de recogida creada", "órdenes de recogida creadas")}.` });
  });
  return { data, created, skipped };
}

export type ImportRow = { draft: OrderDraft; doubt?: string };
/** Contenido ficticio de cada método de entrada. Ningún archivo se abre ni se sube. */
export function sampleImport(data: PickupData, method: IntroMethod): { file: string; rows: ImportRow[] } {
  const row = (shopId: string, externalRef: string, product: string, qty: number, extra: Partial<OrderDraft> = {}, line: Partial<DraftLine> = {}, doubt?: string): ImportRow => ({
    doubt,
    draft: { shopId, externalRef, reason: "Devolución acordada", contact: "Encargado de tienda", destination: { type: "almacen", name: "Almacén central" }, lines: [{ product, model: "", qty, measure: "ud", serials: [], serial: false, ...line }], ...extra },
  });
  const first = data.orders[0];
  const repeated = row(first.shopId, first.externalRef, first.lines[0].product, first.lines[0].qty);
  const shops = data.deliveries.establishments;
  const files: Partial<Record<IntroMethod, [string, ImportRow[]]>> = {
    pdf: ["devoluciones_proveedor.pdf", [row("e3", "DEV-611", "Silla tapizada", 2), row("e4", "DEV-612", "Caja de conservas", 3, {}, { measure: "bulto" }, "La cantidad podría ser 3 o 8"), repeated]],
    excel: ["recogidas_semana.xlsx", [row("e5", "DEV-621", "Palé vacío", 6, { reason: "Retorno de envases" }, { measure: "palé" }), row("e6", "DEV-622", "Paquete mediano", 4, { returnCode: "RET-4410" }, { measure: "bulto" }), repeated]],
    csv: ["devoluciones.csv", [row("e6", "DEV-631", "Paquete pequeño", 5, {}, { measure: "bulto" }), row("e1", "DEV-632", first.lines[0].product, 1)]],
    masiva: ["lote_recogidas (4 archivos)", [row("e7", "DEV-641", "Estantería modular", 1), row("e13", "DEV-642", "Sofá de 3 plazas", 1), row("e10", "DEV-643", "Barril vacío", 4, { reason: "Retorno de envases" }), repeated]],
    foto: ["IMG_0733.jpg", [row("e11", "DEV-651", "Horno multifunción", 1, {}, {}, "La referencia no se lee bien")]],
    qr: ["Código QR de devolución", [row("e6", "DEV-661", "Caja frágil", 1, { returnCode: "RET-7781" }, { measure: "bulto" })]],
    barras: ["Código de barras de la devolución", [row("e1", "DEV-671", "Microondas 23 L", 1)]],
    correo: ["Correo de devoluciones@proveedor.test", [row("e3", "DEV-681", "Colchón 150×190", 1)]],
    erp: ["ERP de la empresa (ficticio)", [row("e11", "DEV-691", "Lavadora 8 kg", 1, {}, { serial: true, serials: ["LV-88120"] }), row("e15", "DEV-692", "Caja frágil", 2, {}, { measure: "bulto" })]],
    api: ["POST /v1/recogidas", [row("e12", "DEV-701", "Tubo portaplanos", 3, {}, { measure: "bulto" })]],
  };
  // Una empresa grande no importa cuatro órdenes: el lote trae doscientas.
  const [file, rows]: [string, ImportRow[]] = shops.length > 100 && ["masiva", "excel", "csv"].includes(method) ? ["lote_recogidas (201 órdenes)", [...shops.slice(0, 200).map((e, i) => row(e.id, `DEV-${70001 + i}`, "Caja de retorno", 1 + (i % 3), {}, { measure: "bulto" })), repeated]] : (files[method] ?? ["", []]);
  const original = ({ pdf: "pdf", masiva: "pdf", correo: "pdf", foto: "foto" } as Partial<Record<IntroMethod, FileFormat>>)[method];
  return { file, rows: original ? rows.map((r) => ({ ...r, draft: { ...r.draft, original } })) : rows };
}

/* ---------- Anulación ---------- */

export type CancelInput = { orderId: string; requester: string; reason: string; detail: string; by: string; proof: string[] };
/** Solo lo que sigue en la tienda se puede anular como pendiente. */
export function cancelProblem(order: Order): string | undefined {
  if (order.closedAt) return "La orden ya está cerrada.";
  if (order.cancellations.some((c) => c.status === "pendiente")) return "Ya hay una petición por decidir.";
  if (!quantities(order).shop) return "No queda nada en la tienda: la mercancía ya ha salido y no se puede anular como pendiente.";
}
export const requestCancellation = (source: PickupData, input: CancelInput, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, input.orderId)!;
    if (cancelProblem(order) || !input.requester.trim() || !input.reason.trim()) return false;
    openCancellation(data, order, { id: `can-${order.id}-${order.cancellations.length + 1}`, requester: input.requester.trim(), reason: input.reason.trim(), detail: input.detail.trim(), by: input.by, proof: input.proof }, at);
  });

export const decideCancellation = (source: PickupData, config: PickupConfig, input: { orderId: string; accept: boolean; by: string; decision: string }, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, input.orderId)!;
    const request = order.cancellations.find((c) => c.status === "pendiente");
    const units = order.units.filter((u) => u.state === "tienda");
    if (!request || !input.decision.trim() || (input.accept && !units.length)) return false;
    Object.assign(request, { status: input.accept ? "validada" : "rechazada", decidedBy: input.by, decidedAt: at, decision: input.decision.trim(), units: input.accept ? units.length : undefined });
    if (input.accept) {
      for (const unit of units) unit.state = "anulado";
      order.task = undefined;
      order.history.push({ at, text: `${input.by} valida la anulación de ${count(units.length, "unidad pendiente", "unidades pendientes")}. ${input.decision.trim()}` });
      if (order.units.every((u) => u.state === "anulado")) close(order, input.by, at);
    } else {
      order.wait = config.reprogram === "automatica" ? { mode: "proxima" } : { mode: "oficina" };
      order.history.push({ at, text: `${input.by} rechaza la anulación: el saldo vuelve a pendientes. ${input.decision.trim()}` });
      linkWaiting(data, at);
    }
  });

/* ---------- Peticiones del móvil ---------- */

function openRequest(data: PickupData, config: PickupConfig, request: PickupRequest, at: string) {
  if (data.requests.some((r) => r.id === request.id)) return;
  const next = structuredClone({ ...request, status: "pendiente" as const });
  data.requests.unshift(next);
  data.log.unshift({ at, text: `${personName(data, request.by)} pide permiso: ${request.product} en ${shopById(data, request.shopId).name}.` });
  if (request.kind === "imprevista" && config.unplanned === "permitido") approve(data, next, "Configuración de la empresa", at);
}

/** Aprobar permite recoger. No acredita que se haya recogido nada. */
function approve(data: PickupData, request: PickupRequest, by: string, at: string) {
  Object.assign(request, { status: "aprobada", decidedBy: by, decidedAt: at });
  const visit = visitById(data, request.visitId);
  if (request.kind === "condicion") {
    const order = orderById(data, request.orderId!)!;
    if (!order.waived.includes(request.checkId!)) order.waived.push(request.checkId!);
    order.history.push({ at, text: `${by} autoriza recoger sin cumplir: ${request.reason}` });
    if (!order.task && quantities(order).shop) {
      order.wait = { mode: "proxima" };
      linkWaiting(data, at);
    }
    return;
  }
  const id = `o-${request.id}`;
  request.orderId = id;
  if (data.orders.some((o) => o.id === id)) return;
  const order = buildOrder(id, `RI-${request.id.replace(/[^a-z0-9]/gi, "").slice(-5).toUpperCase()}`, {
    shopId: request.shopId, externalRef: "Imprevista", reason: request.reason, contact: "Persona de la tienda", destination: { type: "almacen", name: "Almacén central" },
    lines: [{ product: request.product, model: request.model, qty: request.qty, measure: request.measure, serial: request.serial, serials: [] }],
  }, "imprevista", at);
  data.orders.push(order);
  if (visit?.status === "prevista" && visit.date === data.today) {
    order.task = { id: `t-${request.id}`, visitId: visit.id };
    order.history.push({ at, text: "Autorizada durante la visita: falta recogerla" });
  } else {
    order.history.push({ at, text: "El trabajador ya se había marchado: se recogerá en otra visita" });
    linkWaiting(data, at);
  }
}

export const decideRequest = (source: PickupData, input: { id: string; decision: "aprobar" | "rechazar" | "informacion"; by: string; text: string }, at: string) =>
  edit(source, (data) => {
    const request = data.requests.find((r) => r.id === input.id)!;
    if (request.status === "aprobada" || request.status === "rechazada") return false;
    if (input.decision !== "aprobar" && !input.text.trim()) return false;
    if (input.text.trim()) request.messages.push({ at, from: input.by, text: input.text.trim() });
    if (input.decision === "aprobar") approve(data, request, input.by, at);
    else if (input.decision === "rechazar") Object.assign(request, { status: "rechazada", decidedBy: input.by, decidedAt: at });
    else request.status = "informacion";
  });

/* ---------- Oficina ---------- */

export const resolveDispute = (source: PickupData, config: PickupConfig, input: Parameters<typeof decideDispute>[2], at: string) => edit(source, (data) => decideDispute(data, config, input, at));

export const reviewException = (source: PickupData, orderId: string, attemptId: string, by: string, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, orderId)!;
    const attempt = order.attempts.find((a) => a.id === attemptId)!;
    if (!attempt.evidence.exception || attempt.exceptionReviewed) return false;
    attempt.exceptionReviewed = { by, at };
    order.history.push({ at, text: `${by} revisa la prueba que faltaba` });
  });

export const approveBatch = (source: PickupData, batch: string, at: string) =>
  edit(source, (data) => {
    for (const send of [...data.sends, ...data.deliveries.sends].filter((s) => s.batch === batch && s.status === "revision")) {
      send.status = "en_cola";
      send.history.push({ at, text: "Aprobado en el panel; en cola de envío" });
    }
  });
/** Cierra incidencias de recogida con la misma explicación. Sin ella no se cierran. */
export const closeIncidents = (source: PickupData, input: { ids: string[]; by: string; solution: string }, at: string) =>
  edit(source, (data) => {
    const list = data.incidents.filter((i) => input.ids.includes(i.id) && i.open);
    if (!list.length || !input.solution.trim()) return false;
    for (const incident of list) {
      Object.assign(incident, { open: false, solution: input.solution.trim(), closedBy: input.by, closedAt: at });
      orderById(data, incident.orderId)?.history.push({ at, text: `${input.by} resuelve «${incident.title}»: ${input.solution.trim()}` });
    }
  });

type Box = "sends" | "receipts" | "deliveries";
const boxes: Box[] = ["sends", "receipts", "deliveries"];
const listOf = (data: PickupData, box: Box): Send[] => (box === "deliveries" ? data.deliveries.sends : data[box]);
const withList = (data: PickupData, box: Box, sends: Send[]): PickupData => (box === "deliveries" ? { ...data, deliveries: { ...data.deliveries, sends } } : { ...data, [box]: sends });

export function retrySend(data: PickupData, id: string, at: string): PickupData {
  const box = boxes.find((b) => listOf(data, b).some((s) => s.id === id))!;
  return withList(data, box, retryList({ sends: listOf(data, box) }, id, at).sends);
}
export const hasQueuedSends = (data: PickupData) => boxes.some((b) => listOf(data, b).some((s) => s.status === "en_cola"));
export function deliverSends(data: PickupData, fail: boolean, at: string): PickupData {
  let pending = fail;
  return boxes.reduce((next, box) => {
    if (!listOf(next, box).some((s) => s.status === "en_cola")) return next;
    const sends = deliverList({ sends: listOf(next, box) }, pending, at).sends;
    pending = false;
    return withList(next, box, sends);
  }, data);
}

/* ---------- Operaciones del móvil ---------- */

/** Aplica una operación una sola vez. `server` distingue la empresa de la vista previa del móvil. */
export function applyPickup(source: PickupData, config: PickupConfig, op: PickupOperation, server: boolean, at: string): PickupData {
  if (source.applied.includes(op.id)) return source;
  if (op.type === "entrega") {
    const deliveries = applyOperation(source.deliveries, config.shared, op.op, server, at);
    return edit({ ...source, deliveries }, (data) => {
      data.applied.push(op.id);
      if (op.op.type === "add") {
        // La entrega puede haberse unido a otra visita o estar repetida: manda lo que ha quedado.
        const doc = op.op.stop.docs[0].id;
        const stop = data.deliveries.stops.find((s) => s.docs.some((d) => d.id === doc));
        if (stop) addVisitFor(data, config, stop, at);
      }
      const records = op.op.type === "resolve" ? op.op.resolutions : op.op.type === "add" ? Object.values(op.op.stop.resolutions) : [];
      for (const stop of data.deliveries.stops.filter((s) => s.docs.some((d) => records.some((r) => r.docId === d.id)))) closeIfDone(data, config, data.visits.find((v) => v.stopId === stop.id && v.status === "prevista"), records[0], at);
      if (server) linkWaiting(data, at);
    });
  }
  return edit(source, (data) => {
    data.applied.push(op.id);
    if (op.type === "attempt") for (const attempt of op.attempts) recordAttempt(data, config, attempt, server, at);
    if (op.type === "attempt") for (const id of new Set(op.attempts.map((a) => a.visitId))) closeIfDone(data, config, visitById(data, id), op.attempts.at(-1)!, at);
    if (op.type === "reopen") {
      reopenVisit(data, visitById(data, op.visitId), op.by, at);
      if (server) linkWaiting(data, at);
    }
    if (op.type === "request") {
      // El compañero pidió permiso sin cobertura mientras se cerraba: queda algo pendiente, así que la visita sigue.
      const visit = visitById(data, op.request.visitId);
      if (visit?.autoClosed) reopenVisit(data, visit, op.request.by, at);
      openRequest(data, config, op.request, at);
    }
    if (op.type === "answer") {
      const request = data.requests.find((r) => r.id === op.requestId);
      if (request?.status === "informacion") {
        request.messages.push({ at, from: personName(data, op.by), text: op.text });
        request.status = "pendiente";
      }
    }
    if (op.type === "leave") {
      const visit = visitById(data, op.visitId);
      if (visit) finishVisit(data, config, visit, at, op.by);
      if (server) linkWaiting(data, at);
    }
    if (op.type === "claim") {
      const visit = visitById(data, op.visitId);
      const unit = config.shared.assignBy;
      const groupId = landing(data.deliveries, config.shared, op.unit, op.groupId, op.by);
      if (visit && groupId && !visitGroup(data, config, visit)) {
        place(visit, unit, groupId);
        visit.history.push({ at, text: `${personName(data, op.by)} se la asigna` });
        const stop = data.deliveries.stops.find((s) => s.id === visit.stopId);
        if (stop && !stop.org && !stop.assigned[unit]) place(stop, unit, groupId);
      }
    }
    if (op.type === "reorder") op.visitIds.forEach((id, i) => { const visit = visitById(data, id); if (visit) visit.order = i; });
  });
}

/** Aviso para quien envía algo que otra persona ya había registrado o que la oficina ha cambiado. */
export function pickupNotice(data: PickupData, op: PickupOperation): string | undefined {
  if (op.type === "entrega") return duplicateNotice(data.deliveries, op.op);
  if (op.type !== "attempt") return;
  for (const attempt of op.attempts) {
    const order = orderById(data, attempt.orderId);
    if (!order) continue;
    if (allRecords(order).some((a) => a.id === attempt.id)) return `${order.code}: este registro ya estaba recibido. No se ha contado otra vez.`;
    const other = order.attempts.find((a) => a.taskId === attempt.taskId);
    if (other) return `${order.code}: ${personName(data, other.by)} ya lo había registrado. Si coincide, se suman las pruebas; si no, decide la oficina.`;
    if (attempt.outcome !== "no_recogida" && order.units.some((u) => u.state === "anulado")) return `${order.code}: la oficina la había anulado. Lo recogido se conserva y queda para revisión.`;
  }
}
