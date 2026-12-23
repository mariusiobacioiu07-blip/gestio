/** Reglas de negocio puras: estados, cantidades, requisitos, asignación y aplicación de operaciones. */
import {
  actions, destinations, groupOf, outcomes, rejectReasons, triggers,
  type ActionId, type ConfirmLevel, type DeliveryConfig, type DestinationId, type FileKey, type RequirementId, type Rule, type TriggerId,
} from "./config";
import type { Data, Doc, Evidence, LineResult, Operation, Outcome, Resolution, Send, Stop, Unit } from "./types";

export type StopStatus = "pendiente" | "reparto" | "completada" | "parcial" | "rechazada" | "no_realizada";
export const statusLabels: Record<StopStatus, string> = {
  pendiente: "Pendiente",
  reparto: "En reparto",
  completada: "Completada",
  parcial: "Parcial",
  rechazada: "Rechazada",
  no_realizada: "No realizada",
};

export function stopStatus(stop: Stop, today: string, unit: Unit): StopStatus {
  const done = stop.docs.map((d) => stop.resolutions[d.id]).filter(Boolean);
  if (done.length === 0) return stop.date === today && stop.assigned[unit] ? "reparto" : "pendiente";
  if (done.length < stop.docs.length) return "reparto";
  if (done.every((r) => r.outcome === "completa")) return "completada";
  if (done.every((r) => r.outcome === "rechazada")) return "rechazada";
  if (done.every((r) => groupOf(r.outcome) === "fallida")) return "no_realizada";
  return "parcial";
}

/** Unidades de una visita. Siempre: total = entregadas + rechazadas + no entregadas + pendientes. */
export function quantities(stop: Stop) {
  const sum = { total: 0, delivered: 0, rejected: 0, undelivered: 0, pending: 0 };
  for (const doc of stop.docs) {
    const resolution = stop.resolutions[doc.id];
    for (const line of doc.lines) {
      sum.total += line.qty;
      if (!resolution) sum.pending += line.qty;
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
export type FileItem = { id: string; name: string; kind: FileKind; batch: string; invoices: string; operation: string; by: string; at: string };

export const slug = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const unique = (list: string[]) => [...new Set(list)].join("+");
const photoSlugs = { albaran: "albaran-firmado", factura: "factura", mercancia: "mercancia", extra: "foto-adicional", documento: "documento" } as const;

function operationName(list: Outcome[]) {
  if (list.every((o) => o === "rechazada")) return "rechazo";
  if (list.some((o) => o === "parcial" || o === "rechazada")) return "entrega parcial";
  return list.some((o) => groupOf(o) === "fallida") ? "no entregada" : "entrega completa";
}

/** Archivos que genera una visita, cada uno nombrado según lo que contiene. */
export function stopFiles(data: Data, config: DeliveryConfig, stop: Stop): FileItem[] {
  const files: FileItem[] = [];
  const batches = new Map<string, Doc[]>();
  for (const doc of stop.docs) {
    const resolution = stop.resolutions[doc.id];
    if (resolution) batches.set(resolution.batch, [...(batches.get(resolution.batch) ?? []), doc]);
  }
  for (const [batch, docs] of batches) {
    const list = docs.map((d) => stop.resolutions[d.id]);
    const { evidence, by, at } = list[0];
    const refs = unique(docs.map((d) => docRef(d, config.confirmLevel)));
    const invoices = unique(docs.map((d) => d.invoiceRef));
    const operation = operationName(list.map((r) => r.outcome));
    const add = (kind: FileKind, name: string) => files.push({ id: `${batch}-${files.length}`, name, kind, batch, invoices, operation, by, at });

    add("registro", `${refs}_registro-entrega.pdf`);
    for (const kind of Object.keys(photoSlugs) as (keyof typeof photoSlugs)[]) {
      const count = evidence.photos.filter((p) => p === kind).length;
      for (let i = 1; i <= count; i += 1) add(kind, `${refs}_${photoSlugs[kind]}${count > 1 ? `-${i}` : ""}.jpg`);
    }
    if (evidence.signature) add("firma", `${refs}_firma-receptor.png`);
    if (evidence.docScanned) add("escaneo", `${refs}_documento-escaneado.pdf`);
    for (const doc of docs)
      for (const result of stop.resolutions[doc.id].lines.filter((l) => l.photo && l.rejected > 0)) {
        const line = doc.lines.find((l) => l.id === result.lineId)!;
        add("rechazo", `${docRef(doc, config.confirmLevel)}_rechazo-${slug(line.name)}.jpg`);
      }
  }
  for (const incident of data.incidents.filter((i) => i.stopId === stop.id && i.photo)) {
    files.push({
      id: incident.id, batch: incident.id, kind: "incidencia", operation: "incidencia", by: incident.by, at: incident.at, invoices: stop.docs[0].invoiceRef,
      name: `${docRef(stop.docs[0], config.confirmLevel)}_incidencia-${slug(incident.title)}.jpg`,
    });
  }
  return files;
}

const segment = (text: string) => text.replace(/[\/\\]/g, "-");

export function folderPath(config: DeliveryConfig, values: Record<FileKey, string>, name: string) {
  return [...config.fileBy.map((key) => segment(values[key])), name].join(" / ");
}

/** Ruta completa de un archivo con las carpetas en el orden que eligió la empresa. */
export function filePath(data: Data, config: DeliveryConfig, stop: Stop, file: FileItem) {
  const group = groupById(data, "vehiculo", stop.assigned.vehiculo);
  const vehicleId = config.assignBy === "vehiculo" && group ? group.vehicleId : data.workers.find((w) => w.id === file.by)?.vehicleId;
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

type SendInput = { stopId?: string; batch: string; destination: DestinationId; recipient: string; subject: string; files: string[]; at: string; review: boolean };

function newSend({ review, ...input }: SendInput): Send {
  // El panel es donde se revisa: lo recibe siempre.
  const status = input.destination === "panel" ? "enviado" : review ? "revision" : "en_cola";
  const text = status === "enviado" ? "Recibido en el panel" : status === "revision" ? "Pendiente de revisión en el panel" : "En cola de envío";
  return { ...input, id: uid("send"), status, history: [{ at: input.at, text }] };
}

export function createSends(data: Data, config: DeliveryConfig, input: Omit<SendInput, "destination" | "recipient">) {
  for (const destination of config.destinations) {
    const list = recipientsFor(config, destination);
    if (!list.length)
      data.sends.unshift({ ...newSend({ ...input, destination, recipient: "Sin destinatario configurado" }), status: "sin_destinatario", history: [{ at: input.at, text: "No se envía: falta configurar un destinatario" }] });
    for (const recipient of list) data.sends.unshift(newSend({ ...input, destination, recipient }));
  }
}

export type DocStatus = "sin_envios" | "revision" | "enviando" | "error" | "enviada";
export const docStatusLabels: Record<DocStatus, string> = { sin_envios: "Sin envíos", revision: "Por revisar", enviando: "Enviando", error: "Con errores", enviada: "Enviada" };
export function docStatus(data: Data, stopId: string): DocStatus {
  const states = data.sends.filter((s) => s.stopId === stopId).map((s) => s.status);
  if (!states.length) return "sin_envios";
  if (states.includes("revision")) return "revision";
  if (states.includes("error") || states.includes("sin_destinatario")) return "error";
  return states.includes("en_cola") ? "enviando" : "enviada";
}

/* ---------- Consecuencias de las reglas ---------- */

export const actionLabel = (rule: Rule) => actions.find((a) => a.id === rule.action)!.label;
export const triggerLabel = (rule: Rule) => triggers.find((t) => t.id === rule.trigger)!.label;
const alertAudiences: Partial<Record<ActionId, "almacen" | "trafico" | "responsable">> = { almacen: "almacen", trafico: "trafico", responsable: "responsable" };

function record(data: Data, rule: Rule, at: string, consequence: string) {
  const text = `${triggerLabel(rule)} → ${actionLabel(rule)}: ${consequence}`;
  data.runs.unshift({ id: uid("run"), ruleId: rule.id, at, text });
  data.log.unshift({ id: uid("log"), at, text });
}

/** Ejecuta las reglas en el lado de la empresa, una vez recibido un lote de documentos. */
function runRules(data: Data, config: DeliveryConfig, stop: Stop, batch: string, files: string[], at: string) {
  const shop = shopOf(data, stop);
  const docs = stop.docs.filter((d) => stop.resolutions[d.id]?.batch === batch);
  const resolutions: Resolution[] = docs.map((d) => stop.resolutions[d.id]);
  const refs = unique(docs.map((d) => docRef(d, config.confirmLevel)));
  const amount = docs.reduce((n, d) => n + docAmount(d), 0);
  const rejected = resolutions.flatMap((r) => r.lines.filter((l) => l.rejected > 0).map((l) => ({ r, l })));
  const units = rejected.reduce((n, { l }) => n + l.rejected, 0);
  const events = eventsFor({
    outcomes: resolutions.map((r) => r.outcome),
    rejected: rejected.length > 0 || resolutions.some((r) => r.outcome === "rechazada"),
    damaged: rejected.some(({ l }) => l.reason === "danado"),
    signed: resolutions.some((r) => r.evidence.signature),
    invoicePhoto: resolutions.some((r) => r.evidence.photos.includes("factura")),
  });
  const summary = units ? `${shop.name}: ${units} unidad(es) rechazada(s)` : `${shop.name}: ${outcomes[resolutions[0].outcome].toLowerCase()}`;

  for (const rule of activeRules(config)) {
    // Bloquear la confirmación sin firma deja rastro cuando la firma llega: es lo que la regla ha forzado.
    const applies = rule.action === "impedir" ? events.has("confirmada") && !events.has("sin_firma") : events.has(rule.trigger);
    if (!applies || !matches(rule, amount, shop.sector)) continue;
    const action = rule.action;
    const audience = alertAudiences[action];
    if (audience) {
      data.alerts.unshift({ id: uid("al"), audience, text: `${summary}.`, at });
      record(data, rule, at, summary);
    } else if (action === "archivar") {
      stop.archivedAt = at;
      record(data, rule, at, `documentación de ${refs} archivada`);
    } else if (action === "justificante") {
      data.sends.unshift(newSend({ stopId: stop.id, batch, destination: "correo", recipient: `Cliente · ${shop.name}`, subject: "Justificante para el cliente", files: [`${refs}_justificante.pdf`], at, review: config.review }));
      record(data, rule, at, `justificante de ${refs} para ${shop.name}`);
    } else if (action === "devolucion") {
      // Si el cliente no estaba, vuelve todo lo que no se ha entregado.
      const back =
        rule.trigger === "ausente"
          ? resolutions.filter((r) => r.outcome === "ausente").flatMap((r) => r.lines.map((l) => ({ r, l, qty: docs.find((d) => d.id === r.docId)!.lines.find((x) => x.id === l.lineId)!.qty })))
          : rejected.map(({ r, l }) => ({ r, l, qty: l.rejected }));
      let total = 0;
      for (const { r, l, qty } of back) {
        const line = docs.find((d) => d.id === r.docId)!.lines.find((x) => x.id === l.lineId)!;
        const id = `ret-${line.id}`;
        total += qty;
        if (!data.returns.some((x) => x.id === id))
          data.returns.push({ id, stopId: stop.id, docId: r.docId, product: line.name, ref: line.ref, qty, reason: l.reason ?? "otro", note: l.note ?? (rule.trigger === "ausente" ? "Cliente ausente" : undefined), photo: l.photo, status: "transito" });
      }
      record(data, rule, at, `${total} unidad(es) pendientes de volver al almacén`);
    } else if (action === "incidencia") {
      const title = triggerLabel(rule);
      const exists = data.incidents.some((i) => i.stopId === stop.id && i.title === title && i.open);
      const reason = rejected[0]?.l.reason;
      if (!exists) data.incidents.unshift({ id: uid("inc"), stopId: stop.id, title, detail: reason ? rejectReasons[reason] : "Abierta automáticamente por una regla.", by: resolutions[0].by, at, open: true });
      record(data, rule, at, exists ? `ya había una incidencia abierta en ${shop.name}` : `incidencia abierta en ${shop.name}`);
    } else if (action === "informe") {
      data.reports.unshift({
        id: uid("rep"), at, title: `Informe de ${shop.name}`,
        lines: [`Regla: ${triggerLabel(rule)}`, `Documentos: ${refs}`, ...docs.map((d) => `${d.invoiceRef}: ${outcomes[stop.resolutions[d.id].outcome]}`), `Unidades rechazadas: ${units}`],
      });
      record(data, rule, at, `informe generado de ${shop.name}`);
    } else if (action === "drive" || action === "erp") {
      const existing = data.sends.find((s) => s.stopId === stop.id && s.batch === batch && s.destination === action);
      if (existing) existing.history.push({ at, text: `Confirmado por la regla «${triggerLabel(rule)}»` });
      else data.sends.unshift(newSend({ stopId: stop.id, batch, destination: action, recipient: fixedRecipients[action]!, subject: `Regla: ${actionLabel(rule)}`, files, at, review: config.review }));
      record(data, rule, at, `${refs} hacia ${destinationName(action)}`);
    } else {
      record(data, rule, at, action === "impedir" ? `la confirmación de ${refs} ha exigido firma` : `${refs} se ha confirmado con firma y receptor obligatorios`);
    }
  }
}

/** Reglas de fin de jornada, sobre todas las visitas del grupo. */
function runDayRules(data: Data, config: DeliveryConfig, unit: Unit, groupId: string, at: string) {
  const group = groupById(data, unit, groupId)!;
  const mine = data.stops.filter((s) => s.assigned[unit] === groupId && (!config.planByDate || s.date === data.today));
  const done = mine.filter((s) => s.docs.every((d) => s.resolutions[d.id])).length;
  const summary = `${group.name}: ${done} de ${mine.length} visitas resueltas`;
  for (const rule of activeRules(config).filter((r) => r.trigger === "fin_jornada")) {
    const action = rule.action;
    const audience = alertAudiences[action];
    if (audience) data.alerts.unshift({ id: uid("al"), audience, text: `${summary}.`, at });
    else if (action === "informe")
      data.reports.unshift({ id: uid("rep"), at, title: `Informe de jornada · ${group.name}`, lines: [summary, ...mine.map((s) => `${shopOf(data, s).name}: ${statusLabels[stopStatus(s, data.today, unit)]}`)] });
    else if (action === "archivar") {
      for (const stop of mine) if (Object.keys(stop.resolutions).length) stop.archivedAt = at;
    } else if (action === "drive" || action === "erp")
      data.sends.unshift(newSend({ batch: `dia-${groupId}`, destination: action, recipient: fixedRecipients[action]!, subject: `Regla: ${actionLabel(rule)}`, files: [`${slug(group.name)}_resumen-jornada.pdf`], at, review: false }));
    record(data, rule, at, summary);
  }
}

/* ---------- Operaciones del móvil ---------- */

/** Visita todavía abierta a ese establecimiento en esa fecha: a ella se suman sus nuevas facturas. */
export function openVisit(data: Data, unit: Unit, establishmentId: string, date: string, groupId?: string, except?: string) {
  const open = data.stops.filter((s) => s.id !== except && !s.quick && s.establishmentId === establishmentId && s.date === date && !s.docs.every((d) => s.resolutions[d.id]));
  // Sin grupo indicado vale cualquiera; con grupo, ese o una todavía sin asignar.
  return groupId ? (open.find((s) => s.assigned[unit] === groupId) ?? open.find((s) => !s.assigned[unit])) : open[0];
}

const dayKey = (data: Data, unit: Unit, groupId: string) => `fin-${unit}-${groupId}-${data.today}`;
const invoiceTaken = (data: Data, ref: string) => data.stops.some((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === ref.toLowerCase()));

/** Aviso para quien envía algo que ya había llegado: no se duplica. */
export function duplicateNotice(data: Data, op: Operation): string | undefined {
  if (op.type === "resolve") {
    const stop = data.stops.find((s) => s.id === op.stopId);
    const taken = stop?.docs.filter((d) => stop.resolutions[d.id] && op.resolutions.some((r) => r.docId === d.id)) ?? [];
    if (taken.length) return `No se ha duplicado: ${taken.map((d) => d.invoiceRef).join(", ")} ya lo había registrado ${workerName(data, stop!.resolutions[taken[0].id].by)}.`;
  } else if (op.type === "incident") {
    if (data.incidents.some((i) => i.open && i.stopId === op.incident.stopId && i.title === op.incident.title)) return `No se ha duplicado: ya había una incidencia «${op.incident.title}» abierta.`;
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
export function applyOperation(source: Data, config: DeliveryConfig, op: Operation, server: boolean, at: string): Data {
  const data: Data = structuredClone(source);
  const find = (id: string) => data.stops.find((s) => s.id === id);
  if (server) {
    const notice = duplicateNotice(data, op);
    if (notice) data.log.unshift({ id: uid("log"), at, text: `Registro duplicado descartado. ${notice.replace("No se ha duplicado: ", "")}` });
  }

  const deliver = (stop: Stop, batches: string[]) => {
    stop.receivedAt = at;
    stop.history.push({ at, text: "Recibida por la empresa" });
    for (const batch of batches) {
      const files = stopFiles(data, config, stop).filter((f) => f.batch === batch).map((f) => filePath(data, config, stop, f));
      const refs = unique(stop.docs.filter((d) => stop.resolutions[d.id]?.batch === batch).map((d) => docRef(d, config.confirmLevel)));
      createSends(data, config, { stopId: stop.id, batch, subject: `${shopOf(data, stop).name} · ${refs}`, files, at, review: config.review && !config.quickOnly });
      runRules(data, config, stop, batch, files, at);
    }
  };

  if (op.type === "resolve") {
    const stop = find(op.stopId);
    if (!stop) return data;
    // Un documento ya registrado no se registra dos veces (conductor y ayudante, reintentos).
    const fresh = op.resolutions.filter((r) => !stop.resolutions[r.docId]);
    if (!fresh.length) return data;
    for (const r of fresh) stop.resolutions[r.docId] = r;
    const summary = [...new Set(fresh.map((r) => outcomes[r.outcome].toLowerCase()))].join(", ");
    stop.history.push({ at: fresh[0].at, text: `${workerName(data, fresh[0].by)} registra: ${summary} (${fresh.length} documento(s))` });
    if (server) deliver(stop, [...new Set(fresh.map((r) => r.batch))]);
  } else if (op.type === "incident") {
    const { incident } = op;
    if (data.incidents.some((i) => i.id === incident.id || (i.open && i.stopId === incident.stopId && i.title === incident.title))) return data;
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
    let stop = openVisit(data, config.assignBy, incoming.establishmentId, incoming.date, incoming.assigned[config.assignBy]);
    if (stop) {
      stop.assigned[config.assignBy] ??= incoming.assigned[config.assignBy];
      stop.docs.push(doc);
      Object.assign(stop.resolutions, incoming.resolutions);
      stop.history.push({ at, text: `${doc.invoiceRef} añadida a la visita desde el móvil` });
    } else {
      stop = incoming;
      data.stops.push(stop);
    }
    const resolution = incoming.resolutions[doc.id];
    if (server && resolution) deliver(stop, [resolution.batch]);
    else if (server) stop.receivedAt = at;
  } else if (op.type === "reorder") {
    op.stopIds.forEach((id, order) => {
      const stop = find(id);
      if (stop) stop.order = order;
    });
  } else if (op.type === "claim") {
    const stop = find(op.stopId);
    if (stop && !stop.assigned[op.unit]) {
      stop.assigned[op.unit] = op.groupId;
      stop.history.push({ at, text: `${workerName(data, op.by)} coge la entrega desde el móvil` });
    }
  } else if (op.type === "end_day" && server) {
    const id = dayKey(data, op.unit, op.groupId);
    if (data.log.some((l) => l.id === id)) return data;
    data.log.unshift({ id, at, text: `${groupById(data, op.unit, op.groupId)!.name}: jornada finalizada por ${workerName(data, op.by)}.` });
    runDayRules(data, config, op.unit, op.groupId, at);
  }
  return data;
}
