/**
 * Acciones de la oficina y el almacén, y origen de los datos. Para pasar a servicios reales
 * se sustituye este archivo (y la sincronización de store.tsx) por llamadas a la API.
 */
import { count } from "../common/text";
import type { DeliveryConfig, IntroMethod } from "./config";
import { redeliver } from "./custody";
import { itemJornada, place, soloGroup } from "./assign";
import { destinationName, groupById, openVisit, ruleGroup, shopOf, uid } from "./logic";
import { catalogLine, createSeed, emptyEvidence } from "./seed";
import type { Data, Doc, Establishment, FileFormat, Line, Stop, Unit } from "./types";

export const loadData = (today: string, config: DeliveryConfig): Data => createSeed(today, config);

export type Draft = {
  client: string;
  address: string;
  invoiceRef: string;
  lines: { name: string; qty: number; price: number }[];
  date: string;
  groupId?: string;
  /** Formato del documento importado. Sin él no hay original que enseñar. */
  file?: FileFormat;
};

export const invoiceExists = (data: Data, invoiceRef: string) =>
  data.stops.some((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === invoiceRef.trim().toLowerCase()));

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const newShop = (name: string, address: string): Establishment => ({ id: uid("e"), name: name.trim(), address: address.trim(), phone: "000 111 999", zone: "Centro", sector: "otro", notes: "" });

function newDoc(stopId: string, invoiceRef: string, lines: Draft["lines"], file?: FileFormat): Doc {
  const number = invoiceRef.trim().replace(/^F-/i, "");
  return {
    id: `${stopId}-d0`,
    orderRef: `P-${number}`,
    invoiceRef: invoiceRef.trim(),
    noteRef: `A-${number}`,
    lines: lines.map((l, i): Line => ({ id: `${stopId}-l${i}`, ref: "", barcode: "", serial: false, ...catalogLine(l.name), name: l.name, qty: l.qty, price: l.price })),
    ...(file && { files: { factura: file } }),
  };
}

/**
 * Crea entregas. Las facturas de un mismo establecimiento y fecha van a una sola visita.
 * Las facturas repetidas se descartan. Devuelve cuántas se crearon y cuántas sobraban.
 */
export function addDeliveries(source: Data, config: DeliveryConfig, drafts: Draft[], at: string, origin: string) {
  const data: Data = structuredClone(source);
  const unit = config.assignBy;
  let created = 0;
  let duplicated = 0;
  for (const draft of drafts) {
    if (invoiceExists(data, draft.invoiceRef)) {
      duplicated += 1;
      continue;
    }
    // Un establecimiento es el mismo solo si coinciden nombre y dirección.
    let shop = data.establishments.find((e) => sameText(e.name, draft.client) && sameText(e.address, draft.address));
    if (!shop) {
      shop = newShop(draft.client, draft.address);
      data.establishments.push(shop);
    }
    const stopId = uid("s");
    const doc = newDoc(stopId, draft.invoiceRef, draft.lines, draft.file);
    const existing = openVisit(data, unit, shop.id, draft.date, draft.groupId);
    const groupId = draft.groupId ?? existing?.assigned[unit] ?? soloGroup(data, config) ?? (config.autoAssign ? ruleGroup(data, unit, shop.zone).id : undefined);
    const text = `${origin}: ${doc.invoiceRef}${groupId && !draft.groupId && !existing && !config.solo ? ` · asignada por regla de zona a ${groupById(data, unit, groupId)!.name}` : ""}`;
    if (existing) {
      if (!existing.org) existing.assigned[unit] ??= groupId;
      existing.docs.push(doc);
      existing.history.push({ at, text });
    } else {
      data.stops.push({ id: stopId, date: draft.date, establishmentId: shop.id, assigned: groupId ? { [unit]: groupId } : {}, order: data.stops.length, docs: [doc], resolutions: {}, history: [{ at, text }] });
    }
    created += 1;
  }
  if (created) data.log.unshift({ id: uid("log"), at, text: `${origin}: ${count(created, "factura incorporada", "facturas incorporadas")}.` });
  return { data, created, duplicated };
}

export type ImportRow = Omit<Draft, "date" | "groupId"> & { doubt?: string };

/** Contenido ficticio de cada método de entrada. Ningún archivo se abre ni se sube. */
export function sampleImport(data: Data, method: IntroMethod): { file: string; rows: ImportRow[] } {
  const format = ({ pdf: "pdf", masiva: "pdf", correo: "pdf", foto: "foto" } as Partial<Record<IntroMethod, FileFormat>>)[method];
  const { file, rows } = sampleRows(data, method);
  return { file, rows: format ? rows.map((r) => ({ ...r, file: format })) : rows };
}
function sampleRows(data: Data, method: IntroMethod): { file: string; rows: ImportRow[] } {
  const row = (shopId: string, invoiceRef: string, name: string, qty: number, price: number): ImportRow => {
    const shop = data.establishments.find((e) => e.id === shopId)!;
    return { client: shop.name, address: shop.address, invoiceRef, lines: [{ name, qty, price }] };
  };
  const fresh = (client: string, address: string, invoiceRef: string, name: string, qty: number, price: number, doubt?: string): ImportRow => ({ client, address, invoiceRef, lines: [{ name, qty, price }], doubt });
  const repeated = row("e1", data.stops[0].docs[0].invoiceRef, "Microondas 23 L", 1, 119);

  // Una empresa grande no importa seis facturas: el lote trae dos por cliente.
  if (["masiva", "excel", "csv"].includes(method) && data.establishments.length > 100)
    return { file: `entregas_del_dia${method === "masiva" ? "" : method === "excel" ? ".xlsx" : ".csv"} (${data.establishments.length * 2 + 1} facturas)`, rows: [...data.establishments.flatMap((e, i) => ["Paquete mediano", "Paquete pequeño"].map((name, n): ImportRow => ({ client: e.name, address: e.address, invoiceRef: `F-${60001 + i * 2 + n}`, lines: [{ name, qty: 1 + (i % 4), price: 12 }] }))), repeated] };

  switch (method) {
    case "pdf":
      return { file: "albaranes_proveedor.pdf", rows: [row("e3", "F-3101", "Silla tapizada", 4, 55), fresh("Tienda Sol", "Calle Lima, 1?, Ciudad Demo", "F-3102", "Caja de conservas", 6, 28, "Número de calle poco legible"), repeated] };
    case "excel":
      return { file: "entregas_del_dia.xlsx", rows: [row("e5", "F-3201", "Agua 1,5 L (pack 6)", 20, 3), row("e4", "F-3202", "Caja de pasta 20 u", 5, 22), fresh("Kiosco Alameda", "Plaza del Reloj, 2, Ciudad Demo", "F-3203", "Caja de galletas", 3, 31)] };
    case "csv":
      return { file: "pedidos.csv", rows: [row("e6", "F-3301", "Paquete mediano", 8, 18), row("e10", "F-3302", "Café en grano 5 kg", 2, 61), repeated] };
    case "masiva":
      return {
        file: "lote_semanal (6 archivos)",
        rows: [
          row("e3", "F-3401", "Mesa de comedor", 1, 210), row("e7", "F-3402", "Estantería modular", 2, 98), row("e8", "F-3403", "Saco de arroz 10 kg", 10, 17),
          row("e11", "F-3404", "Televisor 50\"", 1, 399), row("e14", "F-3405", "Vino tinto (caja 6)", 4, 42), repeated,
        ],
      };
    case "foto":
      return { file: "IMG_0421.jpg", rows: [fresh("Panadería Trigo", "Calle Hornos, 6, Ciudad Demo", "F-3001", "Palé de harina", 1, 190, "La cantidad podría ser 1 o 7")] };
    case "qr":
      return { file: "Código QR del pedido", rows: [row("e12", "F-3801", "Sobre certificado", 12, 6)] };
    case "barras":
      return { file: "Código de barras de la factura", rows: [row("e14", "F-3901", "Cerveza (barril 30 L)", 3, 88)] };
    case "correo":
      return { file: "Correo de pedidos@proveedor.test", rows: [row("e7", "F-3501", "Colchón 150×190", 2, 310)] };
    case "erp":
      return { file: "ERP de la empresa (ficticio)", rows: [row("e11", "F-3601", "Lavadora 8 kg", 1, 389), row("e13", "F-3602", "Sofá de 3 plazas", 1, 620)] };
    case "api":
      return { file: "POST /v1/entregas", rows: [row("e15", "F-3701", "Caja frágil", 5, 40)] };
    default:
      return { file: "", rows: [] };
  }
}

/** Deja la asignación como está, aunque sea de una organización anterior. */
export const keepGroup = "como-esta";
export function updateStop(source: Data, config: DeliveryConfig, stopId: string, changes: { date: string; groupId?: string; phone: string; address: string; notes: string }, at: string): Data {
  const data: Data = structuredClone(source);
  const unit = config.assignBy;
  const stop = data.stops.find((s) => s.id === stopId)!;
  const shop = shopOf(data, stop);
  const name = (id?: string) => groupById(data, unit, id)?.name ?? "sin asignar";
  const previous = stop.assigned[unit];
  const moved = changes.groupId !== keepGroup && (Boolean(stop.org) || previous !== changes.groupId);
  const before = itemJornada(data, config, stop)?.name ?? "sin asignar";
  if (moved) stop.history.push({ at, text: `Reasignada: ${before} → ${name(changes.groupId)}` });
  if (stop.date !== changes.date) stop.history.push({ at, text: `Fecha cambiada a ${changes.date}` });
  if (shop.phone !== changes.phone || shop.address !== changes.address || shop.notes !== changes.notes) stop.history.push({ at, text: "Datos del cliente modificados" });
  const again = stop.date !== changes.date && changes.date >= data.today ? data.held.filter((h) => h.stopId === stop.id && h.status === "abierta" && stop.resolutions[h.docId]) : [];
  if (!again.length || again.length < stop.docs.length) stop.date = changes.date;
  if (moved) place(stop, unit, changes.groupId);
  Object.assign(shop, { phone: changes.phone, address: changes.address, notes: changes.notes });
  // Dar otra fecha a lo que no se entregó es programar otro intento: si no, llegaría al móvil sin poder confirmarse.
  return again.length === stop.docs.length && again.length ? redeliver(data, config, { ids: again.map((h) => h.id), date: changes.date, by: "La oficina" }, at) : data;
}

/** Regla de asignación de ejemplo: cada entrega libre va al grupo de su zona. */
export function autoAssign(source: Data, unit: Unit, at: string) {
  const data: Data = structuredClone(source);
  let assigned = 0;
  for (const stop of data.stops.filter((s) => !s.org && !groupById(data, unit, s.assigned[unit]))) {
    const group = ruleGroup(data, unit, shopOf(data, stop).zone);
    const visit = openVisit(data, unit, stop.establishmentId, stop.date, group.id, stop.id);
    if (visit?.assigned[unit]) {
      visit.docs.push(...stop.docs);
      Object.assign(visit.resolutions, stop.resolutions);
      visit.history.push({ at, text: `Unida por regla de zona: ${stop.docs.map((d) => d.invoiceRef).join(", ")}` });
      visit.discrepancies = [...(visit.discrepancies ?? []), ...(stop.discrepancies ?? [])];
      for (const item of [...data.sends, ...data.returns, ...data.incidents]) if (item.stopId === stop.id) item.stopId = visit.id;
      data.stops = data.stops.filter((s) => s.id !== stop.id);
    } else {
      place(stop, unit, group.id);
      stop.history.push({ at, text: `Asignada por regla de zona a ${group.name}` });
    }
    assigned += 1;
  }
  return { data, assigned };
}

/** Aprobar un registro libera sus envíos retenidos, no los de otras facturas. */
export function approveSends(source: Data, stopId: string, batch: string, at: string): Data {
  const data: Data = structuredClone(source);
  for (const send of data.sends.filter((s) => s.stopId === stopId && s.batch === batch && s.status === "revision")) {
    send.status = "en_cola";
    send.history.push({ at, text: "Aprobado en el panel; en cola de envío" });
  }
  data.stops.find((s) => s.id === stopId)?.history.push({ at, text: "Documentación aprobada" });
  return data;
}

export function retrySend<T extends Pick<Data, "sends">>(source: T, sendId: string, at: string): T {
  const data = structuredClone(source);
  const send = data.sends.find((s) => s.id === sendId)!;
  if (send.status !== "error") return source;
  send.status = "en_cola";
  send.history.push({ at, text: "Reintento solicitado" });
  return data;
}

/** Simula la entrega de los envíos en cola. Con `fail`, el primero da error. */
export function deliverSends<T extends Pick<Data, "sends">>(source: T, fail: boolean, at: string): T {
  const data = structuredClone(source);
  // El más antiguo está al final de la lista.
  const queued = data.sends.filter((s) => s.status === "en_cola").reverse();
  queued.forEach((send, i) => {
    const failed = fail && i === 0;
    send.status = failed ? "error" : "enviado";
    send.history.push({ at, text: failed ? `Error: ${destinationName(send.destination)} no responde (simulado)` : "Enviado (simulado)" });
  });
  return data;
}

/** Cierra incidencias con la misma explicación. Sin ella no se cierran: nadie sabría cómo se resolvieron. */
export function closeIncidents(source: Data, input: { ids: string[]; by: string; solution: string }, at: string): Data {
  if (!input.solution.trim() || !source.incidents.some((i) => input.ids.includes(i.id) && i.open)) return source;
  const data: Data = structuredClone(source);
  for (const incident of data.incidents.filter((i) => input.ids.includes(i.id) && i.open)) {
    Object.assign(incident, { open: false, solution: input.solution.trim(), closedBy: input.by, closedAt: at });
    data.stops.find((s) => s.id === incident.stopId)?.history.push({ at, text: `${input.by} resuelve «${incident.title}»: ${input.solution.trim()}` });
  }
  return data;
}

/**
 * Entrega creada desde el móvil. Con fotos es un envío rápido y nace confirmada; sin ellas es
 * un alta que queda pendiente.
 */
export function mobileStop(
  data: Data,
  config: DeliveryConfig,
  input: { client: string; invoiceRef: string; groupId?: string; by: string; pages?: number; signature?: string; signed?: string[]; lines?: Draft["lines"] },
  at: string,
) {
  const id = uid("m");
  // Si el nombre coincide con un único cliente conocido, se reutiliza en vez de duplicarlo.
  const known = data.establishments.filter((e) => sameText(e.name, input.client));
  const establishment = known.length === 1 ? known[0] : newShop(input.client, "Sin dirección previa");
  const doc = newDoc(id, input.invoiceRef, input.lines ?? []);
  const stop: Stop = {
    id, date: data.today, establishmentId: establishment.id, assigned: input.groupId ? { [config.assignBy]: input.groupId } : {}, order: data.stops.length, docs: [doc], resolutions: {},
    history: [{ at, text: input.pages ? "Entrega rápida creada en el móvil" : "Alta desde el móvil" }],
  };
  if (input.pages) {
    stop.quick = true;
    stop.resolutions[doc.id] = {
      docId: doc.id, batch: doc.id, outcome: "completa", lines: [], by: input.by, at,
      evidence: { ...emptyEvidence(), photos: Array.from({ length: input.pages }, () => "documento" as const), recognized: input.invoiceRef, signature: input.signature, signed: input.signed },
    };
  }
  return { stop, establishment };
}
