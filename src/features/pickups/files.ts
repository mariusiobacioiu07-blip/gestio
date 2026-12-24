/** Archivos simulados: expediente interno, justificante con retirada y constancia de visita sin retirada. */
import { folderPath } from "../deliveries/logic";
import { failReasons, type PickupConfig } from "./config";
import { personName, shopById, slug, visitById, visitGroup } from "./logic";
import type { Attempt, Order, PickupData } from "./types";

export const picksGoods = (attempt: Attempt) => attempt.outcome !== "no_recogida";
export const receiptName = (attempt: Attempt) => (picksGoods(attempt) ? "Justificante de recogida" : "Constancia de visita sin recogida");

export function attemptFiles(data: PickupData, config: PickupConfig, order: Order, attempt: Attempt): string[] {
  const visit = visitById(data, attempt.visitId);
  const worker = data.deliveries.workers.find((w) => w.id === attempt.by);
  const vehicleId = attempt.stamp?.vehicleId ?? visitGroup(data, config, visit)?.vehicleId ?? worker?.vehicleId;
  const operation = attempt.outcome === "completa" ? "recogida completa" : attempt.outcome === "parcial" ? "recogida parcial" : "no recogida";
  const place = (name: string) => folderPath(config.shared, {
    fecha: attempt.at.slice(0, 10), trabajador: personName(data, attempt.by), vehiculo: data.deliveries.vehicles.find((v) => v.id === vehicleId)?.name ?? "Sin vehículo",
    cliente: shopById(data, order.shopId).name, factura: order.code, operacion: operation,
  }, name);
  const number = order.attempts.findIndex((a) => a.id === attempt.id || a.taskId === attempt.taskId) + 1 || order.attempts.length;
  const base = `${slug(order.code)}_intento-${number}`;
  const author = slug(personName(data, attempt.by).split(" ")[0]);
  const { evidence } = attempt;
  return [
    `${base}_expediente-interno.pdf`,
    `${base}_${picksGoods(attempt) ? "justificante" : "constancia-visita"}.pdf`,
    evidence.driverSignature && `${base}_firma-repartidor_${author}.png`,
    evidence.shopSignature && `${base}_firma-comercio_${author}.png`,
    ...evidence.photos.map((kind, i) => `${base}_${{ mercancia: "mercancia", sello: "papel-sellado", extra: "foto-adicional" }[kind]}-${i + 1}_${author}.jpg`),
  ].filter((x): x is string => Boolean(x)).map(place);
}

export const attemptTitle = (attempt: Attempt) =>
  attempt.outcome === "completa" ? "Recogida completa" : attempt.outcome === "parcial" ? "Recogida parcial" : `No recogido: ${failReasons[attempt.reason ?? "otro"].toLowerCase()}`;

/** Contenido de la copia para la tienda. Solo hechos: nada pendiente figura como retirado y no lleva notas internas. */
export function receipt(data: PickupData, order: Order, attempt: Attempt) {
  const shop = shopById(data, order.shopId);
  const lines = (attempt.signedLines ?? attempt.lines).filter((l) => l.qty > 0).map((l) => {
    const line = order.lines.find((x) => x.id === l.lineId)!;
    return { product: line.product, model: line.model, qty: l.qty, measure: line.measure, serials: l.serials.filter(Boolean), damaged: Boolean(l.damaged) };
  });
  return {
    title: receiptName(attempt),
    code: order.code,
    externalRef: order.externalRef,
    shop: shop.name,
    address: attempt.stamp?.address ?? shop.address,
    at: attempt.at,
    worker: personName(data, attempt.by),
    lines: picksGoods(attempt) ? lines : [],
    reason: picksGoods(attempt) ? undefined : failReasons[attempt.reason ?? "otro"],
    detail: picksGoods(attempt) ? undefined : attempt.detail,
    notes: attempt.evidence.shopNotes,
    suggestedDate: attempt.evidence.suggestedDate,
    driverSignature: attempt.evidence.driverSignature,
    shopSignature: attempt.evidence.shopSignature,
    receiver: attempt.evidence.receiver,
    covers: attempt.evidence.covers,
    driverAgain: attempt.evidence.driverAgain,
    corrected: Boolean(attempt.signedLines),
    stamped: attempt.evidence.photos.includes("sello"),
    exception: attempt.evidence.exception,
  };
}
