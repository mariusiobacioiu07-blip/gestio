/** Datos ficticios. Ninguna empresa, persona, dirección, teléfono ni matrícula es real. */
import type { Data, Doc, Establishment, Evidence, Line, Outcome, RejectReason, Sector, Stop } from "./types";

const catalog: Record<Exclude<Sector, "otro">, [string, number, boolean?][]> = {
  electro: [["Lavadora 8 kg", 389, true], ["Microondas 23 L", 119, true], ["Frigorífico combi", 549, true], ["Lavavajillas 60 cm", 429, true], ["Horno multifunción", 279, true], ["Placa de inducción", 239, true], ["Televisor 50\"", 399, true]],
  muebles: [["Mesa de comedor", 210], ["Silla tapizada", 55], ["Sofá de 3 plazas", 620], ["Estantería modular", 98], ["Colchón 150×190", 310], ["Armario de 2 puertas", 265]],
  alimentacion: [["Caja de conservas", 28], ["Saco de arroz 10 kg", 17], ["Caja de aceite 12 u", 74], ["Palé de harina", 190], ["Caja de pasta 20 u", 22], ["Caja de galletas", 31]],
  bebidas: [["Agua 1,5 L (pack 6)", 3], ["Refresco cola (caja 24)", 16], ["Cerveza (barril 30 L)", 88], ["Zumo de naranja (caja 12)", 19], ["Vino tinto (caja 6)", 42], ["Café en grano 5 kg", 61]],
  paqueteria: [["Paquete pequeño", 12], ["Paquete mediano", 18], ["Paquete voluminoso", 35], ["Sobre certificado", 6], ["Caja frágil", 40], ["Tubo portaplanos", 9]],
};

const shops: [string, string, string, Sector, string][] = [
  ["Electro Nova · Centro", "Calle del Molino, 4", "Centro", "electro", "Descargar por la puerta lateral."],
  ["Electro Nova · Norte", "Avenida de las Hayas, 88", "Norte", "electro", "Muelle de carga hasta las 13:00."],
  ["Muebles Rivera", "Calle Álamo, 12", "Centro", "muebles", "Avisar 10 minutos antes."],
  ["Supermercado La Plaza", "Plaza Mayor de Ejemplo, 3", "Centro", "alimentacion", "Entregar en el almacén trasero."],
  ["Bebidas El Puerto", "Calle del Faro, 21", "Centro", "bebidas", ""],
  ["Punto Paquete Sur", "Calle Encina, 7", "Centro", "paqueteria", "Preguntar por recepción."],
  ["Hogar y Confort", "Polígono Los Pinos, nave 5", "Norte", "muebles", ""],
  ["Mercado Verde · Este", "Calle Sauce, 40", "Norte", "alimentacion", ""],
  ["Mercado Verde · Oeste", "Calle Roble, 15", "Norte", "alimentacion", "Cerrado de 14:00 a 17:00."],
  ["Bar La Esquina", "Calle Cerezo, 1", "Norte", "bebidas", ""],
  ["Tecno Sur", "Avenida del Río, 30", "Sur", "electro", ""],
  ["Oficinas Alameda", "Paseo de la Alameda, 9", "Sur", "paqueteria", "Planta 2."],
  ["Descanso Sofá", "Calle Olivo, 18", "Sur", "muebles", ""],
  ["Bodega San Roque", "Camino de la Viña, 2", "Sur", "bebidas", ""],
  ["Envíos Lince", "Calle Nogal, 55", "Sur", "paqueteria", ""],
];

export const emptyEvidence = (): Evidence => ({ photos: [], scannedLines: [], serials: {}, custom: {} });

export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function createSeed(today: string): Data {
  const establishments: Establishment[] = shops.map(([name, street, zone, sector, notes], i) => ({
    id: `e${i + 1}`, name, address: `${street}, Ciudad Demo`, zone, sector, notes,
    phone: `000 111 ${String(i + 1).padStart(3, "0")}`,
  }));

  let invoice = 1000;
  const makeDoc = (stopId: string, sector: Sector, index: number, seed: number): Doc => {
    invoice += 1;
    const list = catalog[sector as keyof typeof catalog];
    const lines: Line[] = [0, 1, 2].map((n) => {
      const position = (seed + index * 2 + n) % list.length;
      const [name, price, serial] = list[position];
      return {
        id: `${stopId}-d${index}-l${n}`,
        ref: `${sector.slice(0, 3).toUpperCase()}-${String(position + 1).padStart(3, "0")}`,
        name, price, serial: Boolean(serial),
        qty: sector === "electro" || sector === "muebles" ? 1 + ((seed + n) % 2) : 2 + ((seed + index + n) % 5),
        barcode: `843000${String(seed * 100 + position).padStart(7, "0")}`,
      };
    });
    return { id: `${stopId}-d${index}`, orderRef: `P-${invoice + 4000}`, invoiceRef: `F-${invoice}`, noteRef: `A-${invoice + 2000}`, lines };
  };

  // La última queda sin asignar, para poder probar la asignación.
  const routeOf = (i: number) => (i === 14 ? undefined : i < 6 && i !== 1 ? "rt1" : i === 1 || (i >= 6 && i < 10) ? "rt2" : "rt3");

  const stops: Stop[] = establishments.map((shop, i) => {
    const id = `s${i + 1}`;
    const docCount = i < 2 ? 3 : 2 + (i % 2);
    return {
      id, date: today, establishmentId: shop.id, routeId: routeOf(i), order: i,
      docs: Array.from({ length: docCount }, (_, n) => makeDoc(id, shop.sector, n, i + 1)),
      resolutions: {}, documentState: "none",
      history: [{ at: `${today}T06:30:00`, text: "Entrega creada (datos de ejemplo)" }],
    };
  });

  const data: Data = {
    today,
    establishments,
    workers: ["Laura Vidal", "Diego Ruiz", "Marta Solís", "Iván Prieto", "Nuria Cano", "Óscar Lema"].map((name, i) => ({ id: `w${i + 1}`, name })),
    vehicles: [
      { id: "v1", name: "Furgón 1", plate: "DEMO-001" },
      { id: "v2", name: "Camión 2", plate: "DEMO-002" },
      { id: "v3", name: "Furgón 3", plate: "DEMO-003" },
    ],
    routes: [
      { id: "rt1", name: "Ruta Centro", zone: "Centro", driverId: "w1", helperId: "w2", vehicleId: "v1" },
      { id: "rt2", name: "Ruta Norte", zone: "Norte", driverId: "w3", helperId: "w4", vehicleId: "v2" },
      { id: "rt3", name: "Ruta Sur", zone: "Sur", driverId: "w5", helperId: "w6", vehicleId: "v3" },
    ],
    stops, incidents: [], returns: [], alerts: [], log: [],
  };

  // Entregas de mañana.
  [["s16", "e3", "rt1"], ["s17", "e11", "rt3"]].forEach(([id, shopId, routeId], n) => {
    const shop = establishments.find((e) => e.id === shopId)!;
    data.stops.push({
      id, date: addDays(today, 1), establishmentId: shop.id, routeId,
      order: 20 + n, docs: [makeDoc(id, shop.sector, 0, 11 + n)], resolutions: {}, documentState: "none",
      history: [{ at: `${today}T07:00:00`, text: "Entrega creada (datos de ejemplo)" }],
    });
  });

  // Resultados ya registrados, para que el panel no empiece vacío.
  const resolve = (stopId: string, time: string, outcome: Outcome, state: Stop["documentState"], rejected?: { doc: number; line: number; qty: number; reason: RejectReason }) => {
    const stop = data.stops.find((s) => s.id === stopId)!;
    const route = data.routes.find((r) => r.id === stop.routeId)!;
    const at = `${today}T${time}:00`;
    stop.docs.forEach((doc, d) => {
      const lines = doc.lines.map((line, l) => {
        const failed = !["completa", "parcial"].includes(outcome);
        const out = outcome === "rechazada" ? line.qty : rejected && rejected.doc === d && rejected.line === l ? rejected.qty : 0;
        return { lineId: line.id, delivered: failed ? 0 : line.qty - out, rejected: out, reason: out ? rejected?.reason : undefined };
      });
      const hasRejected = lines.some((l) => l.rejected > 0);
      const result: Outcome = outcome === "parcial" ? (hasRejected ? "parcial" : "completa") : outcome;
      stop.resolutions[doc.id] = { docId: doc.id, outcome: result, lines, by: route.driverId, at, evidence: ["completa", "parcial"].includes(outcome) ? { ...emptyEvidence(), photos: ["albaran"], signature: "demo", receiver: "Receptor de ejemplo" } : emptyEvidence() };
      doc.lines.forEach((line, l) => {
        const qty = lines[l].rejected;
        if (qty) data.returns.push({ id: `ret-${line.id}`, stopId, docId: doc.id, product: line.name, ref: line.ref, qty, reason: rejected!.reason, status: "transito", photo: true });
      });
    });
    stop.documentState = state;
    stop.receivedAt = at;
    if (state === "sent") stop.sentTo = "Panel de Gestio";
    stop.history.push({ at, text: `Registrada en el móvil y recibida: ${outcome === "completa" ? "entrega completa" : outcome === "parcial" ? "entrega parcial" : outcome === "rechazada" ? "rechazada" : "no realizada"}` });
  };

  resolve("s2", "09:05", "parcial", "review", { doc: 1, line: 0, qty: 1, reason: "danado" });
  resolve("s7", "09:40", "completa", "sent");
  resolve("s8", "10:15", "completa", "sent");
  resolve("s9", "14:05", "cerrado", "none");
  resolve("s11", "09:20", "rechazada", "review", { doc: -1, line: -1, qty: 0, reason: "equivocado" });
  resolve("s12", "10:02", "completa", "review");
  resolve("s13", "10:48", "ausente", "none");
  data.returns.filter((r) => r.stopId === "s11").slice(0, 2).forEach((r) => Object.assign(r, { status: "recibido", receivedAt: `${today}T11:30:00` }));

  data.incidents.push(
    { id: "i1", stopId: "s2", title: "Producto dañado", detail: "Embalaje golpeado; el cliente rechaza una unidad.", by: "w3", at: `${today}T09:05:00`, open: true },
    { id: "i2", stopId: "s13", title: "Cliente ausente", detail: "Nadie en el establecimiento a la hora prevista.", by: "w5", at: `${today}T10:48:00`, open: true },
    { id: "i3", stopId: "s7", title: "Acceso complicado", detail: "Calle cortada; se descargó desde la esquina.", by: "w3", at: `${today}T09:40:00`, open: false },
  );
  data.alerts.push({ id: "a1", audience: "almacen", text: "Electro Nova · Norte: vuelve 1 unidad dañada.", at: `${today}T09:05:00` });
  return data;
}
