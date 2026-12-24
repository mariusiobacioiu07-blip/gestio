/** Almacén: lo que llega físicamente, su comprobación y las diferencias. */
import { stampVehicle } from "../deliveries/custody";
import { count } from "../common/text";
import type { PickupConfig } from "./config";
import { afterMove, runRules } from "./attempts";
import { amount, closingBlocks, dayText, edit, orderById, quantities, shopById, uid } from "./logic";
import type { Difference, GoodsUnit, Order, PickupData } from "./types";

const clean = (serial?: string) => (serial ?? "").trim().toUpperCase();
const lineOf = (order: Order, id: string) => order.lines.find((l) => l.id === id)!;
/** Serie por la que se reconoce una unidad: la leída al recoger o, si no, la de la orden. */
export const unitSerial = (unit: GoodsUnit) => unit.seen || unit.serial;
const waiting = (order: Order, lineId: string, orderDiffs: Difference[]) =>
  order.units.filter((u) => u.lineId === lineId && u.state === "transito" && !orderDiffs.some((d) => d.unitIds.includes(u.id)));

export type ReceiveInput = { orderId: string; lineId: string; qty: number; serials: string[]; by: string };
/** Por qué no se puede registrar una recepción tal como está. */
export function receiveProblem(data: PickupData, config: PickupConfig, input: ReceiveInput): string | undefined {
  const order = orderById(data, input.orderId);
  if (!order) return "Escanea primero la orden.";
  const line = lineOf(order, input.lineId);
  if (input.qty < 1) return "Indica cuántas unidades han llegado.";
  if (!line.serial || !config.verifySerial) return;
  const read = input.serials.map(clean).filter(Boolean);
  if (read.length < input.qty) return "Lee el número de serie de cada unidad: el código del modelo es igual en todas.";
  if (new Set(read).size < read.length) return "Hay una serie repetida.";
  const used = read.find((s) => data.orders.some((o) => o.units.some((u) => (u.state === "recibido" || u.state === "verificado") && clean(unitSerial(u)) === s)));
  if (used) return `La serie ${used} ya está recibida.`;
  const reported = read.find((s) => data.differences.some((d) => d.status === "abierta" && clean(d.found) === s));
  if (reported) return `La serie ${reported} ya está en una diferencia por resolver.`;
}

function arrive(unit: GoodsUnit, config: PickupConfig, by: string, at: string, serial?: string) {
  unit.state = config.control === "simple" ? "verificado" : "recibido";
  unit.receivedAt = at;
  unit.receivedBy = by;
  if (config.control === "simple") unit.verifiedBy = by;
  if (serial) unit.seen = serial;
}

function differ(data: PickupData, config: PickupConfig, order: Order, input: Omit<Difference, "id" | "orderId" | "status">) {
  data.differences.unshift({ ...input, id: uid("dif"), orderId: order.id, status: "abierta" });
  order.history.push({ at: input.at, text: input.detail });
  runRules(data, config, order, new Set(["diferencia"]), input.at, undefined, [], `${shopById(data, order.shopId).name}, ${order.code}: ${input.detail.charAt(0).toLowerCase()}${input.detail.slice(1)}`);
}

/** Registra lo que ha llegado. Lo que no cuadra se separa; lo que falta sigue en tránsito. */
export const receive = (source: PickupData, config: PickupConfig, input: ReceiveInput, at: string) =>
  edit(source, (data) => {
    if (receiveProblem(data, config, input)) return false;
    const order = orderById(data, input.orderId)!;
    const line = lineOf(order, input.lineId);
    const open = () => data.differences.filter((d) => d.orderId === order.id && d.status === "abierta" && d.kind !== "tras_anulacion");
    let received = 0;
    if (line.serial && config.verifySerial) {
      const strangers: string[] = [];
      for (const serial of input.serials.map(clean).filter(Boolean).slice(0, input.qty)) {
        const free = waiting(order, line.id, open());
        const unit = free.find((u) => clean(unitSerial(u)) === serial) ?? free.find((u) => !unitSerial(u));
        if (!unit) strangers.push(serial);
        else {
          arrive(unit, config, input.by, at, serial);
          received += 1;
        }
      }
      for (const serial of strangers) {
        const expected = waiting(order, line.id, open())[0];
        if (expected)
          differ(data, config, order, { kind: "serie", lineId: line.id, unitIds: [expected.id], product: line.product, found: serial, qty: 1, at, by: input.by, detail: `Serie incorrecta de ${line.product}: llega ${serial} y se esperaba ${unitSerial(expected)}` });
        else differ(data, config, order, { kind: "sobrante", lineId: line.id, unitIds: [], product: line.product, found: serial, qty: 1, at, by: input.by, detail: `Sobra 1 de ${line.product}, serie ${serial}: no figura como recogida` });
      }
    } else {
      const free = waiting(order, line.id, open()).slice(0, input.qty);
      for (const unit of free) arrive(unit, config, input.by, at);
      received = free.length;
      const extra = input.qty - received;
      if (extra > 0) differ(data, config, order, { kind: "sobrante", lineId: line.id, unitIds: [], product: line.product, qty: extra, at, by: input.by, detail: `Sobran ${amount(extra, line.measure)} de ${line.product}: no figuran como recogidas` });
    }
    if (received) {
      order.history.push({ at, text: `${input.by} recibe ${amount(received, line.measure)} de ${line.product}${config.control === "simple" ? " y lo verifica" : ". Falta la segunda comprobación"}` });
      runRules(data, config, order, new Set(["recibida"]), at, undefined, [], `${order.code}: recibido ${amount(received, line.measure)} de ${line.product}`);
    }
  });

export type Arrival = { key: string; vehicleId?: string; destination: string; orders: { order: Order; /** Basta con verlo. */ ready: number; /** Hay que leer la serie de cada unidad. */ read: number; since: string }[] };
/** Si la empresa no organiza por vehículos, cuenta el de quien recogió: no se juntan furgonetas distintas. */
const vehicleOf = (data: PickupData, order: Order, unit: GoodsUnit) => { const attempt = order.attempts.find((a) => a.id === unit.attemptId); return (attempt && stampVehicle(data.deliveries, attempt)) ?? ""; };
/** Lo que falta por llegar, junto por vehículo y destino. Lo que ya está en una diferencia no se cuenta. */
export function arrivals(data: PickupData, config: PickupConfig): Arrival[] {
  const parked = new Set(data.differences.filter((d) => d.status === "abierta" && d.kind !== "tras_anulacion").flatMap((d) => d.unitIds));
  const groups = new Map<string, Arrival>();
  for (const order of data.orders) {
    const units = order.units.filter((u) => u.state === "transito" && !parked.has(u.id));
    if (!units.length) continue;
    const bySerial = new Set(order.lines.filter((l) => l.serial && config.verifySerial).map((l) => l.id));
    const trips = new Map<string, GoodsUnit[]>();
    for (const u of units) {
      const vehicle = vehicleOf(data, order, u);
      trips.set(vehicle, [...(trips.get(vehicle) ?? []), u]);
    }
    for (const [vehicleId, own] of trips) {
      const key = `${vehicleId}|${order.destination.name}`;
      if (!groups.has(key)) groups.set(key, { key, vehicleId: vehicleId || undefined, destination: order.destination.name, orders: [] });
      const read = own.filter((u) => bySerial.has(u.lineId)).length;
      groups.get(key)!.orders.push({ order, ready: own.length - read, read, since: dayText(own.map((u) => u.pickedAt ?? "").sort()[0]) });
    }
  }
  return [...groups.values()];
}

/** «Ha llegado todo»: recibe de una vez lo esperado de un vehículo. Las series exigidas y la segunda comprobación siguen pendientes. */
export const receiveAll = (source: PickupData, config: PickupConfig, input: { key: string; by: string }, at: string) =>
  edit(source, (data) => {
    const group = arrivals(data, config).find((g) => g.key === input.key);
    if (!group?.orders.some((o) => o.ready)) return false;
    let total = 0;
    for (const { order, ready } of group.orders) {
      if (!ready) continue;
      const parked = data.differences.filter((d) => d.orderId === order.id && d.status === "abierta" && d.kind !== "tras_anulacion");
      const done: string[] = [];
      for (const line of order.lines) {
        if (line.serial && config.verifySerial) continue;
        const units = waiting(order, line.id, parked).filter((u) => vehicleOf(data, order, u) === (group.vehicleId ?? ""));
        if (!units.length) continue;
        for (const unit of units) arrive(unit, config, input.by, at);
        total += units.length;
        done.push(`${amount(units.length, line.measure)} de ${line.product}`);
      }
      order.history.push({ at, text: `${input.by} recibe ${done.join(", ")} en una confirmación conjunta del vehículo${config.control === "simple" ? " y lo verifica" : ". Falta la segunda comprobación"}` });
      runRules(data, config, order, new Set(["recibida"]), at, undefined, [], `${order.code}: recibido ${done.join(", ")}`);
    }
    data.log.unshift({ at, text: `${input.by} confirma de una vez ${count(total, "unidad llegada", "unidades llegadas")} de recogidas.` });
  });

/** Segunda comprobación de varias órdenes. Cada persona solo puede verificar lo que recibió otra. */
export const verifyAll = (source: PickupData, by: string, at: string) =>
  edit(source, (data) => {
    let total = 0;
    for (const order of data.orders) {
      const units = order.units.filter((u) => u.state === "recibido" && u.receivedBy !== by);
      if (!units.length) continue;
      for (const unit of units) Object.assign(unit, { state: "verificado", verifiedBy: by });
      order.history.push({ at, text: `${by} verifica ${count(units.length, "unidad", "unidades")} en una comprobación conjunta` });
      total += units.length;
    }
    return total > 0;
  });

/** Segunda comprobación, de una persona distinta a la que recibió. */
export const verify = (source: PickupData, orderId: string, by: string, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, orderId)!;
    const units = order.units.filter((u) => u.state === "recibido" && u.receivedBy !== by);
    if (!units.length) return false;
    for (const unit of units) Object.assign(unit, { state: "verificado", verifiedBy: by });
    order.history.push({ at, text: `${by} verifica ${count(units.length, "unidad", "unidades")}` });
  });

/** El almacén da por descargado el vehículo: lo que no ha aparecido queda como faltante, no como cerrado. */
export const reportMissing = (source: PickupData, config: PickupConfig, orderId: string, by: string, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, orderId)!;
    const open = data.differences.filter((d) => d.orderId === orderId && d.status === "abierta" && d.kind !== "tras_anulacion");
    let found = false;
    for (const line of order.lines) {
      const units = waiting(order, line.id, open);
      if (!units.length) continue;
      found = true;
      const serials = units.map(unitSerial).filter(Boolean).join(", ");
      differ(data, config, order, { kind: "faltante", lineId: line.id, unitIds: units.map((u) => u.id), product: line.product, qty: units.length, at, by, detail: `Falta${units.length > 1 ? "n" : ""} ${amount(units.length, line.measure)} de ${line.product}${serials ? ` (${serials})` : ""}` });
    }
    return found;
  });

export const resolutionsFor = (data: PickupData, difference: Difference): { id: string; label: string }[] => {
  if (difference.kind === "faltante") return [{ id: "sigue", label: "Sigue en el vehículo: se recibirá después" }, { id: "tienda", label: "No llegó a salir de la tienda" }, { id: "baja", label: "Se da por perdida" }];
  if (difference.kind === "serie") return [{ id: "aceptar", label: "Es la unidad correcta: corregir la serie" }, { id: "apartar", label: "Es otra unidad: apartarla y seguir esperando la correcta" }];
  if (difference.kind === "tras_anulacion") return [{ id: "seguir", label: "Continuar hacia el destino" }, { id: "devolver", label: "Devolver a la tienda" }];
  const order = orderById(data, difference.orderId)!;
  const free = order.units.filter((u) => u.lineId === difference.lineId && u.state === "tienda").length;
  return [...(free >= difference.qty ? [{ id: "recogida", label: "Se recogió sin registrarlo: descontarlo del pendiente" }] : []), { id: "apartar", label: "No es de esta orden: apartarlo" }];
};

/** Una persona decide, con motivo. Nada de lo registrado se borra. */
export const resolveDifference = (source: PickupData, config: PickupConfig, input: { id: string; resolution: string; by: string; reason: string }, at: string) =>
  edit(source, (data) => {
    const difference = data.differences.find((d) => d.id === input.id)!;
    const option = resolutionsFor(data, difference).find((r) => r.id === input.resolution);
    if (difference.status !== "abierta" || !option || !input.reason.trim()) return false;
    const order = orderById(data, difference.orderId)!;
    const units = order.units.filter((u) => difference.unitIds.includes(u.id));
    if (input.resolution === "tienda") for (const u of units) Object.assign(u, { state: "tienda", attemptId: undefined, pickedAt: undefined, seen: undefined, damaged: undefined });
    if (input.resolution === "baja") for (const u of units) u.state = "baja";
    if (input.resolution === "aceptar") for (const u of units) arrive(u, config, difference.by, at, difference.found);
    if (input.resolution === "devolver") for (const u of units) u.state = "devolver";
    if (input.resolution === "recogida")
      for (const u of order.units.filter((x) => x.lineId === difference.lineId && x.state === "tienda").slice(0, difference.qty)) {
        u.pickedAt = at;
        arrive(u, config, difference.by, at, difference.found);
        difference.unitIds.push(u.id);
      }
    Object.assign(difference, { status: "resuelta", resolution: option.label, resolvedBy: input.by, resolvedAt: at, reason: input.reason.trim() });
    order.history.push({ at, text: `${input.by} resuelve la diferencia de ${difference.product}: ${option.label.toLowerCase()}. ${input.reason.trim()}` });
    if (input.resolution === "tienda" || input.resolution === "recogida") afterMove(data, config, order, at, true);
    // Si se devuelve lo que se recogió, la orden queda como estaba al anularla.
    if (difference.kind === "tras_anulacion" && input.resolution === "seguir" && !quantities(order).shop) for (const c of order.cancellations.filter((x) => x.status === "pendiente")) Object.assign(c, { status: "rechazada", decidedBy: input.by, decidedAt: at, decision: "La mercancía ya se había recogido" });
  });

/** La tienda ha recuperado lo que se recogió después de anular. */
export const confirmReturned = (source: PickupData, orderId: string, by: string, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, orderId)!;
    const units = order.units.filter((u) => u.state === "devolver");
    if (!units.length) return false;
    for (const u of units) u.state = "anulado";
    for (const c of order.cancellations.filter((x) => x.status === "pendiente")) Object.assign(c, { status: "validada", decidedBy: by, decidedAt: at, decision: "Mercancía devuelta a la tienda", units: units.length });
    order.history.push({ at, text: `${by} confirma la devolución de ${count(units.length, "unidad", "unidades")} a la tienda` });
    if (order.units.every((u) => u.state === "anulado")) close(order, by, at);
  });

export const confirmWeight = (source: PickupData, orderId: string, weight: number, by: string, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, orderId)!;
    if (!(weight > 0) || order.weight === weight) return false;
    order.history.push({ at, text: `${by} confirma el peso en destino: ${weight.toLocaleString("es-ES")} kg${order.weight ? ` (antes ${order.weight.toLocaleString("es-ES")} kg)` : ""}` });
    order.weight = weight;
  });

export function close(order: Order, by: string, at: string) {
  order.closedAt = at;
  order.task = undefined;
  order.history.push({ at, text: `Orden cerrada por ${by}` });
}
/** Solo se cierra con todos los saldos, recepciones y diferencias resueltos. */
export const closeOrder = (source: PickupData, orderId: string, by: string, at: string) =>
  edit(source, (data) => {
    const order = orderById(data, orderId)!;
    if (order.closedAt || closingBlocks(data, order).length) return false;
    close(order, by, at);
  });

/** Lo que se espera en destino, con su última fecha de recogida. */
export const expected = (data: PickupData) => data.orders.filter((o) => quantities(o).transit > 0).map((order) => ({ order, since: dayText(order.units.filter((u) => u.state === "transito").map((u) => u.pickedAt!).sort()[0]) }));

/** Busca una orden por el código que se lee en el papel o en el móvil. */
export const findOrder = (data: PickupData, code: string) => data.orders.find((o) => clean(o.code) === clean(code) || o.id === code.trim());
