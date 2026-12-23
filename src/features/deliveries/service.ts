/**
 * Acciones de la oficina y el almacén, y origen de los datos. Para pasar a servicios reales
 * se sustituye este archivo (y la sincronización de store.tsx) por llamadas a la API.
 */
import { createSeed, emptyEvidence } from "./seed";
import { openVisit, uid } from "./logic";
import type { Data, Doc, Establishment, Line, Sector, Stop } from "./types";

export const loadData = (today: string): Data => createSeed(today);

export type Draft = {
  client: string;
  address: string;
  invoiceRef: string;
  lines: { name: string; qty: number; price: number }[];
  date: string;
  routeId?: string;
};

export const invoiceExists = (data: Data, invoiceRef: string) =>
  data.stops.some((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === invoiceRef.trim().toLowerCase()));

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Crea entregas. Las facturas de un mismo establecimiento y fecha van a una sola visita.
 * Las facturas repetidas se descartan. Devuelve cuántas se crearon y cuántas sobraban.
 */
export function addDeliveries(source: Data, drafts: Draft[], at: string) {
  const data: Data = structuredClone(source);
  let created = 0;
  let duplicated = 0;
  for (const draft of drafts) {
    if (invoiceExists(data, draft.invoiceRef)) {
      duplicated += 1;
      continue;
    }
    // Un establecimiento es el mismo solo si coinciden nombre y dirección.
    let shop: Establishment | undefined = data.establishments.find((e) => sameText(e.name, draft.client) && sameText(e.address, draft.address));
    if (!shop) {
      shop = { id: uid("e"), name: draft.client.trim(), address: draft.address.trim(), phone: "000 111 999", zone: "Centro", sector: "otro" as Sector, notes: "" };
      data.establishments.push(shop);
    }
    const stopId = uid("s");
    const lines: Line[] = draft.lines.map((l, i) => ({ id: `${stopId}-l${i}`, ref: `NEW-${i + 1}`, name: l.name, qty: l.qty, price: l.price, barcode: `84399${String(i).padStart(8, "0")}`, serial: false }));
    const doc: Doc = { id: `${stopId}-d0`, orderRef: `P-${draft.invoiceRef.replace(/^F-/i, "")}`, invoiceRef: draft.invoiceRef.trim(), noteRef: `A-${draft.invoiceRef.replace(/^F-/i, "")}`, lines };
    const existing = openVisit(data, shop.id, draft.date, draft.routeId);
    if (existing) {
      existing.routeId ??= draft.routeId;
      existing.docs.push(doc);
      existing.history.push({ at, text: `Añadida la factura ${doc.invoiceRef}` });
    } else {
      data.stops.push({ id: stopId, date: draft.date, establishmentId: shop.id, routeId: draft.routeId, order: data.stops.length, docs: [doc], resolutions: {}, documentState: "none", history: [{ at, text: "Entrega creada" }] });
    }
    created += 1;
  }
  return { data, created, duplicated };
}

/** Archivo de ejemplo: dos filas correctas, una dudosa y una que repite una factura existente. */
export function sampleImport(data: Data) {
  const known = (id: string) => data.establishments.find((e) => e.id === id)!;
  const row = (shopId: string, invoiceRef: string, name: string, qty: number, price: number) => ({
    client: known(shopId).name, address: known(shopId).address, invoiceRef, lines: [{ name, qty, price }],
  });
  return [
    row("e3", "F-3001", "Silla tapizada", 4, 55),
    row("e5", "F-3002", "Agua 1,5 L (pack 6)", 20, 3),
    { client: "Tienda Sol", address: "Calle Lima, 1?, Ciudad Demo", invoiceRef: "F-3003", lines: [{ name: "Caja de conservas", qty: 6, price: 28 }], doubt: "Número de calle poco legible" },
    { ...row("e1", data.stops[0].docs[0].invoiceRef, "Microondas 23 L", 1, 119) },
  ];
}

export function updateStop(source: Data, stopId: string, changes: { date: string; routeId?: string; phone: string; address: string; notes: string }, at: string): Data {
  const data: Data = structuredClone(source);
  const stop = data.stops.find((s) => s.id === stopId)!;
  const shop = data.establishments.find((e) => e.id === stop.establishmentId)!;
  const route = (id?: string) => data.routes.find((r) => r.id === id)?.name ?? "sin asignar";
  if (stop.routeId !== changes.routeId) stop.history.push({ at, text: `Reasignada: ${route(stop.routeId)} → ${route(changes.routeId)}` });
  if (stop.date !== changes.date) stop.history.push({ at, text: `Fecha cambiada a ${changes.date}` });
  if (shop.phone !== changes.phone || shop.address !== changes.address || shop.notes !== changes.notes) stop.history.push({ at, text: "Datos del cliente modificados" });
  Object.assign(stop, { date: changes.date, routeId: changes.routeId });
  Object.assign(shop, { phone: changes.phone, address: changes.address, notes: changes.notes });
  return data;
}

/** Regla de asignación de ejemplo: cada entrega libre va a la ruta de su zona. */
export function autoAssign(source: Data, at: string) {
  const data: Data = structuredClone(source);
  let assigned = 0;
  for (const stop of data.stops.filter((s) => !s.routeId)) {
    const shop = data.establishments.find((e) => e.id === stop.establishmentId)!;
    const route = data.routes.find((r) => r.zone === shop.zone) ?? data.routes[0];
    const visit = openVisit(data, shop.id, stop.date, route.id, stop.id);
    if (visit?.routeId) {
      visit.docs.push(...stop.docs);
      Object.assign(visit.resolutions, stop.resolutions);
      visit.history.push({ at, text: `Unida por regla de zona: ${stop.docs.map((d) => d.invoiceRef).join(", ")}` });
      data.stops = data.stops.filter((s) => s.id !== stop.id);
    } else {
      stop.routeId = route.id;
      stop.history.push({ at, text: `Asignada por regla de zona a ${route.name}` });
    }
    assigned += 1;
  }
  return { data, assigned };
}

export function approveDocuments(source: Data, stopId: string, destination: string, at: string): Data {
  const data: Data = structuredClone(source);
  const stop = data.stops.find((s) => s.id === stopId)!;
  stop.documentState = "sent";
  stop.sentTo = destination;
  stop.history.push({ at, text: `Documentación aprobada y enviada a ${destination} (simulado)` });
  return data;
}

export function receiveReturn(source: Data, returnId: string, at: string): Data {
  const data: Data = structuredClone(source);
  const item = data.returns.find((r) => r.id === returnId)!;
  item.status = "recibido";
  item.receivedAt = at;
  data.stops.find((s) => s.id === item.stopId)?.history.push({ at, text: `Almacén recibe ${item.qty} × ${item.product}` });
  return data;
}

export function closeIncident(source: Data, incidentId: string): Data {
  const data: Data = structuredClone(source);
  data.incidents.find((i) => i.id === incidentId)!.open = false;
  return data;
}

/** Entrega rápida: nace ya confirmada con la foto del documento. */
export function quickStop(data: Data, input: { client: string; invoiceRef: string; routeId: string; by: string; pages: number }, at: string) {
  const id = uid("q");
  // Si el nombre coincide con un único cliente conocido, se reutiliza en vez de duplicarlo.
  const known = data.establishments.filter((e) => sameText(e.name, input.client));
  const establishment: Establishment = known.length === 1 ? known[0] : { id: uid("e"), name: input.client, address: "Sin dirección previa", phone: "000 111 999", zone: "", sector: "otro", notes: "" };
  const doc: Doc = { id: `${id}-d0`, orderRef: "—", invoiceRef: input.invoiceRef, noteRef: "—", lines: [] };
  const stop: Stop = {
    id, date: data.today, establishmentId: establishment.id, routeId: input.routeId, order: data.stops.length, docs: [doc], quick: true, documentState: "none",
    resolutions: { [doc.id]: { docId: doc.id, outcome: "completa", lines: [], by: input.by, at, evidence: { ...emptyEvidence(), photos: Array.from({ length: input.pages }, () => "albaran" as const), recognized: input.invoiceRef } } },
    history: [{ at, text: "Entrega rápida creada en el móvil" }],
  };
  return { stop, establishment };
}
