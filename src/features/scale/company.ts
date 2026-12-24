/**
 * Empresa grande de ejemplo, para comprobar que Gestio sirve con cientos de operaciones a la vez.
 * Todo es inventado y se genera igual cada vez: las cifras de las pruebas se pueden repetir.
 */
import { stampOf } from "../deliveries/assign";
import { syncHeld } from "../deliveries/custody";
import { newSend, zones } from "../deliveries/logic";
import { addDays, emptyEvidence, sampleDoc } from "../deliveries/seed";
import type { Data, Group, Outcome, Sector, Stop, Unit } from "../deliveries/types";
import type { PickupConfig } from "../pickups/config";
import { linkWaiting } from "../pickups/planning";
import { createPickupSeed, emptyPickupEvidence } from "../pickups/seed";
import { buildOrder } from "../pickups/service";
import type { FailReason, PickupData, Visit } from "../pickups/types";

export type Size = { workers: number; vehicles: number; invoices: number; pickups: number };
export const bigSize: Size = { workers: 100, vehicles: 100, invoices: 1000, pickups: 200 };

const first = ["Laura", "Diego", "Marta", "Iván", "Nuria", "Óscar", "Elena", "Pablo", "Sara", "Hugo"];
const last = ["Vidal", "Ruiz", "Solís", "Prieto", "Cano", "Lema", "Ortega", "Bravo", "Molina", "Rey"];
const trades: [string, Sector][] = [["Electro", "electro"], ["Muebles", "muebles"], ["Súper", "alimentacion"], ["Bebidas", "bebidas"], ["Paquetería", "paqueteria"]];
const pad = (n: number, size = 3) => String(n).padStart(size, "0");

export function bigCompany(today: string, config: PickupConfig, size: Size = bigSize): PickupData {
  const data = createPickupSeed(today, config);
  const { deliveries } = data;
  const at = (time: string, day = today) => `${day}T${time}:00`;
  const unit = config.shared.assignBy;
  const list = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
  // Cada visita lleva dos facturas.
  const shops = Math.ceil(size.invoices / 2);

  deliveries.establishments = list(shops, (i) => {
    const [trade, sector] = trades[i % trades.length];
    return { id: `e${i + 1}`, name: `${trade} Demo ${pad(i + 1)}`, address: `Calle de Ejemplo, ${i + 1}, Ciudad Demo`, phone: `000 222 ${pad(i + 1)}`, zone: zones[i % 4], sector, notes: "" };
  });
  deliveries.workers = list(size.workers, (i) => ({ id: `w${i + 1}`, name: `${first[i % 10]} ${last[Math.floor(i / 10) % 10]}${i >= 100 ? ` ${Math.floor(i / 100) + 1}` : ""}`, vehicleId: `v${(i % size.vehicles) + 1}` }));
  deliveries.vehicles = list(size.vehicles, (i) => ({ id: `v${i + 1}`, name: `Furgón ${pad(i + 1)}`, plate: `DEMO-${pad(i + 1)}` }));
  const group = (id: string, name: string, i: number, members: string[]): Group => ({ id, name, members, vehicleId: `v${(i % size.vehicles) + 1}`, zones: [zones[i % 4]], shift: "manana", warehouseId: i % 2 ? "al2" : "al1", branchId: i % 2 ? "dg2" : "dg1" });
  const w = (i: number) => `w${(i % size.workers) + 1}`;
  const half = Math.floor(size.workers / 2);
  deliveries.groups = {
    trabajador: list(size.workers, (i) => group(w(i), deliveries.workers[i].name, i, [w(i)])),
    vehiculo: list(size.vehicles, (i) => group(`v${i + 1}`, `Furgón ${pad(i + 1)} · DEMO-${pad(i + 1)}`, i, [w(i)])),
    ruta: list(Math.min(size.workers, size.vehicles), (i) => group(`rt${i + 1}`, `Ruta ${pad(i + 1)}`, i, [w(i)])),
    pareja: list(half, (i) => group(`p${i + 1}`, `Pareja ${pad(i + 1)}`, i, [w(i * 2), w(i * 2 + 1)])),
    equipo: list(Math.ceil(size.workers / 4), (i) => group(`t${i + 1}`, `Equipo ${pad(i + 1)}`, i, list(4, (n) => w(i * 4 + n)))),
    zona: zones.map((z, i) => ({ ...group(`z-${z}`, `Zona ${z}`, i, list(Math.floor(size.workers / 4), (n) => w(n * 4 + i))), zones: [z] })),
  };
  // Las matrículas y las personas son las de cada lista: con ayudantes, van de dos en dos.
  if (config.shared.assign.includes("ayudante") && unit !== "equipo") for (const g of [...deliveries.groups.ruta, ...deliveries.groups.vehiculo]) { const i = Number(g.members[0].slice(1)) - 1; g.members = i < half ? [w(i * 2), w(i * 2 + 1)] : []; }
  const crews = deliveries.groups[unit].filter((g) => g.members.length);
  // Cada jornada lleva unas cuantas paradas seguidas.
  const crewFor = (i: number) => crews[Math.floor(i / Math.ceil(shops / crews.length)) % crews.length];
  const usual = (i: number): Partial<Record<Unit, string>> => ({ [unit]: crewFor(i).id });
  const visitOf = (stop: Stop, order: number): Visit => ({ id: `v-${stop.id}`, shopId: stop.establishmentId, date: stop.date, assigned: { ...stop.assigned }, order, stopId: stop.id, status: "prevista", history: [{ at: at("06:30"), text: "Visita creada con la entrega (datos de ejemplo)" }] });

  Object.assign(deliveries, { stops: [], sends: [], returns: [], held: [], closings: [], incidents: [], reports: [], runs: [], alerts: [], log: [] } satisfies Partial<Data>);
  Object.assign(data, { orders: [], visits: [], requests: [], recurring: [], sends: [], receipts: [], alerts: [], runs: [], incidents: [], reports: [], differences: [], log: [], nextCode: 5000 + size.pickups });
  if (config.modules.entregas) {
    let invoice = 20000;
    deliveries.stops = deliveries.establishments.map((shop, i): Stop => {
      const id = `s${i + 1}`;
      const docs = [0, 1].slice(0, Math.min(2, size.invoices - i * 2)).map((n) => sampleDoc(id, shop.sector, n, i + 1, (invoice += 1)));
      // Una de cada veinticinco es de ayer y nadie la hizo; tres de cada cincuenta no tienen a nadie.
      return { id, date: i % 25 === 24 ? addDays(today, -1) : today, establishmentId: shop.id, assigned: i % 50 < 3 ? {} : usual(i), order: i, docs, resolutions: {}, history: [{ at: at("06:00"), text: "Entrega creada (datos de ejemplo)" }] };
    });
    const resolve = (stop: Stop, outcome: Outcome) => {
      const g = crews.find((x) => x.id === stop.assigned[unit]);
      const by = g?.members[0] ?? "w1";
      for (const doc of stop.docs)
        stop.resolutions[doc.id] = { docId: doc.id, batch: doc.id, outcome, by, at: at("10:15"), stamp: stampOf(deliveries, config.shared, stop, stop.establishmentId), lines: doc.lines.map((l) => ({ lineId: l.id, delivered: outcome === "completa" ? l.qty : 0, rejected: 0 })), evidence: outcome === "completa" ? { ...emptyEvidence(), photos: ["albaran"], signature: "demo", receiver: "Receptor de ejemplo" } : emptyEvidence() };
      stop.receivedAt = at("10:16");
      syncHeld(deliveries, config.shared, stop, at("10:15"));
    };
    const send = (stop: Stop, status: "revision" | "error" | "enviado") => {
      for (const doc of stop.docs) deliveries.sends.push({ ...newSend({ stopId: stop.id, batch: doc.id, destination: "correo", recipient: "administracion@empresa.test", subject: `${deliveries.establishments[stop.order].name} · ${doc.invoiceRef}`, files: [`${doc.invoiceRef}_registro.pdf`], at: at("10:16"), review: status === "revision" }), id: `env-${doc.id}`, status });
    };
    deliveries.stops.forEach((stop, i) => {
      if (stop.date !== today || !stop.assigned[unit]) return;
      if (i % 12 === 5) { resolve(stop, i % 24 === 5 ? "ausente" : "cerrado"); if (i % 24 === 5) deliveries.incidents.push({ id: `inc-${stop.id}`, stopId: stop.id, title: "Cliente ausente", detail: "Nadie en el establecimiento a la hora prevista.", by: crewFor(i).members[0], at: at("10:15"), open: true }); }
      else if (i % 6 === 1) { resolve(stop, "completa"); send(stop, i % 36 === 1 ? "error" : i % 12 === 1 ? "revision" : "enviado"); }
    });
    data.visits = deliveries.stops.map((s, i) => (s.date < today ? { ...visitOf(s, i), status: "no_atendida" } : visitOf(s, i)));
  }
  // Ayer cada cliente recibió a su jornada de siempre.
  deliveries.establishments.forEach((shop, i) => data.visits.push({ id: `va-${shop.id}`, shopId: shop.id, date: addDays(today, -7), assigned: usual(i), order: i, status: "terminada", leftAt: at("12:00", addDays(today, -7)), history: [{ at: at("12:00", addDays(today, -7)), text: "Visita terminada (datos de ejemplo)" }] }));

  if (config.modules.recogidas) {
    const reasons: FailReason[] = ["cerrado", "ausente", "aplazada", "embalaje"];
    data.orders = list(size.pickups, (i) => {
      const shop = deliveries.establishments[(i * 2 + 4) % shops];
      const order = buildOrder(`o${5000 + i}`, `R-${5000 + i}`, { shopId: shop.id, externalRef: `DEV-${5000 + i}`, reason: "Devolución acordada", contact: "Encargado de tienda", destination: { type: "almacen", name: "Almacén central" }, lines: [{ product: "Palé vacío", model: "EUR 80×120", qty: 1 + (i % 4), measure: "palé", serials: [], serial: false }] }, "manual", at("08:00", addDays(today, -(i % 12))));
      const attempt = (day: string, failed: boolean) => {
        const visit = data.visits.find((v) => v.id === `va-${shop.id}`)!;
        const id = `at-${order.id}`;
        order.attempts.push({ id, orderId: order.id, taskId: `t-${order.id}`, visitId: visit.id, at: at("11:00", day), by: crewFor(Number(shop.id.slice(1)) - 1).members[0], outcome: failed ? "no_recogida" : "completa", reason: failed ? reasons[i % 4] : undefined, lines: failed ? [] : [{ lineId: order.lines[0].id, qty: order.lines[0].qty, serials: [] }], checks: {}, evidence: emptyPickupEvidence(), unitIds: failed ? [] : order.units.map((u) => u.id), stamp: stampOf(deliveries, config.shared, visit as never) });
        if (!failed) for (const u of order.units) Object.assign(u, { state: "transito", attemptId: id, pickedAt: at("11:00", day) });
      };
      if (i % 10 < 3) { attempt(addDays(today, -1), true); order.wait = { mode: "oficina" }; }
      else if (i % 10 === 3) order.wait = { mode: "fecha", date: addDays(today, 1) };
      else if (i % 10 === 4) attempt(today, false);
      return order;
    });
    linkWaiting(data, at("07:30"));
    if (config.unplanned === "autorizacion")
      data.requests = list(Math.min(10, data.visits.length), (i) => { const visit = data.visits[i * 7 + 5]; return { id: `req-${i}`, kind: "imprevista", shopId: visit.shopId, visitId: visit.id, product: "Expositor", model: "", qty: 1, measure: "ud", serial: false, reason: "La tienda dice que el proveedor lo retira hoy.", photo: true, by: w(i * 7 + 5), at: at("09:55"), status: "pendiente", messages: [] }; });
  }
  data.log.unshift({ at: at("07:00"), text: "Empresa grande de ejemplo cargada." });
  return data;
}
