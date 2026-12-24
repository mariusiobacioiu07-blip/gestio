/** Datos ficticios de Recogidas, sobre las mismas tiendas, personas y entregas que la demostración de Entregas. */
import { addDays, createSeed as createDeliveries } from "../deliveries/seed";
import type { PickupConfig } from "./config";
import { attemptFiles } from "./files";
import { generateRecurring, linkWaiting, visitOrders } from "./planning";
import { buildOrder, type DraftLine, type OrderDraft } from "./service";
import { newSend } from "../deliveries/logic";
import type { Attempt, AttemptEvidence, FailReason, Order, PickupData, Visit } from "./types";

export const emptyPickupEvidence = (): AttemptEvidence => ({ photos: [] });
const line = (product: string, qty = 1, extra: Partial<DraftLine> = {}): DraftLine => ({ product, model: "", qty, measure: "ud", serials: [], serial: Boolean(extra.serials?.length), ...extra });

export function createPickupSeed(today: string, config: PickupConfig): PickupData {
  const deliveries = createDeliveries(today, config.shared);
  /** Quien trabaja solo no tiene historial de otras personas. */
  const who = (id: string) => (config.shared.solo ? deliveries.workers[0].id : id);
  const at = (day: string, time: string) => `${day}T${time}:00`;
  const visits: Visit[] = deliveries.stops.map((stop, i) => ({
    id: `v-${stop.id}`, shopId: stop.establishmentId, date: stop.date, assigned: { ...stop.assigned }, order: i, stopId: stop.id, status: "prevista", history: [{ at: at(today, "06:30"), text: "Visita creada con la entrega (datos de ejemplo)" }],
  }));
  const data: PickupData = { today, deliveries, visits, orders: [], requests: [], differences: [], recurring: [], sends: [], receipts: [], alerts: [], incidents: [], reports: [], runs: [], log: [], applied: [], nextCode: 2100 };
  const invoice = (stopId: string, n = 0) => deliveries.stops.find((s) => s.id === stopId)!.docs[n].invoiceRef;

  const add = (number: number, daysAgo: number, draft: Omit<OrderDraft, "contact" | "destination" | "externalRef"> & Partial<OrderDraft>): Order => {
    const order = buildOrder(`o${number}`, `R-${number}`, { contact: "Encargado de tienda", destination: { type: "almacen", name: "Almacén central" }, externalRef: `DEV-${number - 1700}`, ...draft }, "manual", at(addDays(today, -daysAgo), "08:00"));
    data.orders.push(order);
    return order;
  };

  // Una tienda con entrega y tres recogidas distintas.
  add(2001, 1, { shopId: "e1", original: "pdf", reason: "Cambio de modelo", lines: [line("Lavadora 7 kg", 1, { model: "LAV-700", serials: ["LV-70013"] })], exchangeRef: invoice("s1"), instructions: "Se cambia por la lavadora que se entrega hoy." });
  add(2002, 3, { shopId: "e1", original: "pdf", reason: "Devolución del cliente", lines: [line("Frigorífico combi", 1, { model: "FRI-320", serials: ["FR-32077"] })], checks: { embalaje: "obligatorio" }, documents: ["autorizacion_devolucion.pdf"], note: "El cliente final ya tiene su abono." });
  add(2003, 2, { shopId: "e1", original: "foto", reason: "Pantalla rota en exposición", lines: [line("Televisor 50\"", 1, { model: "TV-50", serials: ["TV-50921"] })], instructions: "Sin condiciones de estado ni embalaje." });
  // La tienda tiene otra entrega mañana.
  add(2004, 4, { shopId: "e3", original: "pdf", reason: "Pedido equivocado", lines: [line("Mesa de comedor", 1, { model: "MES-160" })], required: ["Juego de patas"], excluded: ["Sillas"] });
  // Tres unidades con serie propia y el mismo modelo.
  add(2005, 2, { shopId: "e6", original: "pdf", reason: "Fin de alquiler", lines: [line("Terminal de pago", 3, { model: "TP-9", serials: ["TP-9001", "TP-9002", "TP-9003"] })], destination: { type: "taller", name: "Taller de revisión" } });
  // Seis meses sin embalaje.
  const old = add(2006, 182, { shopId: "e11", original: "pdf", reason: "Avería en garantía", lines: [line("Lavavajillas 60 cm", 1, { model: "LVJ-60", serials: ["LJ-60110"] })], checks: { embalaje: "obligatorio" } });
  history(old, "s11", 26, 7, "embalaje", "La tienda sigue esperando la caja original.");
  add(2007, 5, { shopId: "e5", reason: "Retorno de envases", lines: [line("Palé vacío", 4, { measure: "palé", model: "EUR 80×120" })] });
  const waiting = add(2008, 9, { shopId: "e13", original: "pdf", reason: "Tapicería defectuosa", lines: [line("Sofá de 3 plazas", 1)], destination: { type: "tienda", name: "Muebles Rivera" } });
  history(waiting, "s13", 1, 3, "cerrado", "Persiana bajada.");
  waiting.wait = { mode: "oficina" };

  // En camino al almacén. Una lleva demasiado tiempo.
  const moving = add(2009, 6, { shopId: "e7", original: "pdf", reason: "Exceso de pedido", lines: [line("Colchón 150×190", 2, { model: "COL-150" })] });
  collect(moving, "s7", at(today, "09:42"));
  const late = add(2010, 8, { shopId: "e14", original: "pdf", reason: "Barriles vacíos", lines: [line("Barril vacío", 6, { model: "BAR-30" })] });
  collect(late, "s14", at(addDays(today, -4), "12:10"));

  // Servicio periódico: esta semana genera su propia orden.
  data.recurring.push({ id: "rec1", shopId: "e10", name: "Mantelería semanal", line: { product: "Saco de mantelería", model: "", qty: 5, measure: "saco", serial: false, weighed: true }, everyDays: 7, next: today, active: true });
  if (config.recurring) generateRecurring(data, at(today, "07:00"));

  // Petición de permiso de otra ruta.
  if (config.unplanned === "autorizacion")
    data.requests.push({
      id: "req-demo1", kind: "imprevista", shopId: "e14", visitId: "v-s14", product: "Expositor de vinos", model: "EXP-4", qty: 1, measure: "ud", serial: false, reason: "La tienda dice que el proveedor lo retira hoy.", photo: true,
      by: who("w5"), at: at(today, "09:55"), status: "pendiente", messages: [],
    });

  linkWaiting(data, at(today, "07:30"));
  for (const order of data.orders) order.history.sort((a, b) => a.at.localeCompare(b.at));
  // Una empresa empieza solo con datos de lo que ha elegido.
  if (!config.modules.recogidas) {
    Object.assign(data, { orders: [], requests: [], recurring: [], sends: [], receipts: [], alerts: [], runs: [], incidents: [], reports: [], differences: [] });
    data.visits = data.visits.filter((v) => v.stopId);
  }
  if (!config.modules.entregas) {
    Object.assign(deliveries, { stops: [], sends: [], returns: [], held: [], closings: [], incidents: [], reports: [], runs: [] });
    data.visits = data.visits.filter((v) => visitOrders(data, v.id).length).map((v) => ({ ...v, stopId: undefined }));
  }
  return data;

  function pastVisit(stopId: string, when: string): Visit {
    const model = visits.find((v) => v.stopId === stopId)!;
    const visit: Visit = { ...structuredClone(model), id: `v-${stopId}-${when.slice(0, 10)}`, date: when.slice(0, 10), stopId: undefined, status: "terminada", leftAt: when, history: [{ at: when, text: "Visita terminada (datos de ejemplo)" }] };
    data.visits.push(visit);
    return visit;
  }

  /** Intentos fallidos anteriores de una misma orden: la orden es una y los intentos se acumulan. */
  function history(order: Order, stopId: string, times: number, every: number, reason: FailReason, detail: string) {
    for (let n = times; n >= 1; n--) {
      const when = at(addDays(today, -n * every), "10:30");
      const visit = pastVisit(stopId, when);
      order.attempts.push({
        id: `${order.id}-a${times - n + 1}`, orderId: order.id, taskId: `${order.id}-t${times - n + 1}`, visitId: visit.id, at: when, by: who("w5"), outcome: "no_recogida", reason, detail, lines: [], checks: reason === "embalaje" ? { embalaje: "no" } : {}, unitIds: [],
        evidence: reason === "cerrado" ? { photos: ["extra"], exception: { missing: ["firma_comercio", "receptor"], reason: "Comercio cerrado" } } : { photos: ["sello"], shopSignature: "demo", receiver: "Encargado de tienda", shopNotes: detail },
      });
      order.history.push({ at: when, text: `No recogido: ${reason === "embalaje" ? "falta el embalaje exigido" : "comercio cerrado"} · Nuria Cano` });
    }
  }

  /** Recogida completa que ya va en el vehículo. */
  function collect(order: Order, stopId: string, when: string) {
    const visit = when.slice(0, 10) === today ? visits.find((v) => v.stopId === stopId)! : pastVisit(stopId, when);
    const by = who(stopId === "s7" ? "w3" : "w5");
    const attempt: Attempt = {
      id: `${order.id}-a1`, orderId: order.id, taskId: `${order.id}-t1`, visitId: visit.id, at: when, by, outcome: "completa", lines: order.lines.map((l) => ({ lineId: l.id, qty: l.qty, serials: [] })), checks: {}, unitIds: order.units.map((u) => u.id),
      evidence: { photos: ["mercancia"], driverSignature: "demo" },
    };
    order.attempts.push(attempt);
    for (const unit of order.units) Object.assign(unit, { state: "transito", attemptId: attempt.id, pickedAt: when });
    order.history.push({ at: when, text: `Recogida completa · ${deliveries.workers.find((w) => w.id === by)!.name}` });
    const send = newSend({ stopId: order.id, batch: attempt.id, destination: "panel", recipient: "Oficina (panel de Gestio)", subject: `${deliveries.establishments.find((e) => e.id === order.shopId)!.name} · ${order.code}`, files: attemptFiles(data, config, order, attempt), at: when, review: false });
    data.sends.push(send);
  }
}
