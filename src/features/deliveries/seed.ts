/** Datos ficticios. Ninguna empresa, persona, dirección, teléfono ni matrícula es real. */
import { stampOf, uses } from "./assign";
import type { DeliveryConfig } from "./config";
import { syncHeld } from "./custody";
import { createSends, docRef, filePath, shopOf, stopFiles, zones } from "./logic";
import { productInfo } from "./products";
import type { Data, Doc, Establishment, Evidence, Group, Line, Outcome, RejectReason, Sector, Stop, Unit } from "./types";

const catalog: Record<Exclude<Sector, "otro">, [string, number, boolean?][]> = {
  electro: [["Lavadora 8 kg", 389, true], ["Microondas 23 L", 119, true], ["Frigorífico combi", 549, true], ["Lavavajillas 60 cm", 429, true], ["Horno multifunción", 279, true], ["Placa de inducción", 239, true], ["Televisor 50\"", 399, true]],
  muebles: [["Mesa de comedor", 210], ["Silla tapizada", 55], ["Sofá de 3 plazas", 620], ["Estantería modular", 98], ["Colchón 150×190", 310], ["Armario de 2 puertas", 265]],
  alimentacion: [["Caja de conservas", 28], ["Saco de arroz 10 kg", 17], ["Caja de aceite 12 u", 74], ["Palé de harina", 190], ["Caja de pasta 20 u", 22], ["Caja de galletas", 31]],
  bebidas: [["Agua 1,5 L (pack 6)", 3], ["Refresco cola (caja 24)", 16], ["Cerveza (barril 30 L)", 88], ["Zumo de naranja (caja 12)", 19], ["Vino tinto (caja 6)", 42], ["Café en grano 5 kg", 61]],
  paqueteria: [["Paquete pequeño", 12], ["Paquete mediano", 18], ["Paquete voluminoso", 35], ["Sobre certificado", 6], ["Caja frágil", 40], ["Tubo portaplanos", 9]],
};

/** Instrucciones y observaciones de algunas facturas de ejemplo, por orden. */
const docTexts: Record<string, { instructions?: string; note?: string }[]> = {
  s1: [{ instructions: "Comprobar que el embalaje no está golpeado antes de descargar." }, { note: "Se entrega con el resto del pedido." }],
  s3: [{ instructions: "Descargar entre dos personas." }],
  s4: [{ instructions: "Colocar las cajas en la estantería izquierda del almacén." }, { instructions: "Dejar los sacos sobre palé, no en el suelo.", note: "Segunda parte del mismo pedido." }, { instructions: "El palé de harina entra por el portón trasero." }],
  s16: [{ instructions: "Descargar entre dos personas." }],
};

const shops: [string, string, string, Sector, string][] = [
  ["Electro Nova · Centro", "Calle del Molino, 4", "Centro", "electro", "Descargar por la puerta lateral."],
  ["Electro Nova · Norte", "Avenida de las Hayas, 88", "Norte", "electro", "Muelle de carga hasta las 13:00."],
  ["Muebles Rivera", "Calle Álamo, 12", "Centro", "muebles", "Avisar 10 minutos antes."],
  ["Supermercado La Plaza", "Plaza Mayor de Ejemplo, 3", "Centro", "alimentacion", "Entregar en el almacén trasero."],
  ["Bebidas El Puerto", "Calle del Faro, 21", "Este", "bebidas", ""],
  ["Punto Paquete Sur", "Calle Encina, 7", "Centro", "paqueteria", "Preguntar por recepción."],
  ["Hogar y Confort", "Polígono Los Pinos, nave 5", "Norte", "muebles", ""],
  ["Mercado Verde · Este", "Calle Sauce, 40", "Este", "alimentacion", ""],
  ["Mercado Verde · Oeste", "Calle Roble, 15", "Norte", "alimentacion", "Cerrado de 14:00 a 17:00."],
  ["Bar La Esquina", "Calle Cerezo, 1", "Este", "bebidas", ""],
  ["Tecno Sur", "Avenida del Río, 30", "Sur", "electro", ""],
  ["Oficinas Alameda", "Paseo de la Alameda, 9", "Sur", "paqueteria", "Planta 2."],
  ["Descanso Sofá", "Calle Olivo, 18", "Sur", "muebles", ""],
  ["Bodega San Roque", "Camino de la Viña, 2", "Sur", "bebidas", ""],
  ["Envíos Lince", "Calle Nogal, 55", "Sur", "paqueteria", ""],
];

/** Lo que ya se sabe de un producto por su nombre: referencia, código y ficha. */
export function catalogLine(name: string): Partial<Line> {
  for (const [s, [sector, list]] of Object.entries(catalog).entries()) {
    const position = list.findIndex(([n]) => n.toLowerCase() === name.trim().toLowerCase());
    if (position >= 0) return { ref: refOf(sector, position), barcode: barcodeOf(s, position), ...productInfo(list[position][0]) };
  }
  return {};
}
const refOf = (sector: string, position: number) => `${sector.slice(0, 3).toUpperCase()}-${String(position + 1).padStart(3, "0")}`;
/** El mismo producto lleva el mismo código en cualquier tienda y documento. */
const barcodeOf = (sector: number, position: number) => `843000${String(sector * 100 + position + 1).padStart(7, "0")}`;

export const emptyEvidence = (): Evidence => ({ photos: [], scannedLines: [], serials: {}, custom: {} });

export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** Un pedido de ejemplo con su factura y su albarán. */
export function sampleDoc(stopId: string, sector: Sector, index: number, seed: number, invoice: number): Doc {
  const list = catalog[sector as keyof typeof catalog];
  const lines: Line[] = [0, 1, 2].map((n) => {
    const position = (seed + index * 2 + n) % list.length;
    const [name, price, serial] = list[position];
    return {
      id: `${stopId}-d${index}-l${n}`,
      ref: refOf(sector, position),
      name, price, serial: Boolean(serial),
      qty: sector === "electro" || sector === "muebles" ? 1 + ((seed + n) % 2) : 2 + ((seed + index + n) % 5),
      barcode: barcodeOf(Object.keys(catalog).indexOf(sector), position),
      ...productInfo(name),
    };
  });
  lines.forEach((l, n) => { if (l.serial) l.serials = Array.from({ length: l.qty }, (_, u) => `SN-${invoice}${n + 1}${u + 1}`); });
  return {
    id: `${stopId}-d${index}`, orderRef: `P-${invoice + 4000}`, invoiceRef: `F-${invoice}`, noteRef: `A-${invoice + 2000}`, lines,
    // De la mayoría llegó el archivo. De algunos solo se tienen los datos: se consultan en su ficha digital.
    files: { factura: index === 1 ? "foto" : "pdf", ...(seed % 4 === 3 ? {} : { pedido: "pdf" }), ...(seed % 5 === 0 ? {} : { albaran: "pdf" }) },
    ...docTexts[stopId]?.[index],
    commercial: { payment: index % 2 ? "Transferencia a 60 días" : "Recibo a 30 días", agent: "Comercial de zona (ficticio)" },
  };
}

export function createSeed(today: string, config: DeliveryConfig): Data {
  const establishments: Establishment[] = shops.map(([name, street, zone, sector, notes], i) => ({
    id: `e${i + 1}`, name, address: `${street}, Ciudad Demo`, zone, sector, notes,
    phone: `000 111 ${String(i + 1).padStart(3, "0")}`,
  }));

  let invoice = 1000;
  const makeDoc = (stopId: string, sector: Sector, index: number, seed: number): Doc => sampleDoc(stopId, sector, index, seed, (invoice += 1));

  const workers = ["Laura Vidal", "Diego Ruiz", "Marta Solís", "Iván Prieto", "Nuria Cano", "Óscar Lema"].map((name, i) => ({ id: `w${i + 1}`, name, vehicleId: `v${Math.floor(i / 2) + 1}` }));
  const group = (id: string, name: string, members: string[], vehicleId?: string): Group => ({ id, name, members, vehicleId });
  const groups: Data["groups"] = {
    trabajador: workers.map((w) => group(w.id, w.name, [w.id], w.vehicleId)),
    pareja: [group("p1", "Laura y Diego", ["w1", "w2"], "v1"), group("p2", "Marta e Iván", ["w3", "w4"], "v2"), group("p3", "Nuria y Óscar", ["w5", "w6"], "v3")],
    equipo: [...(config.assignBy !== "equipo" && uses(config, "equipo")
      ? [group("t1", "Equipo Azul", ["w1", "w2"], "v1"), group("t2", "Equipo Verde", ["w3", "w4"], "v2"), group("t3", "Equipo Rojo", ["w5", "w6"], "v3")]
      : [group("t1", "Equipo Azul", ["w1", "w3", "w5"], "v1"), group("t2", "Equipo Verde", ["w2", "w4", "w6"], "v2")])],
    vehiculo: [group("v1", "Furgón 1 · DEMO-001", ["w1", "w4"], "v1"), group("v2", "Camión 2 · DEMO-002", ["w3", "w6"], "v2"), group("v3", "Furgón 3 · DEMO-003", ["w5", "w2"], "v3")],
    ruta: [group("rt1", "Ruta Centro", ["w1", "w2"], "v1"), group("rt2", "Ruta Norte", ["w3", "w4"], "v2"), group("rt3", "Ruta Sur", ["w5", "w6"], "v3")],
    zona: [group("z-Centro", "Zona Centro", ["w1", "w2"], "v1"), group("z-Norte", "Zona Norte", ["w3", "w4"], "v2"), group("z-Sur", "Zona Sur", ["w5"], "v3"), group("z-Este", "Zona Este", ["w6"])],
  };
  // Lo demás que puede llevar una jornada. Solo se ve si la empresa lo usa.
  for (const [unit, list] of Object.entries(groups) as [Unit, Group[]][])
    list.forEach((g, i) => Object.assign(g, {
      zones: zones.filter((_, z) => z % list.length === i), shift: i % 3 === 2 ? "tarde" : "manana", warehouseId: i % 2 ? "al2" : "al1", branchId: i % 2 ? "dg2" : "dg1", carrierId: i % 3 === 2 ? "tr1" : undefined,
      teamId: unit !== "equipo" && uses(config, "equipo") && i < 3 ? `t${i + 1}` : undefined,
    }));

  // Cada criterio reparte las mismas visitas de una forma distinta. La última queda sin asignar.
  const example = (i: number): Record<Unit, string> => ({
    trabajador: `w${(i % 6) + 1}`,
    pareja: [0, 1, 2, 9, 10].includes(i) ? "p1" : [3, 4, 11, 12].includes(i) ? "p2" : "p3",
    equipo: i % 2 ? "t2" : "t1",
    vehiculo: `v${(i % 3) + 1}`,
    ruta: i === 1 || (i >= 6 && i < 10) ? "rt2" : i < 6 ? "rt1" : "rt3",
    zona: `z-${establishments[i].zone}`,
  });
  const assignment = (i: number): Stop["assigned"] => (config.solo ? { [config.assignBy]: groups[config.assignBy][0].id } : i === 14 ? {} : { [config.assignBy]: example(i)[config.assignBy] });

  const stops: Stop[] = establishments.map((shop, i) => {
    const id = `s${i + 1}`;
    const docCount = i < 2 ? 3 : 2 + (i % 2);
    const docs = Array.from({ length: docCount }, (_, n) => makeDoc(id, shop.sector, n, i + 1));
    // Un pedido facturado en dos partes y un albarán que cubre dos facturas.
    if (docs.length === 3) {
      docs[1].orderRef = docs[0].orderRef;
      docs[2].noteRef = docs[1].noteRef;
    }
    return {
      id, date: today, establishmentId: shop.id, assigned: assignment(i), order: i, docs,
      resolutions: {}, history: [{ at: `${today}T06:30:00`, text: "Entrega creada (datos de ejemplo)" }],
    };
  });

  const data: Data = {
    today,
    establishments,
    workers,
    managers: ["Elena Marín · Administración", "Tomás Gil · Tráfico"],
    vehicles: [
      { id: "v1", name: "Furgón 1", plate: "DEMO-001" },
      { id: "v2", name: "Camión 2", plate: "DEMO-002" },
      { id: "v3", name: "Furgón 3", plate: "DEMO-003" },
    ],
    groups,
    warehouses: [{ id: "al1", name: "Almacén Central" }, { id: "al2", name: "Almacén Norte" }],
    branches: [{ id: "dg1", name: "Delegación Centro" }, { id: "dg2", name: "Delegación Norte" }],
    carriers: [{ id: "tr1", name: "Transportes Demo Sur" }, { id: "tr2", name: "Autónomo de ejemplo" }],
    stops, incidents: [], returns: [], held: [], closings: [], alerts: [], log: [], sends: [], reports: [], runs: [],
  };

  // Entregas de mañana.
  [["s16", "e3", 2], ["s17", "e11", 10]].forEach(([id, shopId, like], n) => {
    const shop = establishments.find((e) => e.id === shopId)!;
    data.stops.push({
      id: id as string, date: addDays(today, 1), establishmentId: shop.id, assigned: assignment(like as number), order: 20 + n,
      docs: [makeDoc(id as string, shop.sector, 0, 11 + n)], resolutions: {}, history: [{ at: `${today}T07:00:00`, text: "Entrega creada (datos de ejemplo)" }],
    });
  });

  const memberOf = (stopId: string) => {
    const stop = data.stops.find((s) => s.id === stopId)!;
    return groups[config.assignBy].find((g) => g.id === stop.assigned[config.assignBy])?.members[0] ?? "w1";
  };

  // Resultados ya registrados y enviados, para que el panel no empiece vacío.
  const resolve = (stopId: string, time: string, outcome: Outcome, review: boolean, rejected?: { doc: number; line: number; qty: number; reason: RejectReason }) => {
    const stop = data.stops.find((s) => s.id === stopId)!;
    const by = memberOf(stopId);
    const at = `${today}T${time}:00`;
    stop.docs.forEach((doc, d) => {
      const lines = doc.lines.map((line, l) => {
        const failed = !["completa", "parcial"].includes(outcome);
        const out = outcome === "rechazada" ? line.qty : rejected && rejected.doc === d && rejected.line === l ? rejected.qty : 0;
        return { lineId: line.id, delivered: failed ? 0 : line.qty - out, rejected: out, reason: out ? rejected?.reason : undefined, photo: out > 0 && outcome === "parcial" };
      });
      const hasRejected = lines.some((l) => l.rejected > 0);
      const result: Outcome = outcome === "parcial" ? (hasRejected ? "parcial" : "completa") : outcome;
      const evidence: Evidence =
        result === "completa"
          ? { ...emptyEvidence(), photos: ["albaran"], signature: "demo", receiver: "Receptor de ejemplo" }
          : result === "parcial" || result === "rechazada"
            ? { ...emptyEvidence(), photos: ["mercancia"], signature: "demo", receiver: "Receptor de ejemplo" }
            : emptyEvidence();
      stop.resolutions[doc.id] = { docId: doc.id, batch: doc.id, outcome: result, lines, by, at, evidence, stamp: stampOf(data, config, stop, stop.establishmentId) };
      doc.lines.forEach((line, l) => {
        const qty = lines[l].rejected;
        if (qty) data.returns.push({ id: `ret-${line.id}`, lineId: line.id, stopId, docId: doc.id, product: line.name, ref: line.ref, qty, reason: rejected!.reason, status: "transito", photo: lines[l].photo });
      });
    });
    syncHeld(data, config, stop, at);
    stop.receivedAt = at;
    stop.history.push({ at, text: `Registrada en el móvil y recibida: ${outcome === "completa" ? "entrega completa" : outcome === "parcial" ? "entrega parcial" : outcome === "rechazada" ? "rechazada" : "no realizada"}` });
    for (const doc of stop.docs) {
      const files = stopFiles(data, config, stop).filter((f) => f.batch === doc.id).map((f) => filePath(data, config, stop, f));
      createSends(data, config, { stopId, batch: doc.id, subject: `${shopOf(data, stop).name} · ${docRef(doc, config.confirmLevel)}`, files, at, review: review && config.review });
    }
  };

  resolve("s2", "09:05", "parcial", true, { doc: 1, line: 0, qty: 1, reason: "danado" });
  resolve("s7", "09:40", "completa", false);
  resolve("s8", "10:15", "completa", false);
  resolve("s9", "14:05", "cerrado", false);
  resolve("s11", "09:20", "rechazada", true, { doc: -1, line: -1, qty: 0, reason: "equivocado" });
  resolve("s12", "10:02", "completa", true);
  resolve("s13", "10:48", "ausente", false);
  // Lo histórico que no esperaba revisión ya salió.
  for (const send of data.sends.filter((s) => s.status === "en_cola")) {
    send.status = "enviado";
    send.history.push({ at: send.at, text: "Enviado (simulado)" });
  }
  data.returns.filter((r) => r.stopId === "s11").slice(0, 2).forEach((r) => Object.assign(r, { status: "recibido", receivedAt: `${today}T11:30:00` }));

  data.incidents.push(
    { id: "i1", stopId: "s2", title: "Producto dañado", detail: "Embalaje golpeado; el cliente rechaza una unidad.", by: memberOf("s2"), at: `${today}T09:05:00`, open: true },
    { id: "i2", stopId: "s13", title: "Cliente ausente", detail: "Nadie en el establecimiento a la hora prevista.", by: memberOf("s13"), at: `${today}T10:48:00`, open: true },
    { id: "i3", stopId: "s7", title: "Acceso complicado", detail: "Calle cortada; se descargó desde la esquina.", by: memberOf("s7"), at: `${today}T09:40:00`, open: false },
  );
  data.alerts.push({ id: "a1", audience: "almacen", text: "Electro Nova · Norte: vuelve 1 unidad dañada.", at: `${today}T09:05:00` });
  return data;
}
