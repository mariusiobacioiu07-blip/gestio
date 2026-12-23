/** Reglas de negocio puras: estados, cantidades, requisitos y aplicación de operaciones. */
import { actions, groupOf, outcomes, rejectReasons, triggers, type DeliveryConfig, type RequirementId, type Rule, type TriggerId } from "./config";
import type { Data, Doc, Evidence, LineResult, Operation, Outcome, Resolution, Stop } from "./types";

export type StopStatus = "pendiente" | "reparto" | "completada" | "parcial" | "rechazada" | "no_realizada";
export const statusLabels: Record<StopStatus, string> = {
  pendiente: "Pendiente",
  reparto: "En reparto",
  completada: "Completada",
  parcial: "Parcial",
  rechazada: "Rechazada",
  no_realizada: "No realizada",
};

export function stopStatus(stop: Stop, today: string): StopStatus {
  const done = stop.docs.map((d) => stop.resolutions[d.id]).filter(Boolean);
  if (done.length === 0) return stop.date === today && stop.routeId ? "reparto" : "pendiente";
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

const activeRules = (config: DeliveryConfig) => config.rules.filter((r) => r.active);

/** ¿Se cumple la condición de una regla para estos documentos? */
function matches(rule: Rule, amount: number, sector: string) {
  if (rule.condition === "importe_mayor") return amount > Number(rule.value || 0);
  if (rule.condition === "sector") return sector === rule.value;
  return true;
}

/**
 * Requisitos que se aplican a una confirmación: los configurados para ese resultado más los
 * que añadan las reglas (bloqueo por firma, exigencias por importe).
 */
export function effectiveRequirements(config: DeliveryConfig, outcome: Outcome, amount: number, sector: string) {
  const group = groupOf(outcome);
  const result = { ...config.requirements[group] };
  const reasons: string[] = [];
  if (group === "fallida") return { modes: result, reasons };
  for (const rule of activeRules(config)) {
    if (rule.action === "impedir" && rule.trigger === "sin_firma" && matches(rule, amount, sector) && result.firma !== "obligatorio") {
      result.firma = "obligatorio";
      reasons.push("Una regla impide confirmar sin firma.");
    }
    if (rule.action === "extra" && matches(rule, amount, sector) && (result.firma !== "obligatorio" || result.receptor !== "obligatorio")) {
      result.firma = "obligatorio";
      result.receptor = "obligatorio";
      reasons.push(`Importe de ${money(amount)}: se exigen firma y nombre del receptor.`);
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

const actionLabel = (rule: Rule) => actions.find((a) => a.id === rule.action)!.label;
const triggerLabel = (rule: Rule) => triggers.find((t) => t.id === rule.trigger)!.label;

function sendSummary(config: DeliveryConfig) {
  const names: Record<string, string> = { panel: "Panel", whatsapp: "WhatsApp Business", correo: "correo", drive: "Drive", onedrive: "OneDrive", dropbox: "Dropbox", erp: "ERP", servidor: "servidor propio", api: "API", webhooks: "webhook" };
  return config.destinations.map((d) => names[d]).join(", ") || "Panel";
}

/** Ejecuta las reglas en el lado de la empresa, una vez recibida la operación. */
function runRules(data: Data, config: DeliveryConfig, stop: Stop, resolutions: Resolution[], at: string) {
  const shop = data.establishments.find((e) => e.id === stop.establishmentId)!;
  const docs = stop.docs.filter((d) => resolutions.some((r) => r.docId === d.id));
  const amount = docs.reduce((n, d) => n + docAmount(d), 0);
  const rejected = resolutions.flatMap((r) => r.lines.filter((l) => l.rejected > 0).map((l) => ({ r, l })));
  const events = new Set<TriggerId>();
  if (resolutions.every((r) => r.outcome === "completa")) events.add("completada");
  if (resolutions.some((r) => r.outcome === "completa" || r.outcome === "parcial")) {
    events.add("confirmada");
    events.add("importe");
  }
  if (resolutions.some((r) => r.outcome === "parcial")) events.add("parcial");
  if (rejected.length) events.add("rechazado");
  if (rejected.some(({ l }) => l.reason === "danado")) events.add("danado");
  if (resolutions.some((r) => r.outcome === "ausente")) events.add("ausente");
  if (resolutions.some((r) => r.evidence.photos.includes("factura"))) events.add("foto_factura");

  for (const rule of activeRules(config)) {
    if (!events.has(rule.trigger) || !matches(rule, amount, shop.sector)) continue;
    if (rule.action === "impedir" || rule.action === "extra") continue;
    data.log.unshift({ id: uid("log"), at, text: `${triggerLabel(rule)} → ${actionLabel(rule)} (${shop.name}, simulado)` });
    if (rule.action === "devolucion") {
      for (const { r, l } of rejected) {
        const doc = stop.docs.find((d) => d.id === r.docId)!;
        const line = doc.lines.find((x) => x.id === l.lineId)!;
        const id = `ret-${line.id}`;
        if (!data.returns.some((x) => x.id === id))
          data.returns.push({ id, stopId: stop.id, docId: doc.id, product: line.name, ref: line.ref, qty: l.rejected, reason: l.reason ?? "otro", note: l.note, photo: l.photo, status: "transito" });
      }
    }
    if (rule.action === "incidencia") {
      const reason = rejected[0]?.l.reason;
      data.incidents.unshift({ id: uid("inc"), stopId: stop.id, title: triggerLabel(rule), detail: reason ? rejectReasons[reason] : "Abierta automáticamente por una regla.", by: resolutions[0].by, at, open: true });
    }
    if (rule.action === "almacen" || rule.action === "trafico" || rule.action === "responsable") {
      const units = rejected.reduce((n, { l }) => n + l.rejected, 0);
      const text = units ? `${shop.name}: ${units} unidad(es) rechazada(s).` : `${shop.name}: ${outcomes[resolutions[0].outcome].toLowerCase()}.`;
      data.alerts.unshift({ id: uid("al"), audience: rule.action, text, at });
    }
  }
}

/** Visita todavía abierta a ese establecimiento en esa fecha: a ella se suman sus nuevas facturas. */
export function openVisit(data: Data, establishmentId: string, date: string, routeId?: string, except?: string) {
  const open = data.stops.filter((s) => s.id !== except && !s.quick && s.establishmentId === establishmentId && s.date === date && !s.docs.every((d) => s.resolutions[d.id]));
  // Sin ruta indicada vale cualquiera; con ruta, esa o una todavía sin asignar.
  return routeId ? (open.find((s) => s.routeId === routeId) ?? open.find((s) => !s.routeId)) : open[0];
}

/** Aplica una operación sobre una copia de los datos. `server` activa reglas y envíos. */
export function applyOperation(source: Data, config: DeliveryConfig, op: Operation, server: boolean, at: string): Data {
  const data: Data = structuredClone(source);
  const find = (id: string) => data.stops.find((s) => s.id === id);

  if (op.type === "resolve") {
    const stop = find(op.stopId);
    if (!stop) return data;
    // Un documento ya registrado no se registra dos veces (conductor y ayudante, reintentos).
    const fresh = op.resolutions.filter((r) => !stop.resolutions[r.docId]);
    if (fresh.length < op.resolutions.length && server) data.log.unshift({ id: uid("log"), at, text: "Registro duplicado descartado." });
    if (!fresh.length) return data;
    for (const r of fresh) stop.resolutions[r.docId] = r;
    const worker = data.workers.find((w) => w.id === fresh[0].by)?.name ?? "Trabajador";
    const summary = [...new Set(fresh.map((r) => outcomes[r.outcome].toLowerCase()))].join(", ");
    stop.history.push({ at: fresh[0].at, text: `${worker} registra: ${summary} (${fresh.length} documento(s))` });
    if (server) {
      stop.receivedAt = at;
      stop.history.push({ at, text: "Recibida por la empresa" });
      if (fresh.some((r) => r.evidence.photos.length || r.evidence.signature)) {
        stop.documentState = config.review ? "review" : "sent";
        stop.sentTo = config.review ? undefined : sendSummary(config);
      }
      runRules(data, config, stop, fresh, at);
    }
  } else if (op.type === "incident") {
    if (!data.incidents.some((i) => i.id === op.incident.id)) data.incidents.unshift(op.incident);
  } else if (op.type === "quick") {
    const incoming = structuredClone(op.stop);
    const [doc] = incoming.docs;
    // La misma factura no entra dos veces (reintentos, o alta previa en la oficina).
    if (data.stops.some((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === doc.invoiceRef.toLowerCase()))) {
      if (server && !find(incoming.id)) data.log.unshift({ id: uid("log"), at, text: `Factura ${doc.invoiceRef} duplicada: descartada.` });
      return data;
    }
    if (!data.establishments.some((e) => e.id === op.establishment.id)) data.establishments.push(op.establishment);
    let stop = openVisit(data, incoming.establishmentId, incoming.date, incoming.routeId);
    if (stop) {
      stop.routeId ??= incoming.routeId;
      stop.docs.push(doc);
      Object.assign(stop.resolutions, incoming.resolutions);
      stop.history.push({ at, text: `Entrega rápida de ${doc.invoiceRef} añadida a la visita` });
    } else {
      stop = incoming;
      data.stops.push(stop);
    }
    if (server) {
      stop.receivedAt = at;
      stop.documentState = config.review && !config.quickOnly ? "review" : "sent";
      stop.sentTo = stop.documentState === "sent" ? sendSummary(config) : undefined;
      runRules(data, config, stop, Object.values(incoming.resolutions), at);
    }
  } else if (op.type === "reorder") {
    op.stopIds.forEach((id, order) => {
      const stop = find(id);
      if (stop) stop.order = order;
    });
  } else if (op.type === "claim") {
    const stop = find(op.stopId);
    if (stop && !stop.routeId) {
      stop.routeId = op.routeId;
      stop.history.push({ at, text: "Asignada desde el móvil" });
    }
  } else if (op.type === "end_day" && server) {
    const route = data.routes.find((r) => r.id === op.routeId)!;
    const mine = data.stops.filter((s) => s.routeId === route.id && s.date === data.today);
    const done = mine.filter((s) => s.docs.every((d) => s.resolutions[d.id])).length;
    data.log.unshift({ id: uid("log"), at, text: `${route.name}: jornada finalizada.` });
    for (const rule of activeRules(config).filter((r) => r.trigger === "fin_jornada"))
      data.log.unshift({ id: uid("log"), at, text: rule.action === "informe" ? `Informe de ${route.name}: ${done} de ${mine.length} visitas resueltas (simulado)` : `${triggerLabel(rule)} → ${actionLabel(rule)} (simulado)` });
  }
  return data;
}

/** Ruta de archivo de ejemplo según la organización elegida. */
export function filePath(config: DeliveryConfig, sample: Record<string, string>) {
  return [...config.fileBy.map((key) => sample[key]), "albaran.jpg"].join(" / ");
}
