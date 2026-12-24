/** Registro de intentos en la empresa: qué unidades se mueven, registros dobles y consecuencias. */
import { count } from "../common/text";
import { stampOf } from "../deliveries/assign";
import { reviewFor, type SendFacts } from "../deliveries/autosend";
import { createSends, newSend } from "../deliveries/logic";
import type { Send } from "../deliveries/types";
import { actions, checkLabel, failReasons, triggers, type PickupConfig, type Rule, type TriggerId } from "./config";
import { attemptFiles, attemptTitle, picksGoods, receiptName } from "./files";
import { allRecords, amount, conditionsFor, failedAttempts, openDispute, personName, quantities, shopById, uid, visitById } from "./logic";
import { linkWaiting } from "./planning";
import type { Attempt, GoodsUnit, Order, PickupData, RunOrigin } from "./types";

const clean = (serial: string) => serial.trim().toUpperCase();
const serialKey = (attempt: Attempt, lineId: string) => (attempt.lines.find((l) => l.lineId === lineId)?.serials ?? []).map(clean).filter(Boolean).sort().join("|");

/** Diferencias entre dos registros del mismo intento. Vacío: dicen lo mismo. */
export function attemptDifferences(order: Order, a: Attempt, b: Attempt): string[] {
  const list: string[] = [];
  if (picksGoods(a) !== picksGoods(b)) return ["uno registra retirada y el otro no"];
  if (!picksGoods(a)) return a.reason === b.reason ? [] : [`motivo: ${failReasons[a.reason ?? "otro"].toLowerCase()} o ${failReasons[b.reason ?? "otro"].toLowerCase()}`];
  for (const line of order.lines) {
    const x = a.lines.find((l) => l.lineId === line.id)?.qty ?? 0;
    const y = b.lines.find((l) => l.lineId === line.id)?.qty ?? 0;
    if (x !== y) list.push(`${line.product}: ${x} o ${y}`);
    else if (line.serial && serialKey(a, line.id) && serialKey(b, line.id) && serialKey(a, line.id) !== serialKey(b, line.id)) list.push(`${line.product}: series distintas`);
  }
  return list;
}

/** Elige las unidades concretas de cada línea: primero por serie y después por orden. */
function pickUnits(order: Order, attempt: Attempt, pool: GoodsUnit[]): { unit: GoodsUnit; serial?: string; damaged?: boolean }[] {
  if (!picksGoods(attempt)) return [];
  return attempt.lines.flatMap((line) => {
    const free = pool.filter((u) => u.lineId === line.lineId);
    const serials = line.serials.map(clean).filter(Boolean);
    const byName = serials.flatMap((s) => free.filter((u) => u.serial && clean(u.serial) === s).slice(0, 1).map((unit) => ({ unit, serial: s })));
    const rest = serials.filter((s) => !byName.some((x) => x.serial === s));
    const others = free.filter((u) => !byName.some((x) => x.unit === u)).map((unit, i) => ({ unit, serial: rest[i] }));
    return [...byName, ...others].slice(0, line.qty).map((x) => ({ ...x, damaged: line.damaged }));
  });
}

function load(order: Order, attempt: Attempt, picks: ReturnType<typeof pickUnits>) {
  attempt.unitIds = picks.map((p) => p.unit.id);
  for (const { unit, serial, damaged } of picks) {
    unit.attemptId = attempt.id;
    unit.pickedAt = attempt.at;
    unit.seen = serial;
    unit.damaged = damaged;
    unit.state = "transito";
  }
}
function unload(unit: GoodsUnit) {
  Object.assign(unit, { state: "tienda", attemptId: undefined, pickedAt: undefined, seen: undefined, damaged: undefined });
}

/** Deja la orden lista para su siguiente intento, si queda algo en la tienda. */
export function afterMove(data: PickupData, config: PickupConfig, order: Order, at: string, server: boolean, taskId?: string, visitId?: string) {
  const left = quantities(order).shop;
  if (!left) {
    order.task = undefined;
    return;
  }
  if (!order.task || order.task.id === taskId || order.task.visitId === visitId) {
    order.task = undefined;
    order.wait = config.reprogram === "automatica" ? { mode: "proxima" } : { mode: "oficina" };
  }
  if (server) linkWaiting(data, at);
}

export function recordAttempt(data: PickupData, config: PickupConfig, incoming: Attempt, server: boolean, at: string) {
  const order = data.orders.find((o) => o.id === incoming.orderId);
  // Un reenvío del mismo registro no cambia nada.
  if (!order || allRecords(order).some((a) => a.id === incoming.id)) return;
  const next = structuredClone(incoming);
  const author = personName(data, next.by);
  const visit = visitById(data, next.visitId);
  if (visit) next.stamp ??= stampOf(data.deliveries, config.shared, visit, order.shopId);
  const current = order.attempts.find((a) => a.taskId === next.taskId);
  if (current) return recordAgain(data, config, order, current, next, server, at);

  const cancelledBefore = order.units.some((u) => u.state === "anulado");
  const pausedBefore = order.cancellations.some((c) => c.status === "pendiente");
  const picks = pickUnits(order, next, order.units.filter((u) => u.state === "tienda" || u.state === "anulado"));
  const afterCancel = picks.filter((p) => p.unit.state === "anulado" || pausedBefore);
  // Dice llevar más de lo que quedaba en la tienda: solo cuenta lo que existía y el resto lo revisa una persona.
  for (const line of next.lines) {
    const real = picks.filter((p) => p.unit.lineId === line.lineId).length;
    if (line.qty > real) {
      const { product } = order.lines.find((l) => l.id === line.lineId)!;
      data.differences.unshift({
        id: `exc-${next.id}-${line.lineId}`, orderId: order.id, kind: "sobrante", lineId: line.lineId, unitIds: [], product, qty: line.qty - real, at, by: author,
        detail: `El móvil registra ${line.qty} de ${product} y en la tienda quedaban ${real}`, status: "abierta",
      });
      order.closedAt = undefined;
      // El justificante sigue diciendo lo que se firmó: solo cambia la cantidad que cuenta.
      next.signedLines ??= structuredClone(next.lines);
      line.qty = real;
    }
  }
  load(order, next, picks);
  order.attempts.push(next);
  order.history.push({ at, text: `${attemptTitle(next)} · ${author}${next.at !== at ? ` (registrado a las ${next.at.slice(11, 16)})` : ""}` });

  // Lo recogido sin conexión existe aunque la oficina haya anulado: se conserva y alguien decide.
  if (afterCancel.length) {
    order.closedAt = undefined;
    data.differences.unshift({
      id: `dif-${next.id}`, orderId: order.id, kind: "tras_anulacion", unitIds: afterCancel.map((p) => p.unit.id), product: order.lines.find((l) => l.id === afterCancel[0].unit.lineId)!.product, qty: afterCancel.length,
      at, by: author, detail: cancelledBefore ? "Se recogió sin conexión y la orden ya estaba anulada." : "Se recogió con una petición de anulación por decidir.", status: "abierta",
    });
    order.history.push({ at, text: "La mercancía ya está en el vehículo: hay que revisar la anulación" });
  }
  const suggested = next.evidence.suggestedDate;
  if (suggested && quantities(order).shop && (!order.earliest || suggested > order.earliest)) {
    order.earliest = suggested;
    order.history.push({ at, text: `La tienda pide no volver antes del ${suggested.split("-").reverse().join("/")}` });
  }
  if (next.reason === "anulacion" && !pausedBefore && quantities(order).shop) openCancellation(data, order, { id: `can-${next.id}`, requester: next.evidence.receiver || "Persona de la tienda", reason: "Pedida durante la visita", detail: next.detail ?? "", by: author, proof: cancellationProof(next) }, at);
  afterMove(data, config, order, at, server, next.taskId, next.visitId);

  if (!server) return;
  const breaches = picksGoods(next) ? conditionsFor(config, order).filter((c) => c.mode === "obligatorio" && next.checks[c.id] === "no" && !order.waived.includes(c.id)) : [];
  if (breaches.length)
    data.incidents.unshift({ id: uid("inc"), orderId: order.id, title: "Recogida sin cumplir una condición", detail: `${order.code}: ${breaches.map((c) => checkLabel(c.id).toLowerCase()).join(", ")}`, by: next.by, at, open: true, origin: { attemptId: next.id } });
  consequences(data, config, order, next, at);
}

const cancellationProof = (attempt: Attempt) => [attempt.evidence.shopSignature && "Firma del comercio", attempt.evidence.photos.includes("sello") && "Foto del papel sellado"].filter((x): x is string => Boolean(x));

/** Abre una petición de anulación: pausa los intentos y espera a la oficina. */
export function openCancellation(data: PickupData, order: Order, input: { id: string; requester: string; reason: string; detail: string; by: string; proof: string[] }, at: string) {
  order.cancellations.push({ ...input, at, status: "pendiente" });
  order.task = undefined;
  order.history.push({ at, text: `Petición de anulación de ${input.requester}, recogida por ${input.by}. Nuevos intentos en pausa` });
}

/* ---------- Dos personas registran el mismo intento ---------- */

function recordAgain(data: PickupData, config: PickupConfig, order: Order, current: Attempt, next: Attempt, server: boolean, at: string) {
  const author = personName(data, next.by);
  const dispute = current.dispute;
  const twin = (dispute?.versions ?? [current]).find((v) => !attemptDifferences(order, v, next).length);
  if (twin) {
    (twin.extras ??= []).push(next);
    if (dispute && dispute.status === "resuelta" && dispute.versions[dispute.chosen!] === twin) (current.extras ??= []).push(next);
    order.history.push({ at, text: `${author} registra lo mismo: se suman sus pruebas, no las cantidades` });
    if (server && !dispute) {
      const files = attemptFiles(data, config, order, next).filter((f) => /firma|\.jpg/.test(f));
      for (const send of data.sends.filter((s) => s.batch === current.id && s.status !== "anulado")) {
        const fresh = files.filter((f) => !send.files.includes(f));
        if (!fresh.length) continue;
        if (send.status === "enviado" && send.destination !== "panel") send.history.push({ at, text: `Pruebas de ${author} guardadas en el expediente; no se reenvía` });
        else {
          send.files.push(...fresh);
          send.history.push({ at, text: `Se añaden ${count(fresh.length, "archivo")} de ${author}` });
        }
      }
    }
    return;
  }
  const first = dispute ? dispute.versions : [structuredClone({ ...current, dispute: undefined })];
  const versions = [...first, next];
  // Solo se bloquean las unidades que cada versión sitúa en un lugar distinto y que no han llegado ya a destino.
  const pool = order.units.filter((u) => u.state === "tienda" || u.state === "disputa" || (u.state === "transito" && u.attemptId === current.id));
  const sets = versions.map((v) => new Set(pickUnits(order, v, pool).map((p) => p.unit.id)));
  const affected = pool.filter((u) => new Set(sets.map((s) => s.has(u.id))).size > 1);
  for (const unit of affected) unit.state = "disputa";
  current.dispute = { ...dispute, versions, status: "abierta", openedAt: dispute?.openedAt ?? at, unitIds: affected.map((u) => u.id) };
  const text = `Los registros de ${versions.map((v) => personName(data, v.by).split(" ")[0]).join(" y ")} no coinciden (${attemptDifferences(order, versions[0], next).join("; ")})`;
  order.history.push({ at, text });
  if (!quantities(order).shop) order.task = undefined;
  if (!server) return;
  for (const send of [...data.sends, ...data.receipts].filter((s) => s.batch === current.id && s.destination !== "panel")) {
    if (["revision", "en_cola", "error"].includes(send.status)) Object.assign(send, { heldStatus: send.status, status: "bloqueado" });
    send.history.push({ at, text: send.status === "enviado" ? "Ya había salido cuando se detectó la discrepancia" : "Bloqueado hasta decidir qué registro es correcto" });
  }
  data.alerts.unshift({ id: uid("al"), audience: "administracion", text: `${order.code}: ${text.charAt(0).toLowerCase()}${text.slice(1)}.`, at, orderId: order.id });
}

/** La oficina elige una versión. Las demás se conservan. */
export function decideDispute(data: PickupData, config: PickupConfig, input: { orderId: string; attemptId: string; chosen: number; by: string; reason: string }, at: string) {
  const order = data.orders.find((o) => o.id === input.orderId)!;
  const current = order.attempts.find((a) => a.id === input.attemptId);
  const dispute = current?.dispute;
  if (!current || dispute?.status !== "abierta" || !input.reason.trim()) return false;
  const version = structuredClone(dispute.versions[input.chosen]);
  const kept = !attemptDifferences(order, current, version).length;
  Object.assign(dispute, { status: "resuelta", chosen: input.chosen, resolvedBy: input.by, resolvedAt: at, reason: input.reason.trim() });

  for (const unit of order.units.filter((u) => u.state === "disputa" || (u.state === "transito" && u.attemptId === current.id))) unload(unit);
  const settled = order.units.filter((u) => u.attemptId === current.id);
  Object.assign(current, { reason: undefined, detail: undefined, stamp: undefined, signedLines: undefined, ...version, id: current.id, dispute, extras: version.extras });
  const picks = pickUnits(order, current, [...settled, ...order.units.filter((u) => u.state === "tienda")]);
  // Lo que ya llegó a destino es una prueba física: ninguna decisión lo devuelve a la tienda.
  load(order, current, picks.filter((p) => !settled.includes(p.unit)));
  current.unitIds = [...new Set([...settled.map((u) => u.id), ...current.unitIds])];
  order.history.push({ at, text: `${input.by} da por bueno el registro de ${personName(data, version.by)}: ${input.reason.trim()}` });
  afterMove(data, config, order, at, true, current.taskId, current.visitId);
  if (version.reason === "anulacion" && !order.cancellations.some((c) => c.status === "pendiente") && quantities(order).shop)
    openCancellation(data, order, { id: `can-${current.id}`, requester: version.evidence.receiver || "Persona de la tienda", reason: "Pedida durante la visita", detail: version.detail ?? "", by: personName(data, version.by), proof: cancellationProof(version) }, at);

  const sends = [...data.sends, ...data.receipts].filter((s) => s.batch === current.id);
  if (kept) {
    for (const send of sends.filter((s) => s.status === "bloqueado")) {
      send.status = send.heldStatus ?? "en_cola";
      send.history.push({ at, text: "Desbloqueado: se confirma el registro" });
    }
    return true;
  }
  for (const send of sends) {
    if (send.status === "bloqueado" || send.status === "sin_destinatario") send.status = "anulado";
    send.history.push({ at, text: "Sustituido por la decisión de la oficina" });
  }
  const closed = "Anulada: la oficina eligió otro registro";
  for (const item of [...data.runs, ...data.alerts, ...data.reports]) if (item.origin?.attemptId === current.id) item.closed ??= closed;
  for (const incident of data.incidents) if (incident.origin?.attemptId === current.id) incident.open = false;
  order.archivedAt = undefined;
  consequences(data, config, order, current, at, true);
  return true;
}

/* ---------- Consecuencias: expediente, copia de la tienda y reglas ---------- */

function consequences(data: PickupData, config: PickupConfig, order: Order, attempt: Attempt, at: string, rectified = false) {
  const files = attemptFiles(data, config, order, attempt);
  const shop = shopById(data, order.shopId);
  const sending = reviewFor(config.shared, () => attemptFacts(data, order, attempt));
  const prefix = rectified ? "Rectificación · " : "";
  createSends(data, config.shared, { stopId: order.id, batch: attempt.id, subject: `${prefix}${shop.name} · ${order.code}`, files, at, ...sending });
  // La copia de la tienda va aparte: solo su justificante, nunca el expediente.
  const copy = files.filter((f) => /_(justificante|constancia-visita)\.pdf$/.test(f));
  for (const channel of config.receipts.filter((c) => c === "correo" || c === "whatsapp")) {
    const recipient = channel === "correo" ? `${shop.name} · tienda@ejemplo.test` : `${shop.name} · ${shop.phone}`;
    data.receipts.unshift(newSend({ stopId: order.id, batch: attempt.id, destination: channel, recipient, subject: `${prefix}${receiptName(attempt)} · ${order.code}`, files: copy, at, review: false }));
  }
  runRules(data, config, order, attemptEvents(attempt), at, { attemptId: attempt.id }, files, `${shop.name}, ${order.code}: ${attemptTitle(attempt).toLowerCase()}${picksGoods(attempt) ? ` (${pickedText(order, attempt)})` : ""}`, sending);
}

/** Lo que cuenta para decidir si un expediente sale sin revisión. Las recogidas no llevan importe. */
export const attemptFacts = (data: PickupData, order: Order, attempt: Attempt): SendFacts => ({
  complete: attempt.outcome === "completa", damaged: attempt.lines.some((l) => l.qty > 0 && l.damaged), missingProofs: Boolean(attempt.evidence.exception), incident: data.incidents.some((i) => i.orderId === order.id && i.open),
});

const pickedText = (order: Order, attempt: Attempt) => attempt.lines.filter((l) => l.qty).map((l) => amount(l.qty, order.lines.find((x) => x.id === l.lineId)!.measure)).join(" y ");

export function attemptEvents(attempt: Attempt): Set<TriggerId> {
  const list: (TriggerId | false | undefined)[] = [
    attempt.outcome === "completa" && "recogida", attempt.outcome === "parcial" && "parcial", attempt.outcome === "no_recogida" && "no_recogida",
    attempt.outcome === "no_recogida" && (["ausente", "embalaje", "cerrado"] as const).find((r) => r === attempt.reason),
    picksGoods(attempt) && attempt.lines.some((l) => l.qty && l.damaged) && "danado", attempt.evidence.exception && "excepcion",
  ];
  return new Set(list.filter((x): x is TriggerId => Boolean(x)));
}

const matches = (rule: Rule, order: Order) =>
  rule.condition === "siempre" || (rule.condition === "intentos" ? failedAttempts(order).length >= Number(rule.value) : order.lines.some((l) => l.product.toLowerCase().includes(rule.value.trim().toLowerCase())));

export function runRules(data: PickupData, config: PickupConfig, order: Order, events: Set<TriggerId>, at: string, origin: RunOrigin | undefined, files: string[], summary: string, sending: ReturnType<typeof reviewFor> = { review: config.shared.review }) {
  for (const rule of config.rules.filter((r) => r.active && events.has(r.trigger) && matches(r, order))) {
    let done = "";
    if (rule.action === "archivar") {
      order.archivedAt = at;
      done = `documentación de ${order.code} archivada`;
    } else if (rule.action === "responsable" || rule.action === "trafico" || rule.action === "almacen") {
      data.alerts.unshift({ id: uid("al"), audience: rule.action, text: `${summary}.`, at, orderId: order.id, origin });
      done = "aviso creado";
    } else if (rule.action === "incidencia") {
      if (data.incidents.some((i) => i.orderId === order.id && i.open && i.title === triggers.find((t) => t.id === rule.trigger)!.label)) continue;
      data.incidents.unshift({ id: uid("inc"), orderId: order.id, title: triggers.find((t) => t.id === rule.trigger)!.label, detail: summary, by: "Regla automática", at, open: true, origin });
      done = "incidencia abierta";
    } else if (rule.action === "informe") {
      data.reports.unshift({ id: uid("rep"), title: `Informe de ${order.code}`, at, lines: [summary, `Pendiente en tienda: ${quantities(order).shop}`, `Intentos: ${order.attempts.length}`], origin });
      done = "informe generado";
    } else {
      if (config.shared.destinations.includes(rule.action)) {
        done = "ya es un destino habitual: no se envía dos veces";
      } else {
        const recipient = rule.action === "drive" ? "Carpeta compartida «Gestio»" : "ERP de la empresa (ficticio)";
        data.sends.unshift(newSend({ stopId: order.id, batch: origin?.attemptId ?? order.id, destination: rule.action, recipient, subject: `${shopById(data, order.shopId).name} · ${order.code}`, files, at, ...sending }) as Send);
        done = "envío creado";
      }
    }
    const text = `${triggers.find((t) => t.id === rule.trigger)!.label} → ${actions.find((a) => a.id === rule.action)!.label}: ${done}`;
    data.runs.unshift({ id: uid("run"), ruleId: rule.id, at, text, origin });
    data.log.unshift({ at, text });
  }
}

export const hasOpenDispute = (order: Order) => Boolean(openDispute(order));
