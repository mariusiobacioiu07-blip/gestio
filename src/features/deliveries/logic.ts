/** Reglas de negocio puras: estados, cantidades, requisitos, asignación y aplicación de operaciones. */
import { count, listed } from "../common/text";
import { isUnassigned, itemJornada, landing, place, stampOf, uses } from "./assign";
import { reviewFor, type SendFacts } from "./autosend";
import { applyMove, attemptNo, syncHeld } from "./custody";
import {
  actions, destinations, groupOf, outcomes, rejectReasons, triggers,
  type ActionId, type ConfirmLevel, type DeliveryConfig, type DestinationId, type FileKey, type RequirementId, type Rule, type TriggerId,
} from "./config";
import { classify, differences, isOpen, openDiscrepancies } from "./discrepancies";
import type { Data, Discrepancy, Doc, Evidence, LineResult, Operation, Origin, Outcome, Resolution, Send, Stop, Unit } from "./types";

export type StopStatus = "pendiente" | "reparto" | "completada" | "parcial" | "rechazada" | "no_realizada" | "discrepancia";
export const statusLabels: Record<StopStatus, string> = {
  pendiente: "Pendiente",
  reparto: "En reparto",
  completada: "Completada",
  parcial: "Parcial",
  rechazada: "Rechazada",
  no_realizada: "No realizada",
  discrepancia: "En discrepancia",
};

export function stopStatus(stop: Stop, today: string, unit: Unit): StopStatus {
  if (openDiscrepancies(stop).length) return "discrepancia";
  const done = stop.docs.map((d) => stop.resolutions[d.id]).filter(Boolean);
  if (done.length === 0) return stop.date === today && (stop.assigned[unit] || stop.org) ? "reparto" : "pendiente";
  if (done.length < stop.docs.length) return "reparto";
  if (done.every((r) => r.outcome === "completa")) return "completada";
  if (done.every((r) => r.outcome === "rechazada")) return "rechazada";
  if (done.every((r) => groupOf(r.outcome) === "fallida")) return "no_realizada";
  return "parcial";
}

/** Unidades de una visita. Siempre: total = entregadas + rechazadas + no entregadas + pendientes + en discrepancia. */
export function quantities(stop: Stop) {
  const sum = { total: 0, delivered: 0, rejected: 0, undelivered: 0, pending: 0, disputed: 0 };
  for (const doc of stop.docs) {
    const resolution = stop.resolutions[doc.id];
    const disputed = openDiscrepancies(stop).some((d) => d.docId === doc.id);
    for (const line of doc.lines) {
      sum.total += line.qty;
      if (disputed) sum.disputed += line.qty;
      else if (!resolution) sum.pending += line.qty;
      else {
        const result = resolution.lines.find((l) => l.lineId === line.id);
        const delivered = result?.delivered ?? 0;
        const rejected = result?.rejected ?? 0;
        sum.delivered += delivered;
        sum.rejected += rejected;
        sum.undelivered += line.qty - delivered - rejected;
      }
    }
  }
  return sum;
}

export const docAmount = (doc: Doc) => doc.lines.reduce((total, l) => total + l.qty * l.price, 0);
export const money = (value: number) => `${value.toLocaleString("es-ES")} €`;
export const time = (iso?: string) => (iso ? iso.slice(11, 16) : "—");
export const nowIso = (today: string) => {
  const now = new Date();
  return `${today}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:00`;
};
let counter = 0;
export const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter += 1)}`;

export const workerName = (data: Data, id?: string) => data.workers.find((w) => w.id === id)?.name ?? "—";
export const groupById = (data: Data, unit: Unit, id?: string) => data.groups[unit].find((g) => g.id === id);
/** Entrega creada con el envío rápido, sola o añadida a una visita abierta. */
export const hasQuickDoc = (stop: Stop) => stop.quick || stop.docs.some((d) => stop.resolutions[d.id]?.evidence.photos.includes("documento"));
export const shopOf = (data: Data, stop: Stop) => data.establishments.find((e) => e.id === stop.establishmentId)!;

/** La referencia con la que trabaja la empresa depende de lo que confirma. */
export const docRef = (doc: Doc, level: ConfirmLevel) => (level === "pedido" ? doc.orderRef : level === "albaran" ? doc.noteRef : doc.invoiceRef);
export const refWord = (level: ConfirmLevel) => (level === "pedido" ? "Pedido" : level === "albaran" ? "Albarán" : "Factura");

/** Documentos que se confirman juntos: los del mismo pedido o albarán, o uno por factura. */
export function docGroups(docs: Doc[], level: ConfirmLevel) {
  if (level !== "pedido" && level !== "albaran" && level !== "factura") return [docs];
  const groups = new Map<string, Doc[]>();
  for (const doc of docs) groups.set(docRef(doc, level), [...(groups.get(docRef(doc, level)) ?? []), doc]);
  return [...groups.values()];
}

/** Reparto por zona: cada zona tiene un grupo de referencia en cualquier criterio. */
export const zones = ["Centro", "Norte", "Sur", "Este"];
export function ruleGroup(data: Data, unit: Unit, zone: string) {
  const groups = data.groups[unit];
  const index = Math.max(0, zones.indexOf(zone));
  const own = groups.find((g) => g.zones?.includes(zone));
  if (own) return own;
  return groups[index % groups.length];
}

/* ---------- Requisitos y reglas ---------- */

const activeRules = (config: DeliveryConfig) => config.rules.filter((r) => r.active);

/** ¿Se cumple la condición de una regla para estos documentos? */
function matches(rule: Rule, amount: number, sector: string) {
  if (rule.condition === "importe_mayor") return amount > Number(rule.value || 0);
  if (rule.condition === "sector") return sector === rule.value;
  return true;
}

/** Sucesos que provoca un registro. Son los disparadores de las reglas. */
export function eventsFor(input: { outcomes: Outcome[]; rejected: boolean; damaged: boolean; signed: boolean; invoicePhoto: boolean }) {
  const events = new Set<TriggerId>();
  const confirmed = input.outcomes.some((o) => o === "completa" || o === "parcial");
  if (input.outcomes.every((o) => o === "completa")) events.add("completada");
  if (confirmed) {
    events.add("confirmada");
    events.add("importe");
    if (!input.signed) events.add("sin_firma");
  }
  if (input.outcomes.includes("parcial")) events.add("parcial");
  if (input.rejected) events.add("rechazado");
  if (input.damaged) events.add("danado");
  if (input.outcomes.includes("ausente")) events.add("ausente");
  if (input.invoicePhoto) events.add("foto_factura");
  return events;
}

/**
 * Requisitos que se aplican a una confirmación: los configurados para ese resultado más los
 * que añadan las reglas (bloqueo por falta de firma y exigencias adicionales).
 */
export function effectiveRequirements(config: DeliveryConfig, outcome: Outcome, amount: number, sector: string, found = { rejected: false, damaged: false }) {
  const group = groupOf(outcome);
  const result = { ...config.requirements[group] };
  const reasons: string[] = [];
  if (group === "fallida") return { modes: result, reasons };
  const events = eventsFor({ outcomes: [outcome], rejected: found.rejected || outcome === "rechazada", damaged: found.damaged, signed: false, invoicePhoto: false });
  for (const rule of activeRules(config)) {
    if (!events.has(rule.trigger) || !matches(rule, amount, sector)) continue;
    if (rule.action === "impedir" && result.firma !== "obligatorio") {
      result.firma = "obligatorio";
      reasons.push("Una regla impide confirmar sin firma.");
    }
    if (rule.action === "extra" && (result.firma !== "obligatorio" || result.receptor !== "obligatorio")) {
      result.firma = "obligatorio";
      result.receptor = "obligatorio";
      reasons.push(`Regla «${triggerLabel(rule)}»: se exigen firma y nombre del receptor.`);
    }
  }
  return { modes: result, reasons };
}

export function missingRequirements(config: DeliveryConfig, modes: Record<RequirementId, string>, evidence: Evidence, lineIds: string[]) {
  const has: Record<RequirementId, boolean> = {
    foto_albaran: evidence.photos.includes("albaran"),
    foto_factura: evidence.photos.includes("factura"),
    foto_mercancia: evidence.photos.includes("mercancia"),
    varias_fotos: evidence.photos.length >= 2,
    firma: Boolean(evidence.signature),
    receptor: Boolean(evidence.receiver?.trim()),
    pin: evidence.pin === "1234",
    escaneo_productos: lineIds.every((id) => evidence.scannedLines.includes(id)),
    escaneo_documentos: Boolean(evidence.docScanned),
    reconocimiento: Boolean(evidence.recognized),
    fecha_hora: true,
    ubicacion: Boolean(evidence.location),
    observaciones: Boolean(evidence.notes?.trim()),
    campos: config.customFields.every((f) => evidence.custom[f]?.trim()),
  };
  return (Object.keys(has) as RequirementId[]).filter((id) => modes[id] === "obligatorio" && !has[id]);
}

/** Resultado real de un documento según las unidades entregadas y rechazadas. */
export function outcomeFromLines(doc: Doc, lines: LineResult[], chosen: Outcome): Outcome {
  if (groupOf(chosen) === "fallida") return chosen;
  const delivered = lines.reduce((n, l) => n + l.delivered, 0);
  const total = doc.lines.reduce((n, l) => n + l.qty, 0);
  if (delivered === total) return "completa";
  return delivered === 0 ? "rechazada" : "parcial";
}

/* ---------- Archivos ---------- */

export type FileKind = "registro" | "albaran" | "factura" | "mercancia" | "extra" | "documento" | "firma" | "escaneo" | "rechazo" | "incidencia";
export type FileItem = { id: string; name: string; kind: FileKind; batch: string; invoices: string; operation: string; by: string; at: string; signature?: string; note?: string };

export const slug = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const unique = (list: string[]) => [...new Set(list)].join("+");
const photoSlugs = { albaran: "albaran-firmado", factura: "factura", mercancia: "mercancia", extra: "foto-adicional", documento: "documento" } as const;

function operationName(list: Outcome[]) {
  if (list.every((o) => o === "rechazada")) return "rechazo";
  if (list.some((o) => o === "parcial" || o === "rechazada")) return "entrega parcial";
  return list.some((o) => groupOf(o) === "fallida") ? "no entregada" : "entrega completa";
}

type FileRecord = { batch: string; docs: Doc[]; list: Resolution[]; suffix?: string; note?: string; operation?: string };

/** Archivos que genera una visita, cada uno nombrado según lo que contiene y, si hay varios autores, por quién. */
export function stopFiles(data: Data, config: DeliveryConfig, stop: Stop): FileItem[] {
  const files: FileItem[] = [];
  const push = (file: Omit<FileItem, "id">) => {
    const dot = file.name.lastIndexOf(".");
    let name = file.name;
    for (let n = 2; files.some((f) => f.name === name); n += 1) name = `${file.name.slice(0, dot)}-${n}${file.name.slice(dot)}`;
    files.push({ ...file, name, id: `${file.batch}-${files.length}` });
  };

  const addRecord = ({ batch, docs, list, suffix, note, operation }: FileRecord) => {
    const { evidence, by, at } = list[0];
    // Los nombres no cambian si después se modifica la configuración.
    const level = list[0].stamp?.level ?? config.confirmLevel;
    const refs = unique(docs.map((d) => docRef(d, level)));
    const end = suffix ? `_${suffix}` : "";
    const common = { batch, by, at, note, invoices: unique(docs.map((d) => d.invoiceRef)), operation: operation ?? operationName(list.map((r) => r.outcome)) };
    const add = (kind: FileKind, base: string, extension: string, signature?: string) => push({ ...common, kind, signature, name: `${base}${end}.${extension}` });

    add("registro", `${refs}_registro-entrega`, "pdf");
    for (const kind of Object.keys(photoSlugs) as (keyof typeof photoSlugs)[]) {
      const count = evidence.photos.filter((p) => p === kind).length;
      for (let i = 1; i <= count; i += 1) add(kind, `${refs}_${photoSlugs[kind]}${count > 1 ? `-${i}` : ""}`, "jpg");
    }
    // Con una firma por documento, cada una se guarda con el suyo.
    const signed = new Map(list.filter((r) => r.evidence.signature).map((r) => [r.evidence.covers ? unique(r.evidence.covers) : refs, r.evidence.signature!]));
    for (const [ref, signature] of signed) add("firma", `${ref}_firma-receptor`, "png", signature);
    if (evidence.docScanned) add("escaneo", `${refs}_documento-escaneado`, "pdf");
    docs.forEach((doc, i) => {
      for (const result of list[i].lines.filter((l) => l.photo && !l.rejected && l.condition === "desperfecto"))
        add("rechazo", `${docRef(doc, level)}_desperfecto-${slug(doc.lines.find((l) => l.id === result.lineId)!.name)}`, "jpg");
      for (const result of list[i].lines.filter((l) => l.photo && l.rejected > 0))
        add("rechazo", `${docRef(doc, level)}_rechazo-${slug(doc.lines.find((l) => l.id === result.lineId)!.name)}`, "jpg");
    });
  };

  const group = (entries: { key: string; doc: Doc; resolution: Resolution }[]) => {
    const map = new Map<string, { docs: Doc[]; list: Resolution[] }>();
    for (const { key, doc, resolution } of entries) {
      const item = map.get(key) ?? { docs: [], list: [] };
      item.docs.push(doc);
      item.list.push(resolution);
      map.set(key, item);
    }
    return map;
  };

  const current = stop.docs.flatMap((doc) => (stop.resolutions[doc.id] ? [{ key: stop.resolutions[doc.id].batch, doc, resolution: stop.resolutions[doc.id] }] : []));
  for (const [batch, record] of group(current)) {
    addRecord({ batch, ...record });
    const extras = record.docs.flatMap((doc, i) => (record.list[i].extras ?? []).map((resolution) => ({ key: resolution.batch, doc, resolution })));
    for (const [, extra] of group(extras)) addRecord({ batch, ...extra, suffix: slug(workerName(data, extra.list[0].by)), note: "Registro adicional" });
  }
  // Un intento anterior conserva sus archivos con el número que le tocó.
  const past = (stop.attempts ?? []).flatMap((resolution) => { const doc = stop.docs.find((d) => d.id === resolution.docId); return doc ? [{ key: `${resolution.batch}|${resolution.attempt ?? 0}`, doc, resolution }] : []; });
  for (const [key, record] of group(past)) {
    const [batch, number] = key.split("|");
    addRecord({ batch, ...record, suffix: `intento-${Number(number) + 1}`, note: `Intento ${Number(number) + 1}` });
    for (const [, extra] of group(record.docs.flatMap((doc, i) => (record.list[i].extras ?? []).map((resolution) => ({ key: resolution.batch, doc, resolution })))))
      addRecord({ batch, ...extra, suffix: `intento-${Number(number) + 1}_${slug(workerName(data, extra.list[0].by))}`, note: `Intento ${Number(number) + 1} · registro adicional` });
  }
  // Las versiones que no están vigentes también se conservan.
  for (const item of stop.discrepancies ?? []) {
    const doc = stop.docs.find((d) => d.id === item.docId)!;
    item.versions.forEach((version, i) => {
      if (i === (item.chosen ?? 0)) return;
      const label = isOpen(item) ? "version-en-discrepancia" : "version-descartada";
      for (const r of [version, ...(version.extras ?? [])])
        addRecord({ batch: item.id, docs: [doc], list: [r], suffix: `${label}_${slug(workerName(data, r.by))}`, note: isOpen(item) ? "Versión en discrepancia" : "Versión descartada", operation: isOpen(item) ? "en discrepancia" : "versión descartada" });
    });
  }
  for (const incident of data.incidents.filter((i) => i.stopId === stop.id)) {
    const base = `${docRef(stop.docs[0], config.confirmLevel)}_incidencia-${slug(incident.title)}`;
    const common = { batch: incident.id, kind: "incidencia" as const, operation: "incidencia", invoices: stop.docs[0].invoiceRef };
    if (incident.photo) push({ ...common, by: incident.by, at: incident.at, name: `${base}.jpg` });
    for (const extra of (incident.extras ?? []).filter((x) => x.photo)) push({ ...common, by: extra.by, at: extra.at, note: "Registro adicional", name: `${base}_${slug(workerName(data, extra.by))}.jpg` });
  }
  return files;
}

const segment = (text: string) => text.replace(/[\/\\]/g, "-");

export function folderPath(config: DeliveryConfig, values: Record<FileKey, string>, name: string) {
  return [...config.fileBy.map((key) => segment(values[key])), name].join(" / ");
}

/** Ruta completa de un archivo con las carpetas en el orden que eligió la empresa. */
export function filePath(data: Data, config: DeliveryConfig, stop: Stop, file: FileItem) {
  const stamp = [...Object.values(stop.resolutions), ...(stop.attempts ?? [])].find((r) => r.batch === file.batch)?.stamp;
  const planned = itemJornada(data, config, stop)?.vehicleId;
  const vehicleId = stamp?.vehicleId ?? planned ?? data.workers.find((w) => w.id === file.by)?.vehicleId;
  return folderPath(config, {
    fecha: file.at.slice(0, 10),
    trabajador: workerName(data, file.by),
    vehiculo: data.vehicles.find((v) => v.id === vehicleId)?.name ?? "Sin vehículo",
    cliente: shopOf(data, stop).name,
    factura: file.invoices,
    operacion: file.operation,
  }, file.name);
}

/* ---------- Envíos simulados ---------- */

const fixedRecipients: Partial<Record<DestinationId, string>> = {
  panel: "Oficina (panel de Gestio)",
  drive: "Carpeta compartida «Gestio»",
  onedrive: "Carpeta de empresa «Gestio»",
  dropbox: "Carpeta de equipo «Gestio»",
  erp: "ERP de la empresa (ficticio)",
  servidor: "sftp://servidor.ejemplo.test/entregas",
  api: "https://api.ejemplo.test/entregas",
  webhooks: "https://hooks.ejemplo.test/gestio",
};

export function recipientsFor(config: DeliveryConfig, destination: DestinationId) {
  if (destination !== "correo" && destination !== "whatsapp") return [fixedRecipients[destination]!];
  return config.recipients.filter((r) => r.channel === destination).map((r) => `${r.department} · ${r.value}`);
}

export const destinationName = (id: string) => destinations.find((d) => d.id === id)?.label ?? id;

export type SendInput = { stopId?: string; batch: string; destination: DestinationId; recipient: string; subject: string; files: string[]; at: string; review: boolean; /** Por qué espera o por qué sale solo. */ note?: string; origin?: Origin; stopIds?: string[] };

export function newSend({ review, note, ...input }: SendInput): Send {
  // El panel es donde se revisa: lo recibe siempre.
  const status = input.destination === "panel" ? "enviado" : review ? "revision" : "en_cola";
  const text = status === "enviado" ? "Recibido en el panel" : note ? note : status === "revision" ? "Pendiente de revisión en el panel" : "En cola de envío";
  return { ...input, id: uid("send"), status, history: [{ at: input.at, text }] };
}

export function createSends(data: Pick<Data, "sends">, config: DeliveryConfig, input: Omit<SendInput, "destination" | "recipient">) {
  for (const destination of config.destinations) {
    const list = recipientsFor(config, destination);
    if (!list.length)
      data.sends.unshift({ ...newSend({ ...input, destination, recipient: "Sin destinatario configurado" }), status: "sin_destinatario", history: [{ at: input.at, text: "No se envía: falta configurar un destinatario" }] });
    for (const recipient of list) data.sends.unshift(newSend({ ...input, destination, recipient }));
  }
}

export type DocStatus = "sin_envios" | "bloqueada" | "revision" | "enviando" | "error" | "enviada";
export const docStatusLabels: Record<DocStatus, string> = { sin_envios: "Sin envíos", bloqueada: "Bloqueada", revision: "Por revisar", enviando: "Enviando", error: "Con errores", enviada: "Enviada" };
export function docStatus(data: Data, stopId: string): DocStatus {
  const states = data.sends.filter((s) => s.stopId === stopId && s.status !== "anulado").map((s) => s.status);
  if (!states.length) return "sin_envios";
  if (states.includes("bloqueado")) return "bloqueada";
  if (states.includes("revision")) return "revision";
  if (states.includes("error") || states.includes("sin_destinatario")) return "error";
  return states.includes("en_cola") ? "enviando" : "enviada";
}

/* ---------- Consecuencias de las reglas ---------- */

export const actionLabel = (rule: Rule) => actions.find((a) => a.id === rule.action)!.label;
export const triggerLabel = (rule: Rule) => triggers.find((t) => t.id === rule.trigger)!.label;
const alertAudiences: Partial<Record<ActionId, "almacen" | "trafico" | "responsable">> = { almacen: "almacen", trafico: "trafico", responsable: "responsable" };

function record(data: Data, rule: Rule, at: string, consequence: string, origin?: Origin) {
  const text = `${triggerLabel(rule)} → ${actionLabel(rule)}: ${consequence}`;
  data.runs.unshift({ id: uid("run"), ruleId: rule.id, at, text, origin });
  data.log.unshift({ id: uid("log"), at, text });
}

const allEvidence = (r: Resolution) => [r.evidence, ...(r.extras ?? []).map((x) => x.evidence)];

/** Sucesos de los documentos vigentes de un lote, contando las pruebas de todos sus autores. */
function batchEvents(stop: Stop, batch: string) {
  const list = stop.docs.map((d) => stop.resolutions[d.id]).filter((r) => r?.batch === batch);
  const rejected = list.flatMap((r) => r.lines.filter((l) => l.rejected > 0));
  if (!list.length) return new Set<TriggerId>();
  return eventsFor({
    outcomes: list.map((r) => r.outcome),
    rejected: rejected.length > 0 || list.some((r) => r.outcome === "rechazada"),
    damaged: rejected.some((l) => l.reason === "danado") || list.some((r) => r.lines.some((l) => l.condition === "desperfecto")),
    signed: list.some((r) => allEvidence(r).some((e) => e.signature)),
    invoicePhoto: list.some((r) => allEvidence(r).some((e) => e.photos.includes("factura"))),
  });
}

/** Lo que cuenta para decidir si un registro sale sin revisión. */
export function batchFacts(data: Data, config: DeliveryConfig, stop: Stop, batch: string): SendFacts {
  const docs = stop.docs.filter((d) => stop.resolutions[d.id]?.batch === batch);
  const list = docs.map((d) => stop.resolutions[d.id]);
  const events = batchEvents(stop, batch);
  const amount = docs.reduce((n, d) => n + docAmount(d), 0);
  return {
    complete: list.every((r) => r.outcome === "completa"), damaged: events.has("danado"), amount,
    missingProofs: list.some((r, i) => missingRequirements(config, effectiveRequirements(config, r.outcome, amount, shopOf(data, stop).sector).modes, r.evidence, docs[i].lines.map((l) => l.id)).length > 0),
    incident: data.incidents.some((x) => x.stopId === stop.id && x.open),
  };
}

const receiptSubject = "Justificante para el cliente";

/** Ejecuta las reglas en el lado de la empresa, una vez recibido un lote de documentos. */
function runRules(data: Data, config: DeliveryConfig, stop: Stop, batch: string, files: string[], at: string, options: { sending?: ReturnType<typeof reviewFor>;  only?: Set<TriggerId>; rectified?: boolean } = {}) {
  const shop = shopOf(data, stop);
  const docs = stop.docs.filter((d) => stop.resolutions[d.id]?.batch === batch);
  const resolutions: Resolution[] = docs.map((d) => stop.resolutions[d.id]);
  const refs = unique(docs.map((d) => docRef(d, config.confirmLevel)));
  const amount = docs.reduce((n, d) => n + docAmount(d), 0);
  const rejected = resolutions.flatMap((r) => r.lines.filter((l) => l.rejected > 0).map((l) => ({ r, l })));
  const units = rejected.reduce((n, { l }) => n + l.rejected, 0);
  const sending = options.sending ?? reviewFor(config, () => batchFacts(data, config, stop, batch));
  const events = batchEvents(stop, batch);
  const summary = units ? `${shop.name}: ${count(units, "unidad rechazada", "unidades rechazadas")}` : `${shop.name}: ${outcomes[resolutions[0].outcome].toLowerCase()}`;

  for (const rule of activeRules(config)) {
    // Bloquear la confirmación sin firma deja rastro cuando la firma llega: es lo que la regla ha forzado.
    const applies = rule.action === "impedir" ? events.has("confirmada") && !events.has("sin_firma") : events.has(rule.trigger);
    if (options.only && !options.only.has(rule.trigger)) continue;
    if (!applies || !matches(rule, amount, shop.sector)) continue;
    const action = rule.action;
    const origin: Origin = { batch, trigger: action === "impedir" ? "confirmada" : rule.trigger };
    const audience = alertAudiences[action];
    if (audience) {
      data.alerts.unshift({ id: uid("al"), audience, text: `${summary}.`, at, origin });
      record(data, rule, at, summary, origin);
    } else if (action === "archivar") {
      stop.archivedAt = at;
      record(data, rule, at, `documentación de ${refs} archivada`, origin);
    } else if (action === "justificante") {
      data.sends.unshift(newSend({ stopId: stop.id, batch, destination: "correo", recipient: `Cliente · ${shop.name}`, subject: options.rectified ? "Justificante rectificado para el cliente" : receiptSubject, files: [`${refs}_justificante.pdf`], at, ...sending, origin }));
      record(data, rule, at, `justificante de ${refs} para ${shop.name}`, origin);
    } else if (action === "devolucion") {
      // Si el cliente no estaba, vuelve todo lo que no se ha entregado.
      const back =
        rule.trigger === "ausente"
          ? resolutions.filter((r) => r.outcome === "ausente").flatMap((r) => r.lines.map((l) => ({ r, l, qty: docs.find((d) => d.id === r.docId)!.lines.find((x) => x.id === l.lineId)!.qty })))
          : rejected.map(({ r, l }) => ({ r, l, qty: l.rejected }));
      let total = 0;
      for (const { r, l, qty } of back) {
        const line = docs.find((d) => d.id === r.docId)!.lines.find((x) => x.id === l.lineId)!;
        // Lo que ya ha vuelto no vuelve a generarse: solo se añade la diferencia.
        const known = data.returns.filter((x) => x.docId === r.docId && x.lineId === line.id && !x.past);
        const missing = qty - known.reduce((n, x) => n + x.qty, 0);
        total += qty;
        if (missing > 0)
          data.returns.push({ id: `ret-${line.id}${data.returns.some((x) => x.lineId === line.id) ? `-${data.returns.filter((x) => x.lineId === line.id).length + 1}` : ""}`, lineId: line.id, stopId: stop.id, docId: r.docId, product: line.name, ref: line.ref, qty: missing, reason: l.reason ?? "otro", note: l.note ?? (rule.trigger === "ausente" ? "Cliente ausente" : undefined), photo: l.photo, status: "transito" });
      }
      record(data, rule, at, `${count(total, "unidad pendiente", "unidades pendientes")} de volver al almacén`, origin);
    } else if (action === "incidencia") {
      const title = triggerLabel(rule);
      const exists = data.incidents.some((i) => i.stopId === stop.id && i.title === title && i.open);
      const reason = rejected[0]?.l.reason;
      if (!exists) data.incidents.unshift({ id: uid("inc"), stopId: stop.id, title, detail: reason ? rejectReasons[reason] : "Abierta automáticamente por una regla.", by: resolutions[0].by, at, open: true, origin });
      record(data, rule, at, exists ? `ya había una incidencia abierta en ${shop.name}` : `incidencia abierta en ${shop.name}`, origin);
    } else if (action === "informe") {
      data.reports.unshift({
        id: uid("rep"), at, origin, title: `Informe de ${shop.name}`,
        lines: [`Regla: ${triggerLabel(rule)}`, `Documentos: ${refs}`, ...docs.map((d) => `${d.invoiceRef}: ${outcomes[stop.resolutions[d.id].outcome]}`), `Unidades rechazadas: ${units}`],
      });
      record(data, rule, at, `informe generado de ${shop.name}`, origin);
    } else if (action === "drive" || action === "erp") {
      const existing = data.sends.find((s) => s.stopId === stop.id && s.batch === batch && s.destination === action);
      if (existing) existing.history.push({ at, text: `Confirmado por la regla «${triggerLabel(rule)}»` });
      else data.sends.unshift(newSend({ stopId: stop.id, batch, destination: action, recipient: fixedRecipients[action]!, subject: `Regla: ${actionLabel(rule)}`, files, at, ...sending, origin }));
      record(data, rule, at, `${refs} hacia ${destinationName(action)}`, origin);
    } else {
      record(data, rule, at, action === "impedir" ? `la confirmación de ${refs} ha exigido firma` : `${refs} se ha confirmado con firma y receptor obligatorios`, origin);
    }
  }
}

/** Reglas de fin de jornada, sobre todas las visitas del grupo. */
function runDayRules(data: Data, config: DeliveryConfig, unit: Unit, groupId: string, at: string) {
  const group = groupById(data, unit, groupId)!;
  const mine = data.stops.filter((s) => s.assigned[unit] === groupId && (!config.planByDate || s.date === data.today));
  const done = mine.filter((s) => s.docs.every((d) => s.resolutions[d.id])).length;
  const stopIds = mine.map((s) => s.id);
  const disputed = mine.some((s) => openDiscrepancies(s).length);
  const summary = `${group.name}: ${done} de ${count(mine.length, "visita resuelta", "visitas resueltas")}`;
  for (const rule of activeRules(config).filter((r) => r.trigger === "fin_jornada")) {
    const action = rule.action;
    const audience = alertAudiences[action];
    if (audience) data.alerts.unshift({ id: uid("al"), audience, text: `${summary}.`, at });
    else if (action === "informe")
      data.reports.unshift({ id: uid("rep"), at, stopIds, title: `Informe de jornada · ${group.name}`, lines: [summary, ...mine.map((s) => `${shopOf(data, s).name}: ${statusLabels[stopStatus(s, data.today, unit)]}`)] });
    else if (action === "archivar") {
      for (const stop of mine) if (Object.keys(stop.resolutions).length && !openDiscrepancies(stop).length) stop.archivedAt = at;
    } else if (action === "drive" || action === "erp")
      data.sends.unshift(newSend({ batch: `dia-${groupId}`, destination: action, recipient: fixedRecipients[action]!, subject: `Regla: ${actionLabel(rule)}`, files: [`${slug(group.name)}_resumen-jornada.pdf`], at, review: false, stopIds }));
    record(data, rule, at, summary);
  }
  if (disputed) for (const send of data.sends.filter((s) => s.batch === `dia-${groupId}`)) hold(send, at, "Bloqueado: la jornada tiene una discrepancia sin resolver");
}

/* ---------- Registros dobles y discrepancias ---------- */

function hold(send: Send, at: string, text: string) {
  if (!["revision", "en_cola", "error"].includes(send.status)) return;
  send.heldStatus = send.status;
  send.status = "bloqueado";
  send.history.push({ at, text });
}

function release(send: Send, at: string, text: string) {
  send.status = send.heldStatus ?? "en_cola";
  send.heldStatus = undefined;
  send.history.push({ at, text });
}

const batchFiles = (data: Data, config: DeliveryConfig, stop: Stop, batch: string) => stopFiles(data, config, stop).filter((f) => f.batch === batch).map((f) => filePath(data, config, stop, f));
const batchRefs = (config: DeliveryConfig, stop: Stop, batch: string) => unique(stop.docs.filter((d) => stop.resolutions[d.id]?.batch === batch).map((d) => docRef(d, config.confirmLevel)));

/** Añade pruebas nuevas a los envíos que aún no han salido. Lo ya enviado no se repite. */
function attachFiles(sends: Send[], files: string[], at: string, author: string) {
  for (const send of sends) {
    const fresh = files.filter((f) => !send.files.includes(f));
    if (!fresh.length || send.status === "anulado" || send.origin?.trigger && send.subject.startsWith("Justificante")) continue;
    if (send.status === "enviado" && send.destination !== "panel") send.history.push({ at, text: `Pruebas adicionales de ${author} guardadas en el archivo; no se reenvía` });
    else {
      send.files.push(...fresh);
      send.history.push({ at, text: `Se añaden ${count(fresh.length, "archivo")} de ${author}` });
    }
  }
}

/** Otro registro de un documento que ya tenía uno: suma pruebas o abre una discrepancia. */
function recordAgain(data: Data, config: DeliveryConfig, stop: Stop, next: Resolution, server: boolean, at: string) {
  const kind = classify(stop, next);
  if (kind === "repetido") return;
  const doc = stop.docs.find((d) => d.id === next.docId)!;
  const current = stop.resolutions[doc.id];
  const author = workerName(data, next.by);
  const list = (stop.discrepancies ??= []);
  const pending = list.find((d) => d.docId === doc.id && isOpen(d));
  const same = (r: Resolution) => !differences(doc, r, next).length;

  if (kind !== "contradice") {
    const before = batchEvents(stop, current.batch);
    const targets = [current, ...list.filter((d) => d.docId === doc.id && !d.past && (isOpen(d) || kind === "descartada")).flatMap((d) => d.versions)].filter(same);
    for (const target of targets) (target.extras ??= []).push(structuredClone(next));
    const text = kind === "descartada" ? `${doc.invoiceRef}: ${author} coincide con una versión ya descartada; se conserva sin reabrir` : `${doc.invoiceRef}: ${author} registra lo mismo; se conservan sus pruebas sin sumar cantidades`;
    stop.history.push({ at, text });
    pending?.history.push({ at, text });
    if (!server || !same(current)) return;
    const files = batchFiles(data, config, stop, current.batch);
    attachFiles(data.sends.filter((s) => s.stopId === stop.id && s.batch === current.batch), files, at, author);
    // Una prueba nueva puede activar una regla que el primer registro no activó.
    const only = new Set([...batchEvents(stop, current.batch)].filter((e) => !before.has(e)));
    if (only.size && !pending) runRules(data, config, stop, current.batch, files, at, { only });
    return;
  }

  const first = workerName(data, current.by);
  if (pending) {
    pending.versions.push(structuredClone(next));
    pending.history.push({ at, text: `${author} aporta otra versión distinta` });
    stop.history.push({ at, text: `${doc.invoiceRef}: ${author} aporta otra versión distinta` });
    return;
  }
  const item: Discrepancy = {
    id: `disc-${doc.id}-${list.filter((d) => d.docId === doc.id).length + 1}`, docId: doc.id, versions: [structuredClone(current), structuredClone(next)],
    status: "abierta", openedAt: at, archivedAt: stop.archivedAt,
    history: [{ at, text: `Los registros de ${first} y ${author} no coinciden (${differences(doc, current, next).join("; ")})` }],
  };
  list.push(item);
  stop.archivedAt = undefined;
  stop.history.push({ at, text: `${doc.invoiceRef}: discrepancia entre ${first} y ${author}` });
  if (!server) return;
  const affected = data.sends.filter((s) => (s.stopId === stop.id && s.batch === current.batch) || s.stopIds?.includes(stop.id));
  for (const send of affected.filter((s) => s.destination !== "panel")) {
    if (send.status === "enviado") send.history.push({ at, text: "Ya se había enviado cuando se detectó la discrepancia" });
    hold(send, at, `Bloqueado por la discrepancia de ${doc.invoiceRef}`);
  }
  item.history.push({ at, text: `${count(affected.filter((s) => s.status === "bloqueado").length, "envío bloqueado", "envíos bloqueados")}; mercancía y estadísticas en espera` });
  const text = `${shopOf(data, stop).name}, ${doc.invoiceRef}: los registros de ${first} y ${author} no coinciden.`;
  data.alerts.unshift({ id: uid("al"), audience: "administracion", text, at, discrepancyId: item.id });
  data.log.unshift({ id: uid("log"), at, text: `Discrepancia. ${text}` });
}

/** Traslada la decisión a envíos, mercancía y consecuencias automáticas, una sola vez. */
function applyDecision(data: Data, config: DeliveryConfig, stop: Stop, batch: string, at: string) {
  const items = (stop.discrepancies ?? []).filter((d) => !d.applied && d.versions[0].batch === batch);
  if (items.some(isOpen)) return;
  const changed = items.filter((d) => d.chosen !== 0);
  const rest = batchEvents(stop, batch);
  const remains = stop.docs.some((d) => stop.resolutions[d.id]?.batch === batch);
  const sends = data.sends.filter((s) => s.stopId === stop.id && s.batch === batch);
  const rectified = sends.some((s) => s.destination !== "panel" && s.status === "enviado");
  const files = batchFiles(data, config, stop, batch);
  const refs = batchRefs(config, stop, batch);
  for (const send of sends.filter((s) => s.status === "bloqueado" || (!remains && s.status === "sin_destinatario"))) {
    if (!remains || (send.origin && !rest.has(send.origin.trigger as TriggerId))) {
      send.status = "anulado";
      send.heldStatus = undefined;
      send.history.push({ at, text: "Anulado: la versión validada es otra" });
      continue;
    }
    send.files = send.subject.startsWith("Justificante") ? [`${refs}_justificante.pdf`] : files;
    if (!send.origin) send.subject = `${shopOf(data, stop).name} · ${refs}`;
    release(send, at, "Desbloqueado: discrepancia resuelta");
  }
  if (remains) stop.archivedAt ??= items.find((d) => d.archivedAt)?.archivedAt;

  if (changed.length) {
    const closed = "Anulado al resolver la discrepancia";
    const outdated = (x: { origin?: Origin }) => x.origin?.batch === batch && !rest.has(x.origin.trigger as TriggerId);
    for (const x of [...data.alerts, ...data.runs, ...data.reports].filter(outdated)) x.closed = closed;
    for (const x of data.incidents.filter((i) => i.open && outdated(i))) Object.assign(x, { open: false, detail: `${x.detail} ${closed}.` });
    const docIds = changed.map((d) => d.docId);
    data.returns = data.returns.filter((r) => !(docIds.includes(r.docId) && r.status === "transito"));
    for (const next of new Set(docIds.map((id) => stop.resolutions[id].batch))) {
      const own = batchFiles(data, config, stop, next);
      createSends(data, config, { stopId: stop.id, batch: next, subject: `${rectified ? "Rectificación · " : ""}${shopOf(data, stop).name} · ${batchRefs(config, stop, next)}`, files: own, at, ...(config.quickOnly ? { review: false } : reviewFor(config, () => batchFacts(data, config, stop, next))) });
      runRules(data, config, stop, next, own, at, { rectified });
    }
    // Lo recibido en almacén es un hecho físico: no se borra, se avisa.
    for (const id of docIds)
      for (const line of stop.docs.find((d) => d.id === id)!.lines) {
        const received = data.returns.filter((r) => !r.past && r.docId === id && r.lineId === line.id && r.status === "recibido").reduce((n, r) => n + r.qty, 0);
        const expected = line.qty - (stop.resolutions[id].lines.find((l) => l.lineId === line.id)?.delivered ?? 0);
        if (received > expected) data.alerts.unshift({ id: uid("al"), audience: "almacen", text: `Revisar ${line.name}: se recibieron ${received} y la versión validada solo devuelve ${expected}.`, at });
      }
  }
  for (const item of items) item.applied = true;

  // Resúmenes de jornada que incluyen esta visita.
  for (const send of data.sends.filter((s) => s.stopIds?.includes(stop.id))) {
    const waiting = data.stops.some((s) => send.stopIds!.includes(s.id) && (s.discrepancies ?? []).some((d) => !d.applied));
    if (send.status === "bloqueado" && !waiting) release(send, at, "Desbloqueado: discrepancias de la jornada resueltas");
    else if (send.status === "enviado" && changed.length) data.sends.unshift({ ...newSend({ ...send, destination: send.destination as DestinationId, subject: `Rectificación · ${send.subject.replace("Rectificación · ", "")}`, at, review: false }), stopIds: undefined });
  }
  for (const report of data.reports.filter((r) => r.stopIds?.includes(stop.id)))
    report.lines.push(`Discrepancia resuelta a las ${time(at)} · ${shopOf(data, stop).name}: ${statusLabels[stopStatus(stop, data.today, config.assignBy)]}`);
}

/** Un responsable decide qué versión es la correcta. */
export function resolveDiscrepancy(source: Data, config: DeliveryConfig, input: { stopId: string; id: string; chosen: number; by: string; reason: string }, at: string): Data {
  const data: Data = structuredClone(source);
  const stop = data.stops.find((s) => s.id === input.stopId);
  const item = stop?.discrepancies?.find((d) => d.id === input.id);
  if (!stop || !item || !isOpen(item) || !item.versions[input.chosen] || !input.by || !input.reason.trim()) return source;
  const doc = stop.docs.find((d) => d.id === item.docId)!;
  const winner = item.versions[input.chosen];
  const batch = item.versions[0].batch;
  Object.assign(item, { status: "resuelta", chosen: input.chosen, resolvedBy: input.by, resolvedAt: at, reason: input.reason.trim() });
  // La versión nueva estrena lote: así sus archivos y envíos no se mezclan con los anteriores.
  if (input.chosen !== 0) stop.resolutions[doc.id] = { ...structuredClone(winner), batch: `rev-${batch}-${winner.batch}` };
  const text = `${input.by} valida la versión de ${workerName(data, winner.by)}: ${outcomes[winner.outcome].toLowerCase()}. Motivo: ${input.reason.trim()}`;
  item.history.push({ at, text });
  stop.history.push({ at, text: `${doc.invoiceRef}: discrepancia resuelta. ${text}` });
  data.log.unshift({ id: uid("log"), at, text: `Discrepancia resuelta en ${doc.invoiceRef}. ${text}` });
  for (const alert of data.alerts.filter((a) => a.discrepancyId === item.id)) alert.closed = `Resuelta por ${input.by}`;
  applyDecision(data, config, stop, batch, at);
  syncHeld(data, config, stop, at);
  item.history.push({
    at,
    text: !item.applied ? "Los envíos siguen bloqueados: otro documento del mismo registro tiene una discrepancia abierta"
      : input.chosen === 0 ? "Se mantienen las cantidades y se desbloquean los envíos"
      : "Cantidades, devoluciones y envíos actualizados con la versión validada",
  });
  return data;
}

/* ---------- Operaciones del móvil ---------- */

/** Visita todavía abierta a ese establecimiento en esa fecha: a ella se suman sus nuevas facturas. */
export function openVisit(data: Data, unit: Unit, establishmentId: string, date: string, groupId?: string, except?: string) {
  const open = data.stops.filter((s) => s.id !== except && !s.quick && s.establishmentId === establishmentId && s.date === date && !s.docs.every((d) => s.resolutions[d.id]));
  // Sin grupo indicado vale cualquiera; con grupo, ese o una todavía sin asignar.
  return groupId ? (open.find((s) => !s.org && s.assigned[unit] === groupId) ?? open.find((s) => !s.org && !s.assigned[unit])) : open[0];
}

export const dayKey = (data: Data, unit: Unit, groupId: string) => `fin-${unit}-${groupId}-${data.today}`;
const invoiceTaken = (data: Data, ref: string) => data.stops.some((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === ref.toLowerCase()));

/**
 * Un envío rápido de una factura que ya existe es otro registro de ese documento, no otra entrega.
 */
function normalize(data: Data, op: Operation): Operation {
  if (op.type !== "add") return op;
  const [doc] = op.stop.docs;
  const record = op.stop.resolutions[doc.id];
  const stop = data.stops.find((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === doc.invoiceRef.toLowerCase()));
  if (!record || !stop) return op;
  const known = stop.docs.find((d) => d.invoiceRef.toLowerCase() === doc.invoiceRef.toLowerCase())!;
  const lines = known.lines.map((l) => ({ lineId: l.id, delivered: l.qty, rejected: 0 }));
  return { id: op.id, label: op.label, status: op.status, type: "resolve", stopId: stop.id, resolutions: [{ ...record, docId: known.id, lines }] };
}

/** Visita en la que está ahora un documento: puede haberse pasado a otra para entregarlo de nuevo. */
const homeOf = (data: Data, stopId: string, docId: string) => {
  const stop = data.stops.find((s) => s.id === stopId);
  return stop?.docs.some((d) => d.id === docId) ? stop : data.stops.find((s) => s.docs.some((d) => d.id === docId));
};
const attemptsOf = (stop: Stop, docId: string) => (stop.attempts ?? []).filter((a) => a.docId === docId);
/** Registro de un intento que la oficina ya cerró al programar otra entrega. */
function isLate(stop: Stop, r: Resolution) {
  return attemptsOf(stop, r.docId).some((a) => a.batch === r.batch || a.extras?.some((x) => x.batch === r.batch)) || (r.attempt !== undefined && r.attempt < attemptNo(stop, r.docId));
}
/** Llega tarde: se conserva con el intento anterior y nunca cierra el nuevo. */
function recordLate(data: Data, stop: Stop, r: Resolution, server: boolean, at: string) {
  const list = attemptsOf(stop, r.docId);
  if (list.some((a) => [a, ...(a.extras ?? [])].some((x) => x.batch === r.batch))) return;
  const target = list[Math.min(r.attempt ?? list.length - 1, list.length - 1)];
  const doc = stop.docs.find((d) => d.id === r.docId)!;
  const found = differences(doc, target, r);
  (target.extras ??= []).push(structuredClone(r));
  const text = `${doc.invoiceRef}: llega tarde el registro de ${workerName(data, r.by)} del intento anterior${found.length ? `, y no coincide (${found.join("; ")})` : ""}`;
  stop.history.push({ at, text });
  if (server && found.length) data.incidents.unshift({ id: uid("inc"), stopId: stop.id, docId: doc.id, title: "Registro atrasado que no coincide", detail: `${text}. Compruébalo antes de volver a entregar.`, by: r.by, at, open: true });
}

/** Aviso para quien envía algo que ya había llegado: no se duplica. */
export function duplicateNotice(data: Data, incoming: Operation): string | undefined {
  const op = normalize(data, incoming);
  if (op.type === "resolve") {
    const stop = data.stops.find((s) => s.id === op.stopId);
    const late = op.resolutions.flatMap((r) => { const home = homeOf(data, op.stopId, r.docId); return home && isLate(home, r) ? [home.docs.find((d) => d.id === r.docId)!.invoiceRef] : []; });
    if (late.length) return `La oficina ya había programado otra entrega de ${late.join(", ")}. Tu registro se guarda con el intento anterior.`;
    const taken = op.resolutions.filter((r) => stop?.resolutions[r.docId]);
    if (!stop || !taken.length) return undefined;
    const refs = (kinds: string[]) => taken.filter((r) => kinds.includes(classify(stop, r))).map((r) => stop.docs.find((d) => d.id === r.docId)!.invoiceRef).join(", ");
    const first = workerName(data, stop.resolutions[taken[0].docId].by);
    const equal = refs(["coincide", "descartada", "repetido"]);
    const other = refs(["contradice"]);
    return [
      equal && `No se ha duplicado: ${equal} ya lo había registrado ${first}. Se conservan tus fotos, firma y observaciones.`,
      other && `Tu registro de ${other} no coincide con el de ${first}. Se guardan los dos y decidirá administración.`,
    ].filter(Boolean).join(" ");
  } else if (op.type === "incident") {
    if (data.incidents.some((i) => i.open && i.stopId === op.incident.stopId && i.title === op.incident.title)) return `No se ha duplicado: ya había una incidencia «${op.incident.title}» abierta. Se añade tu información.`;
  } else if (op.type === "claim") {
    if (data.stops.find((s) => s.id === op.stopId)?.assigned[op.unit]) return "No se ha duplicado: esa entrega ya la había cogido otra persona.";
  } else if (op.type === "add") {
    if (invoiceTaken(data, op.stop.docs[0].invoiceRef)) return `No se ha duplicado: la factura ${op.stop.docs[0].invoiceRef} ya existía.`;
  } else if (op.type === "end_day") {
    if (data.log.some((l) => l.id === dayKey(data, op.unit, op.groupId))) return "La jornada ya estaba finalizada.";
  }
  return undefined;
}

/** Aplica una operación sobre una copia de los datos. `server` activa envíos y reglas. */
export function applyOperation(source: Data, config: DeliveryConfig, incoming: Operation, server: boolean, at: string): Data {
  const data: Data = structuredClone(source);
  const op = normalize(data, incoming);
  const find = (id: string) => data.stops.find((s) => s.id === id);
  if (server) {
    const notice = duplicateNotice(data, op);
    if (notice) data.log.unshift({ id: uid("log"), at, text: `Registro doble. ${notice}` });
  }

  const deliver = (stop: Stop, batches: string[]) => {
    stop.receivedAt = at;
    stop.history.push({ at, text: "Recibida por la empresa" });
    for (const batch of batches) {
      const files = stopFiles(data, config, stop).filter((f) => f.batch === batch).map((f) => filePath(data, config, stop, f));
      const refs = unique(stop.docs.filter((d) => stop.resolutions[d.id]?.batch === batch).map((d) => docRef(d, config.confirmLevel)));
      const sending = reviewFor(config, () => batchFacts(data, config, stop, batch));
      createSends(data, config, { stopId: stop.id, batch, subject: `${shopOf(data, stop).name} · ${refs}`, files, at, ...(config.quickOnly ? { review: false } : sending) });
      runRules(data, config, stop, batch, files, at, { sending });
    }
  };

  const resolveStop = (stop: Stop, records: Resolution[]) => {
    // Un documento ya registrado no se registra dos veces (conductor y ayudante, reintentos).
    for (const r of records) r.stamp ??= stampOf(data, config, stop, stop.establishmentId);
    const fresh = records.filter((r) => !stop.resolutions[r.docId]);
    const again = records.filter((r) => stop.resolutions[r.docId]);
    for (const r of again) recordAgain(data, config, stop, r, server, at);
    if (!fresh.length) return;
    for (const r of fresh) stop.resolutions[r.docId] = r;
    const summary = [...new Set(fresh.map((r) => outcomes[r.outcome].toLowerCase()))].join(", ");
    stop.history.push({ at: fresh[0].at, text: `${workerName(data, fresh[0].by)} registra: ${summary} (${count(fresh.length, "documento")})` });
    if (server) deliver(stop, [...new Set(fresh.map((r) => r.batch))]);
    syncHeld(data, config, stop, at);
  };

  if (op.type === "resolve") {
    // Un documento puede estar ya en otra visita, y un registro puede ser de un intento ya cerrado.
    const homes = new Map<Stop, Resolution[]>();
    for (const r of op.resolutions) {
      const home = homeOf(data, op.stopId, r.docId);
      if (!home) continue;
      if (isLate(home, r)) recordLate(data, home, r, server, at);
      else homes.set(home, [...(homes.get(home) ?? []), r]);
    }
    for (const [stop, records] of homes) resolveStop(stop, records);
  } else if (op.type === "incident") {
    const { incident } = op;
    const known = data.incidents.find((i) => i.id === incident.id || (i.open && i.stopId === incident.stopId && i.title === incident.title));
    if (known) {
      if (known.id === incident.id || known.extras?.some((x) => x.by === incident.by && x.at === incident.at && x.detail === incident.detail)) return data;
      (known.extras ??= []).push({ by: incident.by, at: incident.at, detail: incident.detail, photo: incident.photo });
      const visit = find(incident.stopId);
      if (server && visit && incident.photo) attachFiles(data.sends.filter((s) => s.stopId === visit.id && s.batch === known.id), batchFiles(data, config, visit, known.id), at, workerName(data, incident.by));
      return data;
    }
    data.incidents.unshift(incident);
    const stop = find(incident.stopId);
    if (server && stop && incident.photo) {
      const file = stopFiles(data, config, stop).find((f) => f.batch === incident.id)!;
      createSends(data, config, { stopId: stop.id, batch: incident.id, subject: `Incidencia · ${shopOf(data, stop).name}`, files: [filePath(data, config, stop, file)], at, review: config.review });
    }
  } else if (op.type === "add") {
    const incoming = structuredClone(op.stop);
    const [doc] = incoming.docs;
    // La misma factura no entra dos veces (reintentos, o alta previa en la oficina).
    if (invoiceTaken(data, doc.invoiceRef)) return data;
    if (!data.establishments.some((e) => e.id === op.establishment.id)) data.establishments.push(op.establishment);
    const [[unit, groupId] = []] = Object.entries(incoming.assigned) as [Unit, string][];
    const target = incoming.assigned[config.assignBy] ?? (unit && landing(data, config, unit, groupId, incoming.resolutions[doc.id]?.by));
    incoming.assigned = target ? { [config.assignBy]: target } : {};
    let stop = openVisit(data, config.assignBy, incoming.establishmentId, incoming.date, incoming.assigned[config.assignBy]);
    if (stop) {
      if (!stop.org) stop.assigned[config.assignBy] ??= incoming.assigned[config.assignBy];
      stop.docs.push(doc);
      Object.assign(stop.resolutions, incoming.resolutions);
      stop.history.push({ at, text: `${doc.invoiceRef} añadida a la visita desde el móvil` });
    } else {
      stop = incoming;
      data.stops.push(stop);
    }
    const resolution = incoming.resolutions[doc.id];
    if (resolution) (stop.resolutions[doc.id] ?? resolution).stamp ??= stampOf(data, config, incoming, incoming.establishmentId);
    if (server && resolution) deliver(stop, [resolution.batch]);
    else if (server) stop.receivedAt = at;
    syncHeld(data, config, stop, at);
  } else if (op.type === "reorder") {
    op.stopIds.forEach((id, order) => {
      const stop = find(id);
      if (stop) stop.order = order;
    });
  } else if (op.type === "claim") {
    const stop = find(op.stopId);
    const groupId = landing(data, config, op.unit, op.groupId, op.by);
    if (stop && groupId && isUnassigned(data, config, stop)) {
      place(stop, config.assignBy, groupId);
      stop.history.push({ at, text: `${workerName(data, op.by)} coge la entrega desde el móvil` });
    }
  } else if (op.type === "end_day" && server) {
    const id = dayKey(data, op.unit, op.groupId);
    if (data.log.some((l) => l.id === id)) return data;
    // Se cuenta lo que hay en la empresa: el móvil puede no saber lo último.
    const open = data.stops.filter((s) => s.assigned[op.unit] === op.groupId && s.date === data.today && s.docs.some((d) => !s.resolutions[d.id])).map((s) => shopOf(data, s).name);
    const left = [...new Set([...(op.left ?? []), ...open])];
    data.closings.push({ id, unit: op.unit, groupId: op.groupId, date: data.today, at, by: op.by, left });
    data.log.unshift({ id, at, text: `${groupById(data, op.unit, op.groupId)!.name}: jornada finalizada por ${workerName(data, op.by)}.${left.length ? ` Sin registrar: ${listed(left)}.` : ""}` });
    runDayRules(data, config, op.unit, op.groupId, at);
  } else if (op.type === "goods") {
    applyMove(data, config, { ...op, by: workerName(data, op.by) }, at);
  }
  return data;
}
