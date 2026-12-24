/** Dos registros de la misma operación: cuándo coinciden, cuándo se contradicen y quién los hizo. */
import { outcomes, rejectReasons } from "./config";
import type { Data, Discrepancy, Doc, Resolution, Stop } from "./types";

const clean = (text?: string) => (text ?? "").trim().toLowerCase();

/**
 * Contradicciones entre dos registros. Solo cuentan los hechos: resultado, cantidades, motivo de
 * rechazo y números de serie. Fotos, firma, receptor y observaciones distintas se suman.
 */
export function differences(doc: Doc, a: Resolution, b: Resolution): string[] {
  const found: string[] = [];
  if (a.outcome !== b.outcome) found.push(`Resultado: ${outcomes[a.outcome]} / ${outcomes[b.outcome]}`);
  else if (a.outcome === "otro" && clean(a.reason) !== clean(b.reason)) found.push(`Motivo: ${a.reason ?? "—"} / ${b.reason ?? "—"}`);
  for (const line of doc.lines) {
    const x = a.lines.find((l) => l.lineId === line.id);
    const y = b.lines.find((l) => l.lineId === line.id);
    if (!x || !y) continue;
    if (x.delivered !== y.delivered) found.push(`${line.name}, entregadas: ${x.delivered} / ${y.delivered}`);
    if (x.rejected !== y.rejected) found.push(`${line.name}, rechazadas: ${x.rejected} / ${y.rejected}`);
    if (x.rejected && y.rejected && x.reason !== y.reason) found.push(`${line.name}, motivo: ${x.reason ? rejectReasons[x.reason] : "—"} / ${y.reason ? rejectReasons[y.reason] : "—"}`);
    if (x.condition && y.condition && x.condition !== y.condition) found.push(`${line.name}, estado: ${conditionText[x.condition]} / ${conditionText[y.condition]}`);
    const s = a.evidence.serials[line.id];
    const t = b.evidence.serials[line.id];
    if (s && t && s !== t) found.push(`${line.name}, nº de serie: ${s} / ${t}`);
  }
  return found;
}

const conditionText = { bueno: "buen estado", desperfecto: "con desperfecto" };
const withExtras = (r: Resolution) => [r, ...(r.extras ?? [])];
export const isOpen = (d: Discrepancy) => d.status === "abierta";
export const openDiscrepancies = (stop: Stop) => (stop.discrepancies ?? []).filter(isOpen);
export const discrepanciesOf = (data: Data) => data.stops.flatMap((stop) => (stop.discrepancies ?? []).map((item) => ({ stop, item })));

/** Mercancía o envíos cuya versión válida todavía no se ha aplicado. */
export const isDisputed = (stop: Stop, docId: string) => (stop.discrepancies ?? []).some((d) => d.docId === docId && !d.applied && !d.past);

/** Todas las versiones conocidas de un documento: la vigente y las de sus discrepancias. */
export function versionsOf(stop: Stop, docId: string): Resolution[] {
  const current = stop.resolutions[docId];
  return [...(current ? [current] : []), ...(stop.discrepancies ?? []).filter((d) => d.docId === docId && !d.past).flatMap((d) => d.versions)];
}
export const hasRecordBy = (stop: Stop, docId: string, workerId: string) => versionsOf(stop, docId).flatMap(withExtras).some((r) => r.by === workerId);

/** Qué ocurre al llegar otro registro de un documento que ya tenía uno. */
export function classify(stop: Stop, next: Resolution): "repetido" | "coincide" | "descartada" | "contradice" {
  const doc = stop.docs.find((d) => d.id === next.docId)!;
  const known = versionsOf(stop, next.docId);
  if (known.flatMap(withExtras).some((r) => r.batch === next.batch)) return "repetido";
  const same = (r: Resolution) => differences(doc, r, next).length === 0;
  const pending = openDiscrepancies(stop).some((d) => d.docId === next.docId);
  if (same(stop.resolutions[next.docId]) || (pending && known.some(same))) return "coincide";
  return known.some(same) ? "descartada" : "contradice";
}
